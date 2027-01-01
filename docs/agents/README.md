# Agents

The base of v3's agent layer: a connection to any coding agent that speaks
[ACP](https://agentclientprotocol.com), version 1 or 2, and one format for all
that an agent says. It needs no Claude.

New Agent opens one in a worker pane, on [a screen](#the-screen) of its own. A hidden command
([below](#trying-it)), `dashboard profile` and `dashboard guide` use it too. A project's main, the
workers it starts and the manager run on it when the person chose an agent other than Claude
([below](#main-its-workers-and-the-manager)). The plan is in [part 4 of the
details](../research/v3-plan-details.md#4-the-agent-layer).

## The connection

The caller starts the agent's process, so that it can put a sandbox round it,
and hands it to `connectAgent`. What the agent says comes out as `AgentEvent`s,
each with our order number and time.

| Call | What it does |
|---|---|
| `signedIn` | Whether the person is signed in, or that the agent does not say. Claude opens a session without it |
| `limits` | The limits of the account, as far as the agent tells. Claude knows them once a session is open |
| `open` | Starts a session in a folder, with our tools, its [instructions](#instructions-and-guides) and the options it has to have |
| `resume` | Goes on with an earlier one. The kept conversation comes first |
| `send` | Sends a message. Done when the agent took it in |
| `cancel` | Stops the turn. A child takes one only when its `child` record says so |
| `answer` | Answers a permission question or a form. A no to a permission is one of its choices |
| `close` | Ends the session and its children. The agent goes on running |

A child's session belongs to the agent. The protocol lets us answer its
questions and, where the child allows it, cancel it: `send`, `resume` and
`close` refuse one. A session we opened, or one that has a parent, does not become
another's child, whatever the agent says: such a claim is told as an `extra`.

**The version.** We ask for 2 and take 1 when the agent answers 1
(agents-decision-2). Whatever comes in as version 1 is first said as version 2
says it, and then turned into our records, so nothing past `version-1.ts` knows
two shapes.

| | Version 1 | Version 2 |
|---|---|---|
| A turn ends | with the answer to the prompt | with a state |
| Our own message | is never repeated, so the connection records it | comes back from the agent |
| A message during a turn | is held until the turn ends | goes to the agent at once |
| An open question after `cancel` | is answered "cancelled" by us | is taken back by the agent |
| A child's open question | stays until its parent says the child was cancelled | is taken back by the agent |
| A child's state | comes only in its parent's `child` record | comes under its own session too |
| A replay ends | with the answer to the resume | with `replay_complete` |

**Abilities.** `AgentAbilities` is read from what the agent declares when it
connects. The app asks it, and never the agent's name (agents-rule-1).

**When it goes wrong**

- A line that is no message becomes a notice, and the agent goes on.
- An update we do not know, or one with its fields wrong, is kept whole as an
  `extra`. A request we do not serve is refused, and kept the same way.
- An agent that ends during a turn: its open questions are withdrawn, held
  messages are refused, each session that was busy gets a state `idle` with
  `stopped: 'agent-ended'`, and a notice says why, with its last line of error
  output.
- A session that cannot have an option it was to have, or loses it when another
  one is set, is closed, and `open` or `resume` fails. Claude left in "auto"
  would answer its own permission questions, so a warning is not enough.
- An agent of version 1 that cannot close a session gets a cancel instead, for
  the session and each child that takes one. A child that takes none may work on,
  so it is told as `unknown` and not as cancelled.
- An agent that does not say its version within a minute is given up on. The
  caller still has to stop the process.

## The format

`agent-record.ts`. It is version 2's model: a thing with an id is updated in
place, and a turn's end is a state. The kinds:

| Kind | What it holds |
|---|---|
| `message` | What the person, the agent, its thinking or another session said |
| `tool-call` | A call, its status, its files and its output |
| `terminal` | A command's output and its end. It can outlive the turn |
| `plan` | The agent's plan, as steps or in prose |
| `state` | `running`, `idle`, `needs-you` or `unknown`, and why it stopped |
| `question` | A permission or a form, and then its answer |
| `child` | A subagent, its state and why it stopped. Its own records come under its own session |
| `usage` | The context used, and the cost |
| `quota` | The limits of the account, so it belongs to no session |
| `notice` | Something the agent, the connection or the app says about the session |
| `cursor` | A place to fork from or go back to |
| `details` | The title, options and commands. Only the latest counts |
| `history-end` | The end of a replay |
| `extra` | What we have no kind for, whole |

Three things a screen has to know, all seen with a real agent:

- **A running command says `pending`.** Ask `isToolCallRunning`, which needs the
  session's state too. Drawn from the status alone, a command that has run for
  20 seconds looks as if it waits.
- **A command cut by a stop does not say so.** The replay tells it as `failed`,
  or in version 1 as `pending` for ever. Only whoever stopped the agent knows.
- **What is marked `replayed` is history**, and `history-end` is the last of it.
  A message sent, a question or a turn's end can come in between, and is live. A
  child's state and whether it can be cancelled are taken back after it, and the
  child is `unknown` until the agent says more. A resume that fails takes back
  what was said live during it as well, and withdraws its questions. A session that
  was open before stays open, with its questions and held messages, and only its
  children are taken back.

## The runner

A process that holds the agents, so a turn goes on while the app is closed. The
app starts it when the first agent starts, never at login, and it exits once no
app is connected and nothing is left to do. There is one for each build of the app, told apart by
its socket's name. It is found, claimed and replaced the way the pane host is
(`host-socket.ts`, `dead-host.ts`; `docs/panes`). None on Windows yet.

It runs on the `node` of the login shell, which has to be version 22.12 or later: the sandbox's
library asks for that, and Claude's program for 22. The runner looks at its own version first and
leaves on an older one, and New Agent, `dashboard profile` and the welcome screen all say the
version needed. The app does not ask `node` itself: the one on its PATH can be another.

**The spool.** What an agent says is added to a plain file, a JSON value a line,
before the app hears that there is more. The app copies it into its records and
notes the last number it has in the same write, so a crash of either side loses
nothing and repeats nothing (agents-decision-5). The first line says the file's
version. A line cut in half by a crash is left where it is. A file from a newer
build is left too, and the log says so. The file goes once the session is over
and its copy is on the disk (records-decision-1).

**Leaving.** With no app connected, the runner brings things to an end:

| What an agent is doing | What happens |
|---|---|
| In a turn | It goes on to its end, for two hours at most, and is then stopped |
| Nothing | It is stopped at once. A message starts it again |
| Asking what only the person can answer | It is stopped, and the question is kept. The answer starts it again, and is used once if it asks the very same thing in that turn |

An app of the same build that comes back in time takes over what still runs. One
of another build tells the old runner to finish, reads what it writes, and
starts new work in a runner of its own. The quit asks which it shall be when
agents are at work: "Let 2 running finish", or "Stop everything". A restart for
an update lets them finish.

**Starting and stopping.** An agent has three minutes to open its session, and can be
stopped before that. When it asks something meanwhile, the three minutes start again
after the answer. A message or an answer to a session that is being stopped
waits until its agent is gone, and then starts it again. Messages to a session go in one
at a time, so a second one waits while the first starts the agent. A stop refuses
what was sent before it and still waits; what is sent after it starts the agent again.
One that comes while the runner is still on its way up waits for it, and then stops the agent.

**When it ends badly.** An agent that dies, or a killed runner and every agent in
it, leaves the session `interrupted`. The next message resumes it. The history an
agent then repeats is not stored again. When the last of a spool cannot be copied
or put on the disk (a full disk), the file stays, and the session's next message
or answer copies it first, or is refused.

**The profile.** A start asks which [profile](#profiles-and-rules) the rules give the
folder's role (`worker`, `main` or `manager`) and uses its agent, model, effort, level
and switches. The records keep them with the session, and a resume uses those, whatever
the rules say since: a session started with pushing closed keeps it closed.

**Levels.** A session has one, its profile's:

| Level | Permission questions | What the sandbox adds |
|---|---|---|
| `ask` | The person's | |
| `go-ahead` | Answered with "allow once" by the app, in the sandbox only | |
| `read-only` | The same | The project, git and the package store are read only; pushing, the shared `/tmp` and Docker are closed |

A form always goes to the person, and so does a question of the app's own. Without a sandbox
`go-ahead` asks as `ask` does, and `read-only` does not start.

**The sandbox.** Every agent starts in it with its profile's switches
([sandbox](../sandbox/README.md)). Where this machine has none, the session runs
without, is marked not protected and says why. Only the machine may be the
reason: the runner tries the sandbox once by itself, and a refusal it did not get
there (a link in a worktree's place) starts nothing (agents-decision-6). Before
each start, a resume included:

- the project's git folder has to be the one it had before an agent ran there,
  kept in the records (`project-git-folder.ts`). A `.git` folder inside the project
  is its own;
- a worker's folder has to be in the project's worktrees folder, and one that git
  has on record there;
- no link in any project, worktree or the manager's folder is followed on the way.

**What it changed.** The runner looks at what an agent changed that would run outside the
sandbox ([what it looks for](../sandbox/README.md#after-each-turn)): when a turn begins and
ends, when a command or a subagent in the background ends, and when the agent is gone. What it
finds is a `notice` in the session, marked `by: 'app'`. The app also says it on the status bar,
several things found together in one line, with the whole text in its log, since no screen shows a
session yet. Found with the app closed, it is told at the next launch. An agent that is only asked
what it has is looked at once it is gone. It has no session, so what is found is a file in the
runner's folder until an app has told it (`kept-notices.ts`). A quit that stops everything leaves
the file for the next launch, since the window goes before it can be read.

**The door.** For each agent in the sandbox the runner holds [the
door](../sandbox/README.md#the-door), through which it pushes and runs `gh`. When an update would
change a file closed to the agent, the question in its session is the app's (its id begins with
`app-`), and the agent may go on with other work meanwhile. Left open when the app has gone, it is
kept like any other, and its answer counts until the agent runs that command again. After an update
that opened a file to it, the agent is stopped once its turn ends, and a message starts it again.

### Instructions and guides

Each agent of the runner is told its place: that it is the main agent, the manager or a worker, in
which folder, and what it can do there. The texts come from one list of parts
(`agent-instructions.ts`), and a part about something the session cannot do is left out:

| Part | Left out when |
|---|---|
| The sandbox, `git push`, `gh` and `glab` | No sandbox holds the session |
| Pushing | The profile closes it: the text then says so. Always for the manager and a reader |
| A message in the middle of a turn | The agent takes none (`messageDuringTurn`) |
| How to draw a diagram (chat-decision-26) | The session is in no pane, where no chat draws it |
| Changing the board | Only the main agent is told how, and not as a reader. The manager is told to read it, and a worker to read it and comment on its own card |
| The page guide | The session only reads |
| The list of guides | It would be empty. The sandbox's guide is named with the sandbox |
| Workers | The session is a worker or only reads, it cannot reach the app, or the feature is [off](../features/README.md) |
| The browser | The session cannot reach the app, its internet or local servers are limited, or the feature is off |
| The job queue, messages | The session cannot reach the app, or the feature is off |
| That a worker's last message goes to the agent that gave the task | The session cannot reach the app |

The app knows the role, the profile and the features. Whether a sandbox holds the agent and what it
declares is known once it has started, so the runner leaves those parts out
(`instruction-parts.ts`). A worker also gets the project's `.dashboard/worker-brief.md`, as today's
workers do. It is not told of the main checkout's codegraph index, as they are: the index cannot be
opened from the sandbox.

**A session in a pane reaches the app** over [a line of its
own](../command/README.md#from-the-sandbox), which says what each may ask. One in no pane
(`dashboard agent start`) has none, and is told of nothing that needs it.

**How it gets there.** At system level when the agent declares that, and again on each resume, as
the protocol asks. Else ahead of the session's first message, once. They go again with the next
message when the agent or its model refused that one, and after a resume whose history holds
nothing the person said. An agent that repeats no history gets them after each resume. The records
keep only what the person said (agents-decision-10).

**Guides.** The details are read when they are needed: `dashboard guide` lists the session's guides,
and `dashboard guide <topic>` prints one: `board`, `sandbox`, `pages` (the manager's), and with the
app in reach `workers`, `browser`, `jobs` and `messages`. Any agent that runs a command can read
them, and nothing is written to an agent's home. The start puts the command's file in
`DASHBOARD_COMMAND`, the session's guides in `DASHBOARD_GUIDES` and the features that are on in
`DASHBOARD_FEATURES`, since the sandbox hides the settings that decide them. The board's and the
sandbox's differ by role and level, which are in `DASHBOARD_GUIDE_READER`: the manager is in no
repository and nothing signs in for it, and a reader can write nothing of the project. In a terminal
every guide whose feature is on can be read, as the main agent has it.

Today's Claude screens keep the texts they have (`workers/dispatch.ts`,
[skills](../skills/README.md)).

## The screen

New Agent, under the + button in the title row, or
Ctrl+Shift+Y, opens a worker pane with an agent of yours in the project's folder.
Which one, and its model, is what the [rules](#profiles-and-rules) give main; the
Agent row under New chats in the [settings](../settings/README.md) sets it with no file to write.
The agent starts with the pane, so the screen knows what it can do before you type.

It is the Claude screen's conversation, box and keys (`docs/chat`) over the
session's lines in the records (agents-decision-11). What is its own:

- **What the agent does not offer is not there.** Its models and efforts are on
  the foot, in `/effort` and under the model key only when it has
  them, and images only when it takes them. The context and the limits are drawn once it gives
  numbers. Main's foot also counts its workers, as [the Claude screen's](../chat/README.md) does,
  with the same popup and key. The help has an Agent section, and under it the keys this agent has
  nothing for. Those keys are not heard. All of it is read from what the agent
  says of itself, never from its name.
- **A message during a turn** goes at once to an agent that takes one. Otherwise
  it waits under the conversation until the turn ends. Enter in the empty box, or
  the line under the message, stops the turn, and the message goes then. Up in
  the empty box takes it back.
- **A question** comes with the choices the agent gave, or as a form, a field at a time. The
  pane's border turns red, and its manager row takes a digit only for a command it
  shows whole.
- **The model menu** lists every agent's models, below. `/model` is always there, as it
  leads to another agent when this one has no models or did not start.
- **Its commands**: `/diff`, `/copy`, `/export` and `/model` are the screen's, with
  `/effort` where it applies. Any other goes to the agent as typed.
- **A restart** brings the pane back with its conversation from the records, and
  starts nothing. The next message starts the agent and goes to the same session.
  An agent that never opened its session, not installed for example, has the
  reason over the box, and the next message starts a new one. `pane list` says
  of the pane what it said before: `done`, `blocked` on a question, or `paused`
  while its agent is still there with work in the background. `pane report` has
  its last message, and a worker you typed into last is still yours. Main hears
  of a turn that ended while the app was closed, and once of a paused worker
  whose agent went, as the work it waited on went with it. The 30 minutes of a
  pause that goes on count from the restart. A message the agent never had, as
  the app closed first, is told as not done, never as the turn before it.
- **Paused with the app open**, main hears at once that the agent went, also when
  the app closed it, `pane list` counts what still runs, and the worker is `done`
  when the agent says that its background work ended. The notice of what a quit
  stops is written down, and goes out after the restart.
- **`/new`** makes the pane `done` until its next message, whatever it was before.
  A message of yours that the conversation before took just then is back in the box,
  and one from main goes to the new conversation.
- **Mail** from another session or the app goes to it like a message of yours, and
  counts as delivered once the agent has it. What it did not get goes again once
  an agent runs there, each message once, and until then the reason the last start
  failed is over the box. `pane model <id> <name>` asks the
  agent for the model by the agent's own name for it.
- **A new conversation** takes the place of the one in the pane, whose lines stay
  in the records. It is refused during a turn, and not for a session
  that was stopped at its question. Closing the pane stops its agent.

Not there yet: a panel for subagents, whose steps are under the call that started them.
A Claude screen's menu has Claude's models alone.

### Main, its workers and the manager

Each runs on the agent the [rules](#profiles-and-rules) name for its purpose: `main`, `worker` or
`manager` (agents-decision-18).

| The rules name | It is |
|---|---|
| An agent other than Claude | An agent of the runner, in the sandbox of its role, on this screen |
| Claude, or no rule is written | Today's Claude screen (`docs/chat`), as before |
| A broken profile, one that is not there, or an agent the app does not know | Nobody, and the reason is told (agents-decision-19) |

A column of the board can name the agent of its own runs, held as these rules hold a worker
(board-decision-32).

On Windows it is always the Claude screen, as there is no runner.

- **Main and the manager** take their place on the page as the Claude screen does. A new one starts
  as its page opens, and one that comes back with the first thing said to it. `/new`, the model
  menu, a restart and mail work as in any pane.
- **A worker** is what `pane start` starts with no kind named, and what a card shipped by you or by
  a main on a Claude screen gets
  ([workers](../workers/README.md#a-worker-an-agent-of-the-runner-starts),
  [ship](../ship/README.md)). `--screen` and `--terminal` still start a Claude.
- **A mistake in the rules starts nothing** where it would end in a Claude screen, or in an agent
  with its sandbox off. Main's pane says over the box what is wrong and in which file, and `pane
  start` and a ship are refused with it. Correct it and start again: in main's pane with `/new`,
  which also opens the Claude screen where the rules leave main to that, on the conversation it
  had. A message there starts only an agent the rules name, and one you pick with "Choose an agent"
  is held as the rules that do read say. A settings.json or projects.yaml that does not read counts
  as a mistake. A conversation main already had on the runner comes back with the mistake over its
  box, and goes on in the sandbox it had; its `/new` is refused until then, as is one on a Claude
  screen, and a `/rewind` to before its first prompt, which then puts no files back either. Where
  the next rule, or the profile's second choice, leads to an agent in the sandbox, that one starts,
  as everywhere ([below](#profiles-and-rules)). `--screen` still starts a Claude.
- **The rules are read as the page opens.** Change them and a main that nothing was said to follows
  at once. One you have talked to stays until its project is opened again, or until its `/new`. It
  then starts a new conversation when the rules name another agent or another model than they did
  for the one it had. A change of freedom alone reaches it with `/new`. A main whose agent you
  picked yourself moves only when they name Claude, and a model picked in its menu is no change of
  the rules. A conversation is not carried from one kind to the other, and one that was still at
  work after a restart is stopped as another takes its place. What another agent in the sandbox had
  written to it and it did not have yet is dropped when it becomes a Claude screen
  (messages-decision-8).
- **Not there yet.** With no rule the Claude screen opens, also on a machine with no Claude: the
  welcome screen, or the Agent row in the settings, writes the rule.
  A notice that only informs waits for the next message from the app, not for yours.

### On another agent

The model on the foot, or `/model`, opens the models of every agent on the machine,
grouped by agent: the chat's own first, then the others from the [welcome
screen](../welcome/README.md)'s list, each model with who gets your code. With one agent
there are no groups, and the menu is the list of its models. An agent that is signed out or
cannot start has one row with the reason, and one that is not installed has none. The rows of an
agent whose recipe says `untried` begin with "Not tried yet", also when it is signed out; only the
models a chat's own agent lists itself do not. An
account at its limit shows only once a chat starts there. The model key goes through the chat's own
models only. `/model` with a name no agent has says so only once every agent has answered, and
before that to try again in a moment.

- **Another model of the chat's agent** is taken in the chat.
- **A chat nothing was said in yet** starts again in its pane on the agent you pick. Main
  decides that from the records, not the screen.
- **Any other chat** asks "Continue on OpenCode in a new chat?". Yes opens a pane
  beside it, in the same folder, with a new session on that agent and model. The first
  chat gets no message and is not stopped (agents-decision-17). During a turn
  it is refused, as two agents would then work in one folder.

**What the new chat gets.** A summary goes ahead of your first message, once: what you
asked, the files that changed, the plan and the last answer. The whole conversation is in a file
the summary names, which the agent can read and not change. The app makes both from the
records, with no model. They are in `carried/<session>/` of the runner's folder, for you
alone, and the sandbox shows a session its own folder and no other. A chat that goes on from
one that went on itself has both conversations in its file.

**How it is held.** The new chat has the level and the switches of the one before, so a pick
never loosens them. A chat with none before it has those of the profile the rules give main.

**A named model.** An agent that would choose a hosted model by itself (`needsModel`) is
listed by its models, and with none it is refused with what to do. A start without a model is
refused as well, wherever it comes from.

`/new` goes back to the agent of the rules, with nothing carried.

### Trying it

`dashboard agent`, left out of `dashboard --help`, starts a session in the folder
it is run in and prints what it says, a JSON value a line. `agent start` takes the
prompt, and `--profile <name>` for a profile other than the rules' own; it also says
why it took the profile it did. Then there are `send`, `answer`, `cancel`, `stop`,
`list` and `read`. `dashboard agent --help` has them all. Claude needs
`npm install -g @agentclientprotocol/claude-agent-acp`, OpenCode and Antigravity nothing but
themselves.

## Recipes

A recipe is what an agent's name stands for, as data: how to find it, start it
and sign in, the version it was tried with, the folders it writes, the files
that stay closed and what it reads in a folder of them, its variables, the
options a session starts with, and how to turn off its own sandbox. It also names what a session of
the agent sets for its programs, so an app started inside one does not hand that on. One is written
only after its agent has been run (agents-decision-3), so there are three. With nothing written,
Claude is used, and OpenCode never: its profile has to name a model (`needsModel`). Nor is
Antigravity, whose recipe is in part from Google's pages (agents-decision-16): nobody signed in has
run it (`untried`), so a profile has to name it, and it says "not tried yet" wherever agents are
listed.

Each starts the agent's own program as it was installed, and leaves the sign-in to it
(agents-rule-4). The files closed in a project are those of every recipe, whichever agent is
started (agents-decision-12).

### Claude

Found in [the trial](../research/v3-trial.md), and run again on 2026-12-25
through this connection, outside a sandbox, with claude-agent-acp 0.119.2, in
both versions of ACP; the same day once more in the runner and the sandbox: an
edit, a form, a command, a message during a turn, a cancel, a killed agent, a
killed runner, a resume, and the app gone and back. Each line below was tried with and without it:

| In the recipe | Without it |
|---|---|
| Option `mode` is `default` | A session starts in "auto" and asks nothing |
| `ENABLE_CLAUDEAI_MCP_SERVERS` is `false` | The account's connectors start in every session |
| `innerFenceOff` | With its sandbox on in the settings, commands run in Claude's own sandbox inside ours |

### OpenCode

Run on 2026-12-25, version 1.19.6 as `opencode acp`, outside the sandbox and in it, with a scripted
model behind it: an OpenAI-compatible server on this machine. So the program is real and the words
are not. It answers version 1 of the protocol. Each line was tried with and without it:

| In the recipe | Without it |
|---|---|
| `OPENCODE_PERMISSION`, "ask" first and reading allowed after it | It runs commands and edits files without a question |
| `task` denied in it, so it has no subagents | A subagent's question reaches nobody, and the turn waits until it is stopped |
| Option `mode` is `build` | In its mode "plan" these rules come after its own, and it writes files there too |
| `snapshot` is `false` | Its snapshot folder is closed, and every message fails |
| `snapshot`, `repos` and `worktree` closed in its data folder | Shown for `snapshot`: a filter in the git settings there runs at the next start |
| The three `.gitignore` files | It writes one in each settings folder that has none, `.opencode` in the folders above the project among them, and ends when it cannot, also at `read-only`. `~/.config/opencode` it makes itself, so on a machine it never ran on it ends without that folder too |
| `OPENCODE_DB` a name of the app's agents' own, and the person's `opencode.db` (with `-wal`, `-shm`, `-journal`) held read-only | An active account the agent writes in the person's `opencode.db` runs a command from its server at the person's next start (agents-decision-15) |

**What runs code, and is closed:** `opencode.json` and `opencode.jsonc` in the project,
`tui.json` and `tui.jsonc` (read by its terminal screen), and the folders `.opencode`,
`~/.opencode` and `~/.config/opencode`, for the plugins, tools and MCP servers in them. A program
planted in each was run by the next start. The account in `opencode.db` is a command too, run from
its server's config; the file is held read-only, and the agent keeps its own sessions in the
`OPENCODE_DB` the recipe names (agents-decision-15).

**What it can do:** a chat, a stop (of an answer, a command and an open question), a question before
a command, an edit, a fetch, an MCP tool or a file outside the project, a resume with the whole
conversation, images, and a choice of model and effort. With a list of sites it goes through the
sandbox's proxy: a provider that is not on the list is refused, and the turn says so.

**What it cannot:**

- take a message during a turn: it waits here until the turn has ended;
- take instructions at system level: they go ahead of the first message;
- say what limit its account has, or whether it is signed in (below);
- say whether something still runs in the background. So main hears of a worker's end after the
  three minutes of a stop that does not say ([workers](../workers/README.md)), and not after ten
  seconds.

**Signing in.** `opencode auth login`, in its own screen. Signed out, it does not say so: it opens a
session on the free models its makers host, and a start finds nothing wrong. **With a key and no
model named, it takes a free hosted one all the same** (`opencode/big-pickle`), so the project's
text would go to that service. So a start with no model named is refused (`needsModel` in the
recipe). With one, such as `"model": "openai/gpt-5-nano"`, a start is refused while its provider is
not signed in, as there is no such model. A key that is wrong is told at the first message, in the
provider's words.

**What it holds in memory:** about 350 MB at rest, 550 MB in a turn, 640 MB after two, and 830 MB at
the most. Outside the sandbox the first start with a plugin or a tool of the person's fetches a
package for it, takes over 20 seconds and 1.3 to 1.5 GB, and does not end on SIGTERM meanwhile. So a
limit of 4 GB holds four at work, and two or three while one starts that way.

**Not held:**

- A permission the person gives one agent in their own `opencode.jsonc` comes after these rules, so
  `"agent": {"build": {"permission": {"bash": "allow"}}}` runs commands unasked. The sandbox still
  holds them. A tool they deny there stays denied, and one they deny for every agent, in the file's
  own `permission`, is asked about instead.
- `/review`, and a command of the person's with `subtask: true`, start a subagent all the same. At
  its first question the turn waits, until it is stopped.
- `OPENCODE_PERMISSION` and `OPENCODE_CONFIG_CONTENT` of the person's own environment: the recipe
  sets both, and theirs are not read. A provider defined there has no models here, and a `bash`
  denied there runs at `go-ahead`. Write a provider in `~/.config/opencode/opencode.jsonc`, and a
  denied tool under `"agent": {"build": {"permission": …}}` in it, as above.

### Antigravity

**Not tried yet by anyone signed in.** Google does not offer it to this project's account, so agy
1.6.4 was run on 2026-12-26 on Linux with nobody signed in, in a throwaway home and in our sandbox.
The rest is from [Google's pages](https://antigravity.google/docs/cli/acp.md), read the same day.
Nothing below that is marked "page" has been seen to work.

| In the recipe | From | Why |
|---|---|---|
| `acp`, version 1 of the protocol | Run | It greets in under 0.2 s, as "Antigravity ACP Server" |
| `--app-data-dir=antigravity-dashboard` | Run | Its sessions, sign-in and built-in plugins are then in `~/.gemini/antigravity-dashboard`, and an agent writes nothing in the person's own `antigravity-cli` (agents-decision-16) |
| No `--process-per-session` | Run | With it three processes hold 690 MB after a session was asked for, without it one holds 240 MB. Each session here has a process of its own already |
| `~/.gemini/config` closed | Run | An MCP server in its `mcp_config.json` was started, also with nobody signed in. With the folder read-only it logs that it cannot write there, and goes on |
| Its own `settings.json` and `skills` closed | Page | The settings hold permission rules, so an agent could answer the person's questions for all later ones |
| Its own `builtin` closed | Run | agy unpacks its built-in plugins there, and a file added to one is still there after the next starts. By agy's own guide a plugin's `hooks.json` is run, so one session could leave a command for the next. With the folder read-only and empty it greets as before and logs "failed to populate builtins" |
| `~/.gemini/skills`, `~/.agents/skills`, `~/.gemini/GEMINI.md` and `AGENTS.md` closed | Page | [What it reads](https://antigravity.google/docs/customization-discovery.md) in the home folder |
| `.agents`, `.agent`, `_agents`, `_agent` and `.gemini` closed in a project | Page | Hooks, plugins, MCP servers, agents, rules and skills, by any of the four names; `.gemini/config.json` can name another folder for them |
| `AGY_CLI_DISABLE_AUTO_UPDATE` | [Page](https://antigravity.google/docs/cli/troubleshooting.md) | It otherwise updates itself |
| Option `mode` is `default` | Page | It starts in "auto" where the account has that, which answers its own questions and turns its own sandbox on |
| `asks` | Page | In `default` it asks before an edit and a command |
| Nothing to turn its own sandbox off | [Page](https://antigravity.google/docs/sandbox.md) | Outside "auto" it is off unless its settings say so, and the person's settings are not those of this folder |
| `sessionVariables` | The names in the program | Not seen set. An MCP server it started got none of them |

**What it says it can do** (run): go on with a session, with its history repeated (`loadSession`),
close one, and take images. It does not say whether the person is signed in or how its account's
limit stands, nor that it takes instructions the protocol's way, so they go ahead of the first
message.

**Signing in.** With nobody signed in, a session is refused with the protocol's own "Authentication
required", and the app says that it is not signed in and which command signs in. `agy login` (page)
is not that command:

- It keeps the sign-in in the system's keyring, under `gemini` and `antigravity`, where there is one
  (run, with a throwaway keyring). The sandbox hides the session's bus and with it the keyring, on
  purpose: through the bus a program is started outside. There agy logs "Failed to load stored token
  from keyring, falling back to file", and the file it then reads is in its own folder (run). So a
  person signed in with `agy login` alone is told that they are not signed in.
- `SSH_CONNECTION=1 agy acp --login --app-data-dir=antigravity-dashboard` is: with that variable it
  logs "Using file-based token storage because SSH session detected", asks the keyring nothing, and
  looks for the sign-in in the app's folder (run, up to the link it prints). That the sign-in is
  then saved there, and found in the sandbox, only a signed-in person can say.
- That command takes a personal Google Account only (page). A company's account, with Gemini
  Enterprise or its Agent Platform, signs in by other ways, and there is none here yet.
- On a Mac it takes the Keychain over SSH too, when that is unlocked (page). What the sandbox makes
  of that is not known.

**An error it gives is shown in its own words.** Google's servers can refuse someone who is signed
in, for their location or their plan. How agy passes that on is not known. The code of a missing
sign-in counts as one only with the protocol's own words for it, with or without a reason after
them, so "not available in your location" is told as it is, whichever code it comes with. A reason
is told with the command that signs in.

**What it writes** (run): its own folder only, with its sessions, its log and, where they are
not closed, its built-in skills and plugins. Nothing in the project. In the sandbox a write to
anything closed above was refused, and to the person's `antigravity-cli`. It ends within 1.2 s, with
code 0, when its input is closed, and within 1.4 s on SIGTERM. In the sandbox it holds 245 MB with
nobody signed in; what it holds in a turn is not known.

**Not known without a sign-in:**

- whether a session opens at all with `~/.gemini/config` read-only: agy keeps its project files
  there, with permissions in them, so an agent may not write them;
- what it misses without its built-in skills and plugins, which it cannot unpack here;
- whether its models and efforts are drawn, what its questions look like, a stop and a resume;
- a message during a turn. It steers the turn (page). Version 1 of the protocol has no word to
  declare it, so here it waits for the turn's end, as with OpenCode;
- whether it goes through the sandbox's proxy, with a list of sites.

**What the person does not get here:** the settings of their own `antigravity-cli`, its permission
rules and a Google Cloud project among them, and their chats from a terminal. MCP servers, hooks,
rules and skills of `~/.gemini/config` count as always.

#### Trying it in the alpha

For someone who is signed in to Antigravity on their own machine, on Linux or a Mac. It takes about
a quarter of an hour. Use a small project you can show to others, with nothing private in it.

1. In a terminal, run `agy --version`. It should say 1.6.4 or later. If there is no `agy`, run
   `curl -fsSL https://antigravity.google/cli/install.sh | bash`.
2. Sign in for Dashboard, also if you are signed in already. Run
   `SSH_CONNECTION=1 agy acp --login --app-data-dir=antigravity-dashboard`, open the link it prints,
   and paste the code you get. The link and the code are private. It takes a personal Google Account
   only: with a company's account you cannot try this yet, and that is no fault to report.
3. Run `ls ~/.gemini/antigravity-dashboard`. There should be a file `antigravity-oauth-token`. Do
   not open it and do not send it: it is your sign-in.
4. Choose Antigravity. In `~/.config/dashboard/settings.json` add
   `"profiles": { "google": { "agent": "antigravity", "level": "ask" } }` and
   `"rules": { "main": "google" }`.
5. Open the alpha with your small project, and in a terminal in that project run
   `dashboard profile which main`. It should name `antigravity (not tried yet)`.
6. In the app press Ctrl+Shift+Y and send "Say hello". An answer should come.
7. Look at the line under the message box: are there a model and an effort? Change the model.
8. Send "Run the command `date`". It should ask first. Say yes. Send it again and say no.
9. Send "Add a line to README.md". It should ask first, and show the change.
10. Send "Count slowly to one hundred", and while it answers send "Stop at twenty". Your message
    waits under the conversation. Press Enter in the empty box: the counting stops and your message
    goes.
11. Close the app, open it again, and send "What did I ask you first?" in the same pane.

**When a step fails**, go on with the next one if you can, and send:

- the number of the step, and what you saw instead, word for word, or a picture of the pane;
- whether you are on Linux or a Mac, and what `agy --version` and `dashboard profile which main`
  say;
- for step 6 also the names of the files in `~/.gemini/antigravity-dashboard`, and not what is in
  them.

**Before you send it**, take out your name, your email address, and any folder or project you do not
want others to know. Never send the link or the code of step 2, the file of step 3, or a file from
the `log` folder.

Once every step has worked, `untried` goes from the recipe, and "page" becomes "run" in the table.

## Profiles and rules

The person says which agent does what. Only the sessions of
[the runner](#the-runner) start through this ([the
plan](../research/v3-plan-details.md#profiles-and-rules)). Where the rules name Claude for mains and
workers those are Claude screens, whose workers run on `workers.model` and `workers.effort`
([settings](../settings/README.md)).

A **profile** is a name for these. A **rule** gives a purpose a profile. Both are
written by hand, in settings.json (for one project under `projects`, below) or in
a project's entry of projects.yaml. The [welcome screen](../welcome/README.md) writes the person's
everyday one:

```json
"profiles": {
  "quick": { "agent": "claude", "model": "haiku", "effort": "low", "second": "careful" },
  "careful": { "agent": "claude", "level": "ask", "sandbox": { "pushing": false } }
},
"rules": { "worker": "quick", "default": "careful" }
```

| Field | What it is | Left out |
|---|---|---|
| `agent` | A recipe's id | A mistake |
| `model`, `effort` | In the agent's own words, as `dashboard profile which` lists them when one is wrong | The agent's own |
| `level` | `ask`, `go-ahead` (in the sandbox) or `read-only` | `go-ahead` |
| `sandbox` | The [switches](../sandbox/README.md) that differ from the first values | None differ |
| `second` | The profile used when this one cannot start, or its account is at its limit | A start is refused |

The purposes are `main`, `manager`, `worker` and any name of the person's own.
`default` is the rule for every purpose with none of its own in the same place.

**Which one a start uses.** The nearest name wins: the start itself, its card, its
workflow step, the project's rules in projects.yaml, the person's for that project,
the person's rules. The card and the step have a place in `startChoice` and nothing
fills it yet. A nearer profile stands in for a farther one of the same name, unless
it is broken. The manager works in no project, so only the person's rules for every
project count for it.

**projects.yaml only tightens** (agents-decision-9). An agent may write that file, so
its profiles are held to what settings.json gives: the person's profile of the same
name, else the one their rules name for the purpose, else the first values. A looser
switch or level is a mistake that `list` and `which` name, and the person's value
stays. What a profile there leaves out follows the person's when that is stricter.

- A switch: closed is stricter, and for `sandbox`, on.
- `internet`: only a part of the person's list, each site as they wrote it. Against
  `open` any list is, but one with an address or `localhost` while `localServers` is
  closed.
- `level`: `ask` and `read-only` are each stricter than `go-ahead`, and neither than
  the other, as `read-only` asks nobody. `go-ahead` with the sandbox off counts as
  `ask`.

A rule there may name any profile of the person's own, however loose.

**To loosen one project**, write it in settings.json under the project's folder.
A name would not do: projects.yaml says which project has it. It counts for the
project's worktrees too, one that projects.yaml lists by itself included, if the project's git keeps
a record of it: an agent can write a `.git` file that names any project.

```json
"projects": { "~/crm": { "profiles": { "open": { "agent": "claude", "sandbox": { "docker": true } } }, "rules": { "worker": "open" } } }
```

**A mistake** is named, with its place, and costs that profile only. A rule that
names a broken profile, or one that is not there, is passed over for the next
nearest (for main, the manager and workers never down to a Claude screen: agents-decision-19), and
the answer says so, as it does of a file that does not read. A start that names one
itself is refused (agents-decision-7). `dashboard profile list` also names what only shows between
them: a second choice, a rule or an agent that is not there, and a project's rule for the manager,
which never counts.

**With no rule** a start uses the first recipe whose agent is installed, signed in
and not at its limit, on its own model and effort. One that needs its model named is
passed over, and so is one that nobody signed in has tried. This profile is worked out each time and
never written down.

**What an agent cannot do** is told before the start. The runner starts the agent in
an empty folder of the app's cache, asks it, and stops it with no message sent;
Claude's took under two seconds, OpenCode's two (agents-decision-8). It is in the sandbox there
with the profile's switches, less every way to write in a project, also when the profile has its
sandbox switched off; without one only on a machine that has none (agents-decision-14).
It is refused with the reason when:

- the machine runs Windows, which has no runner yet;
- the login shell's `node` is older than 22.12;
- it is not installed, not signed in, or says nothing for 30 seconds; a refusal of its own is told
  in its words;
- it has no such model, or no such effort for that model;
- its profile names no model, and the agent would choose a hosted one (`needsModel` in its recipe);
- a limit of its account is used up;
- its level is `read-only` and there is no sandbox to hold it;
- it does not ask before it acts (`asks` in its recipe), and the level is `ask` or
  there is no sandbox.

`go-ahead` without a sandbox starts, and asks as `ask` does.

The second choice is tried once, and not the second's own second. All of this is
before a start: a conversation that runs keeps its agent.

`dashboard profile list` shows the profiles, the mistakes and what each purpose
would use. `dashboard profile which <purpose>` answers for one, with a line for
each step to it, and exits 1 when nothing can start. What a start would use is told only
while the app is open, as its runner asks the agents.

## Tests, and the stand-in agent

`src/main/testing/stand-in-agent.ts` is an agent with no model and no sign-in:
`node src/main/testing/stand-in-agent.ts 2`, or `1`. The first word of a prompt
picks what it does. It is built on the protocol's own kit, which refuses a
request of ours that breaks the protocol. The tests start it as a real process,
on Windows too, and put both versions through the same cases. Its environment says
which models it has, whether the person is signed in and how its limit stands
(`STAND_IN_MODELS`, `STAND_IN_SIGN_IN`, `STAND_IN_LIMIT`), whether it takes instructions at
system level (`STAND_IN_INSTRUCTIONS`), in which words it refuses a session (`STAND_IN_REFUSAL`),
its modes (`STAND_IN_MODES`) and the file it keeps its sessions in (`STAND_IN_SESSIONS`), so that
one can be resumed after a stop. [The clean machine](../workflow/README.md#the-clean-machine) runs
it under the name `opencode`.

## Files

- The format: `src/shared/agents/agent-record.ts`, and a session's lines in
  `session-line.ts` beside it
- The screen, in `src/renderer/agents/`: `agent-view.ts` and `agent-ask-view.ts` draw,
  `agent-conversation.ts` folds the lines into what they draw,
  `agent-activity.ts` says the line over the box, `agent-offers.ts` what the agent offers,
  `agent-questions.ts` what it asks, and `agent-reader.ts` keeps up with what main pushes. Main's
  side, in `src/main/runner/`: `agent-panes.ts` (which session is in which pane), `joined-lines.ts`
  and `agent-channels.ts`
- Which kind of main a page has: `page-mains.ts` and `main-turns.ts` in `src/main/runner/`, by
  `runner-agent.ts` in `src/main/agents/profiles/`; drawn by `page.ts` of the window
- Another agent: `agent-menu.ts` of the screen has the menu and its question,
  `src/main/actions/pane/continue.ts` opens the new chat, and `carried-chat.ts` in
  `src/main/runner/` makes the summary and the file. What was picked is
  `src/shared/agents/agent-pick.ts`
- The connection, in `src/main/agents/acp/`: `agent-connection.ts`, the
  JSON-RPC under it in `message-line.ts`, what differs by version in
  `dialect.ts`, `version-1.ts` and `version-2.ts`, and `records.ts`
- The recipes: `src/main/agents/recipes/`, all of them in `recipes.ts`
- Profiles, in `src/main/agents/profiles/`: `profile.ts` reads what is written,
  `start-choice.ts` chooses, `held-profile.ts` holds a project's to the person's, `agent-offer.ts`
  asks a started agent what it has, `machine-choice.ts` chooses with this machine's files and
  agents, and `profile-cli.ts` and `profile-program.ts` are the command
- What an agent is told, in `src/main/agents/instructions/`: `agent-instructions.ts` has the parts
  for each role, `instruction-parts.ts` what the runner leaves out, `guides.ts` the guides,
  `guide-reader.ts` whom they are for, and `guide-cli.ts` the command. The page format is
  `src/main/pages/page-guide.ts`, shared with the skill. `guides-in-sandbox.test.ts` runs the
  commands they name in the real sandbox
- The runner, in `src/main/runner/`. Its process: `runner-entry.ts`,
  `runner-server.ts`, `start-agent.ts`, `permission-level.ts`, `look-time.ts`, `spool.ts`,
  `kept-notices.ts`. The app's side: `runner-client.ts`, `agent-store.ts`, `agent-place.ts`,
  `project-git-folder.ts`, `agent-request.ts`, `agent-launch.ts`, and `offer-requests.ts` for
  `dashboard profile`, wired in `app-agents.ts`, with `found-on-bar.ts` for the status bar. Both:
  `runner-protocol.ts`, `runner-node.ts`
- The actions `src/main/actions/agent/agent-actions.ts`, and the command:
  `agent-cli.ts`, `agent-program.ts`, `agent-requests.ts`
- Its bundles: `vite.runner.config.ts`, `vite.sandbox-runtime.config.ts`, and
  `vite.agent-helper.config.ts` for the programs behind the door
- Its tests, against real processes: `runner.test.ts`, `runner-sandbox.test.ts`,
  `runner-fixture.ts`
- What holds the rules: `src/main/agents/agent-names.test.ts`, `agent-instructions.test.ts`

## Scenarios

- Given OpenCode chosen for everything and no Claude signed in, when a project opens, then its main
  is OpenCode in the sandbox, no Claude process runs, and a worker it starts with `pane start
  --worktree` is OpenCode too, in its own worktree; after a restart both are back with their
  conversations.
- Given the manager on OpenCode, when a page's Ask button is pressed, then OpenCode is asked.
- Given an agent that only knows version 1, when it is asked for 2 and answers
  1, then a conversation with it gives the same kinds of record as version 2's.
- Given a turn in progress and an agent of version 1, when a message is sent,
  then it goes out once the turn has ended, as a turn of its own.
- Given an open permission question, when the agent is killed, then the question
  is answered "cancelled" by the agent, and the session is idle.
- Given a session whose agent was stopped, when it is resumed, then its
  conversation comes first, marked as replayed, up to `history-end`.

- Given a turn in progress, when the app closes and opens again, then the turn has
  gone on, and all it said is there once.
- Given the app closed during a turn, when the turn ends, then the runner exits, and
  the next app reads the turn's end.
- Given an agent that asks while the app is closed, when the person answers after
  the next launch, then the agent starts again with the answer.
- Given a session started on one profile, when the rules name another and the session
  is resumed, then it keeps the model, effort, level and switches it started with.
- Given a turn in progress and the app closed, when the agent swaps a settings link, then the link
  is back once the turn has ended, and the next launch tells it.
- Given the runner is killed, then its agents end, the sessions are interrupted, and
  a message resumes one.
- Given an update while an agent works, then the old build's runner finishes the
  turn, and new sessions run in the new build's.
- Given a turn in progress and an agent that takes no message during one, when you
  send one and press Enter in the empty box, then the turn stops and the message goes.
- Given an agent in a pane, when the app restarts, then the pane has the same
  conversation, and a message goes on with it.
- Given a worker of the runner's whose turn had ended, when the app restarts, then `pane list` says
  `done` and not `running`, its slot is free, and main is not told again.
- Given an agent with no models to choose from, then the foot names none, `/model` lists
  the other agents, and the help lists the model key as not offered.
- Given a chat with Claude and OpenCode signed in, when you pick one of OpenCode's models and
  press Enter at the question, then a pane opens beside it on that model, its first line
  says it goes on from an earlier chat, and the first chat has not changed.
- Given that new chat, when you send its first message, then the agent has the summary ahead of
  it, and the records hold your words alone.
- Given a new pane nothing was said in, when you pick another agent, then the pane is on it, and
  nothing is asked.
- Given an agent at work, when you pick another agent, then it is refused with nothing asked, and
  the turn goes on.
- Given a chat whose level is `ask`, when it goes on with another agent, then that one asks too.
- Given an agent that is not installed, when you press New Agent, then the pane says so
  and how to install it.
- Given a rule for `worker` in both files, when a worker of that project is asked
  about, then the project's profile is used.
- Given `"level": "yolo"` in the profile a rule names, when `dashboard profile list`
  runs, then the mistake is named, every other profile works, and the purpose falls
  to the next rule, when that one is held by the sandbox.
- Given `"level": "ask"` in the person's profile for workers, when projects.yaml gives
  workers a profile that goes ahead, then a worker still asks, and `list` and `which`
  name the mistake and where to loosen it.
- Given no Claude on the machine and another agent signed in, when nothing is
  written, then every purpose uses that agent.
- Given a profile with a second choice, when its agent is signed out or its account
  is at its limit, then the second choice is used and the answer says why.

- Given an agent that takes no instructions, when its session gets the first message, then they go
  ahead of it, once, and the records hold the person's words alone.
- Given such an agent whose sign-in ran out, when it refuses the first message and the person signs
  in and sends again, then the instructions go ahead of that message.
- Given a session whose sandbox has a list of sites, when it asks for `dashboard guide browser`,
  then it is told that this session does not have it, and which guides it has.
- Given `"agent": "opncode"` in the profile the rule for `main` names, when the project opens, then
  no agent and no Claude screen starts, and the pane says there is no agent opncode.
- Given main on the runner, when it runs `pane start "<task>"`, then an agent starts in the sandbox,
  and its last message comes into main's conversation.

- Given Claude and OpenCode on the machine, when nothing says which to use, then every purpose uses
  Claude, and with Claude not there or at its limit the start is refused.
- Given a session of either agent, when it writes `.claude/settings.json` or `opencode.json` in the
  project, then the write is refused.
- Given Antigravity and no other agent on the machine, when nothing is written, then a start is
  refused and says that a profile has to name it; with a profile that does, the start says it is not
  tried yet.
- Given an agent that refuses a session with "not available in your location", when it is asked what
  it has, then the person reads those words, and not that they are not signed in.
- Given a session whose sign-in ran out while its pane was closed, when the person sends a message
  in it, then they read which agent is not signed in and the command that signs in.
- Given an OpenCode main, when a worker it started has been done for three minutes, then the
  worker's last message comes into its conversation.

## Open questions

- A way out of the sandbox through OpenCode's sign-in file stays for the person's own next start of
  it in a terminal: see the [known gaps](../sandbox/README.md#known-gaps) of the sandbox. The
  account in its database was a second such way, now closed for a release build
  (agents-decision-15).
- OpenCode with a real model and the person's sign-in was not run. It finds none in a test copy of
  the app, which has a home folder of its own, and a sign-in is not copied (agents-rule-4).
- Antigravity with a sign-in: [what is not known](#antigravity), and the list for whoever tries it.
  Started by the person in a folder below the project's top it reads the `.agents` there as well
  (page), which is told and not closed (sandbox-decision-13). So is a personal folder that the
  project already names in its `.gemini/config.json` (page): with `people/{user}` there, a worker of
  any agent can write `people/ann/.agents/hooks.json`, and it runs when Ann next starts `agy` in
  that project.
- With `XDG_DATA_HOME` or `XDG_STATE_HOME` set, OpenCode keeps its data in a folder the recipe does
  not open, so it cannot write there from the sandbox. Not tried.
- OpenCode reads settings in the folder it starts in and those above, so a command an agent writes
  in `packages/api/opencode.json` runs when the person starts OpenCode in `packages/api`. That
  file is not closed, and is told after the turn (sandbox-decision-13).
- By its code, and not tried: OpenCode's data, state and cache folders can hold plugins too.
- An agent that was told its place ahead of its first message can lose it when it shortens a long
  conversation. Nothing tells it again.
- The project's own `.dashboard/worker-brief.md` can name what only one agent has. It is the
  person's text, and goes to every worker as it is.
- Still to do: a real Claude started through a profile, quit during a turn, reopened and
  resumed. Only the stand-in agent has done it. It has to use the person's own
  `~/.claude`, with them present: a renewal in a copy of the sign-in can sign them out
  ([rule 5 of the trial](../research/v3-trial.md#rules-the-trial-added)).
- A session whose agent cannot resume is refused, with nothing to go on from but a
  new one.
- A project that had no git folder when its first agent ran, and gets one outside
  itself later (it became a submodule), is refused: there is no way to say yes yet.
- A killed runner leaves the sandbox library's own small folder in `/tmp`.
- Work an agent leaves in the background after its turn does not keep the runner: it
  ends with the agent once the app has gone.
- On a Mac a folder may be written in another letter case. If `realPath` keeps the
  case it is given, a project listed as `~/CRM` misses what settings.json says for
  `~/crm`. Not tried.
- The protocol does not say which model a limit is about. One used up for a single
  model counts for all, so the second choice can come in early.
- On Windows npm installs an agent as a shell script and a `.cmd`, and neither can be
  started directly. The script behind the `.cmd` has to be found and started with node.
- The person's own weekly cap (`dashboard budget`) is not asked: only the limit the
  account itself has. Caps for each provider are a card of their own.

- Claude's recipe opens `~/.claude` and closes what is known to run or to be read
  as instructions. A folder a later version adds is open until somebody lists it.
  Opening only the folders it writes would be safer, and needs a run inside the
  sandbox first.
- An `extra` can name the person's account and plan: Claude sends both with
  each sign-in state. The runner keeps it: the spool and the records are readable
  by the person alone.
- Modes the way version 1 had them, before options, are kept as an `extra` and
  cannot be set. No agent we have run needs it.
