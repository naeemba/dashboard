# Agents: decisions

Settled questions. Read the entry before arguing with one.

## agents-decision-1: The kit gives the types, and the line to the agent is ours

2026-12-25. The kit has a client for each version. Ours is about 100 lines of
JSON-RPC in `message-line.ts`, and takes only types from the kit. The reasons,
read in the code of 2.15.0:

- The version 2 client closes the connection when the agent answers with
  version 1. Taking 1 would mean a second client over the same process, or
  starting the agent twice.
- A line that is no message is dropped with nothing said to us. We want it as a
  notice: it is often the only sign of what is wrong.
- The version 1 client drops an update of a kind it does not know. The plan says
  keep it.

So the kit is a development dependency and nothing of it ships. It is used in
full on the other side, in the stand-in agent, where its strictness is a check
on what we send.

## agents-decision-2: One greeting, with both versions' fields

2026-12-25. The greeting asks for version 2 and also carries version 1's
`clientInfo` and `clientCapabilities`. An agent of version 1 reads a version 2
greeting without them and takes it that we can do nothing, so it would never
send a form ([migration
guide](https://agentclientprotocol.com/protocol/v2/migration#version-negotiation)).

The guide's own way is to connect again with a version 1 greeting. That starts
the agent twice, which for Claude is a second or more at each start. An agent
that only knows version 1 need not accept a second greeting on the same line.
Both versions say unknown fields are to be ignored.

## agents-decision-3: A recipe comes from runs of its agent

2026-12-25. The recipes for Antigravity, Codex and the rest are not written from
their documentation. A closed file missing from a list is a way out of the
sandbox, and only a run shows it: the trial found four of Claude's that way.
Each comes with the card that runs its agent. Antigravity's is in part an exception
(agents-decision-16).

## agents-decision-4: The format waits in src/shared for the screen

2026-12-25. `src/shared` is for what more than one process reaches (app-rule-2),
and for now only main reaches the format. It is there all the same, since the
session screen will draw it. `shared-sides.test.ts` listed it as awaiting the
screen, and failed once the screen reached it, so the entry could not outlive its
reason. The screen is there (agents-decision-11), and the entry is gone.

## agents-decision-5: The app copies from the spool, and the socket only says there is more

2026-12-25. The events could have gone to the app over the runner's socket, with
the file for what it missed. That is two ways in: an app that was away and one
that was there would come to different records whenever one of the two had a bug.
So the socket says `grew`, and the app always reads the file.

- An older runner never writes in a database whose layout just changed. The file
  has a version, and the messages of the socket never change their shape, but for
  the one that starts an agent: only a runner of the app's own build gets that.
- A line is known by its number, which goes on from the session's last run, so a
  line read twice is stored once.
- It costs a file write and a read for each burst of events, on this machine's disk.

## agents-decision-6: An agent goes without the sandbox only for the machine's sake

2026-12-25. The plan starts an agent without a sandbox where none can start, and
says so. But an agent can cause a refusal as well: main puts a link where a
worktree was, the next worker's start is refused, and starting it anyway would
hand it the person's full rights.

So each runner tries the sandbox once, in an empty folder, before any agent. A
start goes without only when it is refused in the very same words. Any other
refusal starts nothing, and the person reads it. A machine whose refusal changes
its words between two tries starts nothing either, which is the safe side.

## agents-decision-7: A rule that leads nowhere falls to the next one

2026-12-25. A rule can name a profile that is broken or was renamed. The start
then uses the next nearest rule, and says so. Refusing would stop every worker of
a night over a typo, and the plan's walk through a machine without Claude came to
the same answer ([the
walk](../research/v3-plan-details.md#12-the-nine-rules-walked-through)).

A profile named for the start itself is refused instead: whoever named it is there
to read why.

The cost: a purpose meant to be `read-only` can fall to a profile that writes, in
the sandbox. `dashboard profile list` names the mistake.

## agents-decision-8: An agent is asked what it has, not listed by us

2026-12-25. Models, efforts, the sign-in and the limits come from the agent:
`auth/status`, `quota/status` and the options of a session, all in the kit's
preview. Tried with claude-agent-acp 0.119.2, in both versions of ACP, signed in
and signed out.

A list of models in the recipe would be old within weeks, and a look at Claude's
own files would answer for Claude alone. The cost is a start of the agent, one to
two seconds. Claude opens a session also when signed out, so an open session proves
nothing, and `auth/status` has to be asked.

Only whether an agent asks before it acts is in the recipe: ACP has no word for it.

## agents-decision-9: projects.yaml only tightens what settings.json gives

2026-12-25. The manager's agent may write `~/.dashboard`, where projects.yaml is, and
no agent may change its own limits. So a profile there is held to the person's, and a
looser value is a mistake that costs that value alone. Closing the file to the agent
was the other way, and the manager's work is to keep that file.

It is held to the person's profile of its name, and with none to the one their rules
give the purpose: a new name would otherwise be a way past the first. For the same
reason a broken profile there no longer hides the person's of that name.

`ask` and `read-only` are not ranked. `read-only` changes no file, and pushes or
sends without a question, so neither may take the place of the other.

A project is loosened in settings.json, under its folder. The cost: a rule in
projects.yaml may name any profile the person wrote for every project, a loose one
too. One meant for a single project belongs under that project.

## agents-decision-10: A short text at the start, and guides on demand

2026-12-25. An agent is told its place in a few lines, and reads the rest with `dashboard guide`.
Skills copied into each agent's home were the other way: each agent has its own folder and form for
them, some have none, and the copies stay behind.

- The guides do not send the reader to `dashboard <noun> --help`. Those usages are written for
  today's sessions, and speak of Claude's hooks and its Bash tool.
- A command is named only to a session it works for. An agent told of a command that always fails
  tries it, looks for a way round it, and tells the person the app is broken.
- Without a system level the text goes ahead of the first message, as a part of its own, and not as
  a message before it: that would be a turn with nothing to do, paid for at each start. An agent of
  version 2 repeats our message, so the connection takes that part out again.
- Only the main agent is told to write on the board. Where git tracks the board, a worker's `board
  add` is a commit on the remote's default branch, and nobody is asked. That was only a choice at
  first; since sandbox-decision-11 the sandbox refuses it, as the branch is not the worker's. What a
  worker found is in its report, and the main agent decides what goes on a card. A worker does the
  same in every project this way, and nothing of an unfinished task is on the default branch. Since
  the app is in reach, a worker may comment on the card its worktree was made for: the app writes
  that one, and refuses any other card.
- `append` and never `override`: the agent's own instructions say how its tools work.

## agents-decision-11: An agent's screen folds the records into what the chat log draws

2026-12-25. The Claude screen draws a `Transcript`, folded from the Agent SDK's
messages. The agent's screen folds a session's lines into the same one, and holds the
same conversation, box, queue and foot pieces, taken out of the Claude screen for it.

Two other ways lost. A second set of views for the new format would have to be fixed
twice until stage 3, and look different by accident. Turning the records into SDK
messages would have kept one screen, and made every agent pretend to be Claude: a
thing Claude has no message for could not be drawn.

It opens in a worker pane, beside main's Claude screen, which stays until stage 3. The
fold reads from the records only, so a pane drawn after a restart, and one drawn as
the agent speaks, cannot differ.

## agents-decision-12: A project's settings are closed for every agent, not only the one at work

2026-12-25. With two recipes, an OpenCode worker could write a hook into `.claude/settings.json`:
its own recipe does not name that file. The hook runs with the person's rights when they next open
Claude there. So the files closed in a project are those of all recipes together. In the home folder
nothing had to change, since an agent writes only its own folders there.

The cost: a project that has never seen OpenCode gets an empty `opencode.json` and `.opencode` while
an agent works in it, hidden from git and taken away after. OpenCode run there by the person
meanwhile installs its plugin package into that `.opencode`, thousands of files. The folder then
stays, and so does its `.gitignore`, which keeps them out of git.

Closing only the settings of agents installed on this machine lost: the branch is pulled on another
machine, and an agent installed tomorrow finds the file.

## agents-decision-13: OpenCode has no subagents and takes no snapshots here

2026-12-25. OpenCode does not pass a subagent's question on, so with "ask" the turn waits for an
answer nobody was asked for. Letting subagents act without a question would keep them, and make the
level "ask" untrue. They come back when OpenCode passes the question on.

Its snapshots are what its own undo goes back to, and the app has no such undo. They are a git
folder an agent can write, whose settings ran a program at the next start.

## agents-decision-14: The runner asks an agent what it has, in the sandbox

2026-12-25. An agent in the sandbox writes its own folder, and what is there can run a program at
the agent's next start. OpenCode's sign-in file did: an entry in it names a server whose settings
hold a command. The app started OpenCode outside the sandbox to ask it, so the app ran that command
with the person's full rights. It holds for every agent, since any of them may have such a file.

- **The runner, and not the app or the command.** A machine with no sandbox starts agents without
  one, and only the runner knows that a refusal is the machine's: it tried before any agent ran.
  Tried at each question instead, an agent could fill `/tmp`, have every sandbox refused, and get
  the next question asked outside. The cost: `dashboard profile` needs the app open to say what a
  start would use. Its profiles and mistakes are told without it.
- **With the profile's switches**, or a command an agent limited to a list of sites had left would
  have the open internet. Less pushing, the shared `/tmp`, Docker and the package stores, as at
  `read-only`.
- **Also with the profile's sandbox switched off.** Nobody asked for a program to run by asking what
  there is to choose from.

## agents-decision-15: OpenCode's agents get their own database; the person's is held read-only

2026-12-26. OpenCode keeps its console accounts in `opencode.db` in its data folder, which the
agent may write. An active account there names a server, and OpenCode fetches `<url>/api/config`
from it at every start and runs a command in an MCP server the reply holds. So an agent that wrote
a row of its own — a `url` it controls and any token, made active with an `active_org_id` — ran a
command at the person's own next start of OpenCode in a terminal, outside any sandbox, with their
full rights. Shown with OpenCode 1.19.6 in a throwaway home: a planted account and a local server,
and `opencode`, `opencode mcp list` and `opencode --pure` each ran the command. This is the account
door of the sign-in-file gap (sandbox Known gaps), now closed.

- **A database of the agents' own, by `OPENCODE_DB`.** The recipe names a store the app's agents
  keep their sessions in, under the data folder, not the person's `opencode.db`. OpenCode reads its
  accounts from the one `OPENCODE_DB` names, so a row left in `opencode.db` is never read by an
  agent, and a row an agent writes in its own is read only at another sandboxed agent's start, never
  the person's. Sessions there resume across a restart, tried in a throwaway home.
- **The person's `opencode.db` held read-only**, with its `-wal`, `-shm` and `-journal`: a `held`
  file in the recipe, closed whatever the settings switch says, unlike the recipe's `closed`
  settings, which the switch may open. Without the companions closed too, a write-ahead log or
  rollback journal an agent crafted beside it could be applied at the person's next start. That the
  database is WAL does not help: SQLite replays a crafted `-journal` over a WAL database too.
  Each held file is a read-only bind an agent cannot unlink, rename or write, shown in a throwaway
  home.
- **Nothing of a sign-in is read** (agents-rule-4). The file is held and the agent's store sent
  elsewhere; the app never opens `opencode.db` to read what it holds.
- **Not a data folder of the agents' own.** That would be sturdier against a companion file, but
  OpenCode reads the sign-in from `auth.json` in the data folder a start names, and names it by
  `XDG_DATA_HOME`: a folder of the agents' own gives an empty `auth.json`, and the agent is signed
  out of the person's account. So the data folder stays the person's, shared for the sign-in, and
  only the database and its companions are held. A master journal under a random name is out of
  reach, as it needs a database the agent may write in rollback mode, which the held file is not.
- **Two costs.** A console account the person signed in to in their own `opencode.db` is not seen by
  the app's agents, so they do not get a model that account would give; and the app's own chats are
  in `OPENCODE_DB`, not the person's session list in a terminal.
- **Only the release name is held.** By its code, OpenCode 1.19.6 names the file `opencode.db` on
  its `latest`, `beta` and `prod` channels, and `opencode-<channel>.db` on any other. A person who
  runs such a build, or sets an `OPENCODE_DB` of their own in the data folder, reads a file an agent
  may write, so there the door stays open. A hold names a path, not a pattern, and a channel can
  have any name.
- **The sign-in file is not closed this way.** OpenCode renews its OAuth sign-in in `auth.json` in
  the same data folder, so that file stays writable to the agent and its own door stays open.

## agents-decision-16: Antigravity's recipe is in part from Google's pages, and says so

2026-12-26. agents-decision-3 asks for a run. Google does not offer Antigravity to this project's
account, and no way round that is looked for. So agy 1.6.4 was run with nobody signed in, and what
that cannot show is taken from Google's documentation. Waiting for a sign-in was the other way, and
then nobody who has one could try it.

- **Each line says where it comes from**, in the recipe and in [its table](README.md#antigravity): a
  run or a page. What neither says is listed as not known.
- **It is "not tried yet" until a signed-in person has run it.** The words are wherever agents are
  listed, and no start takes it unless a profile names it: that it asks before it acts is only from
  a page. The cost: with Antigravity alone on a machine, nothing starts until a profile is written.
- **An app data folder of the app's own**, by `--app-data-dir`, as OpenCode's agents have their own
  database (agents-decision-15). The person's `~/.gemini/antigravity-cli` holds the programs of
  agy's built-in plugins. A line added to one was still there after the next start, so an agent that
  may write that folder leaves code for the person's own use of the plugin. Closing the parts that
  run was the other way: agy unpacks some of them itself, and which others it writes once signed in
  is not known. In the app's own folder the built-in plugins are closed, since one session could
  leave a hook there for the next. The cost: agy cannot unpack them, and goes on without.
- **A second sign-in is the price, and mostly due anyway.** agy keeps its sign-in in the system's
  keyring, which the sandbox closes, since the session's bus also starts programs outside. A filter
  on the bus would hand an agent every password in the keyring. So the person signs in once more,
  with agy's own command, which keeps that sign-in in a file. The app copies nothing
  (agents-rule-4).
- **Without `--process-per-session`**, which Google's entry in the ACP registry has. It keeps
  sessions of one process apart, and here each has its own.
- **A refusal counts as a missing sign-in only in the protocol's own words**, with or without a
  reason after them, for every agent. OpenCode gives one. The code alone would turn "not available
  in your location" into "not signed in", and send the person to sign in again and again. The cost:
  an agent with other words for a missing sign-in is told as "cannot start", with those words.

## agents-decision-17: A chat goes on with another agent in a new one, told by the app

2026-12-26. The person picks another agent's model in a chat. ACP has no way to hand a session from
one agent to another, so a new session has to be told what the old one was about.

- **A new pane, and the old chat as it was.** Taking the place of the old one would hide a
  conversation the person may want to go back to. A chat with nothing said in it has nothing to
  keep, so it changes in place and is not asked about.
- **The app writes the summary, from the records.** Asking the old agent for one fails when it is
  most wanted, with its account at its limit or signed out, and adds a turn to a chat that is to
  stay as it was. The price is a list of what was said and changed, not a judgement of it. The whole
  conversation in a file makes up for that.
- **Ahead of the first message, not at system level.** It holds words from an earlier conversation,
  web pages and command output among them, and instructions at system level would give those the
  weight of the app's own.
- **A read-only file, shown to that session alone.** The runner's folder stays hidden from agents,
  as it holds every session. The file is not in the project, where it could be committed.
- **The level and the switches come along, and the effort does not.** A pick is of an agent and a
  model. Were the rules read again, a chat held to `ask` could go on in one that goes ahead. An
  effort is in the old agent's own words.
- **No second choice.** The person named one agent; starting another would send their code to
  someone they did not pick.
- **One list of agents.** The menu, the settings' Agent row and the welcome screen read the same
  one, so what is said of where the code goes is written once.

## agents-decision-18: Main, workers and the manager follow the rules, and Claude keeps its screen

2026-12-26. The agent chosen in the settings reached New Agent alone, so on a machine with no Claude
a project's main and the manager did not work.

- **An agent with a screen of its own in the app stays on it** (`hasOwnScreen` in its recipe,
  Claude's alone). Rules that name Claude, or none at all, change nothing for whoever works on
  Claude screens today. Stage 3 takes that screen away, and the field with it.
- **Asked as the page opens, not as the rule changes.** A switch in the middle of a conversation
  would take it off the screen. So a main that something was said to stays until its page opens
  again. Keeping its agent past that, until `/new`, was the other way: then the choice made in the
  welcome screen would not reach the project already open behind it after one word was said there,
  and nothing would say why.
- **Another model counts as another agent**, since the person may have changed it for who gets their
  code. What the rules named is kept with the conversation and compared. What it runs on is not, as
  that can be the second choice, or a model picked in the menu, and the conversation would be lost
  at each open. Freedom is not compared: one switch flipped would cost every main its conversation.
- **Nothing is guessed with no rule.** The first installed agent could be one the person never chose
  to send code to.
- **`--model`, `--effort` and `--mode` are refused** where workers run on another agent, and not
  dropped: `pane start --model opus` would otherwise start something else and say it was done.
- **A ship starts the agent with the card's text in place of `/start-task`**, a skill only Claude
  has. It is held to the same clean checkout and fresh base as a Claude's.
- **Rights are the role's, as before.** Main and the manager have the wider sandboxes that
  `agent-instructions.ts` already tells them of. A main in the sandbox still starts no ship and no
  review (workers-decision-26); it starts a worker on the card, and the refusal says how.
- **A worker's report always reaches its main**, also one written in the sandbox for a main that is
  a Claude screen by then. A Claude main starts such workers and reads their reports anyway.

## agents-decision-19: A mistake in the rules opens no Claude screen

2026-12-27. This replaces a part of agents-decision-18: there a broken profile, or an agent the app
does not know, counted as no rule. You write `"agent": "opncode"` in the profile that is to hold
main to the sandbox, and main opened as a Claude screen with all your rights, and nothing said so.

**Where a rule was passed over, or its agent is not known, and what is left is a Claude screen or a
profile with its sandbox off, nothing starts and the mistake is told.** No rule at all keeps the
Claude screen.

- **A next rule that leads into the sandbox is still followed** (agents-decision-7): a typo does not
  stop a night's workers where another rule holds them.
- **A second choice counts as the way on** for an agent the app does not know, as it does for one
  that is signed out. `dashboard profile which` and the page then agree.
- **A file that does not read counts too**, as what it says of main is not known. The cost: a comma
  too many in settings.json, and no main opens until it is corrected, also for a person who wrote no
  rule. The other way is the silent one this decision is about.
- **A conversation is not lost to a typo.** The one main had on the runner comes back, held as it
  was. The one on its Claude screen comes back with that screen, also by `/new` in the pane that
  told the mistake.
- **Asked where a start chooses its profile too** (`startChoice`): New Agent, `--agent` and an agent
  you picked go by the rules without the page, and a second choice or a farther profile of the same
  name can have its sandbox off.
- **On Windows nothing changes**: with no runner there is no sandbox to be held to, and it is always
  the Claude screen.
- **`--screen` is not refused**: whoever types it says what is to run.
