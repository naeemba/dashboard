# Agents

The base of v3's agent layer: a connection to any coding agent that speaks
[ACP](https://agentclientprotocol.com), version 1 or 2, and one format for all
that an agent says. It needs no Claude.

It has no screen yet: a hidden command drives it ([below](#trying-it)). Today's
Claude screen (`docs/chat`) is separate. The plan is in
[part 4 of the details](../research/v3-plan-details.md#4-the-agent-layer).

## The connection

The caller starts the agent's process, so that it can put a sandbox round it,
and hands it to `connectAgent`. What the agent says comes out as `AgentEvent`s,
each with our order number and time.

| Call | What it does |
|---|---|
| `open` | Starts a session in a folder, with our tools and the options it has to have |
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
| `notice` | Something the agent, or the connection, says about the session |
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

**The spool.** What an agent says is added to a plain file, a JSON value a line,
before the app hears that there is more. The app copies it into its records and
notes the last number it has in the same write, so a crash of either side loses
nothing and repeats nothing (agents-decision-5). The first line says the file's
version. A line cut in half by a crash is left where it is. A file from a newer
build is left too, and the log says so. The file goes once the session is over
and copied.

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
(a full disk), the file stays, and the session's next message or answer copies it
first, or is refused.

**Levels.** A session has one, set at its start:

| Level | Permission questions | What the sandbox adds |
|---|---|---|
| `ask` | The person's | |
| `go-ahead` | Answered with "allow once" by the app, in the sandbox only | |
| `read-only` | The same | The project, git and the package store are read only; pushing, the shared `/tmp` and Docker are closed |

A form always goes to the person. Without a sandbox `go-ahead` asks as `ask`
does, and `read-only` does not start.

**The sandbox.** Every agent starts in it with the switches' first values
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

### Trying it

`dashboard agent`, left out of `dashboard --help`, starts a session in the folder
it is run in and prints what it says, a JSON value a line: `agent start
[--level <level>] "<prompt>"`, then `send`, `answer`, `cancel`, `stop`, `list`,
`read`. `dashboard agent --help` has them all. Claude needs `npm install -g
@agentclientprotocol/claude-agent-acp`.

## Recipes

A recipe is what an agent's name stands for, as data: how to find it, start it
and sign in, the version it was tried with, the folders it writes, the files
that stay closed, its variables, the options a session starts with, and how to
turn off its own sandbox. It also names what a session of the agent sets for its
programs, so an app started inside one does not hand that on. One is written only after its agent
has been run (agents-decision-3), so there is one.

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

## Tests, and the stand-in agent

`src/main/testing/stand-in-agent.ts` is an agent with no model and no sign-in:
`node src/main/testing/stand-in-agent.ts 2`, or `1`. The first word of a prompt
picks what it does. It is built on the protocol's own kit, which refuses a
request of ours that breaks the protocol. The tests start it as a real process,
on Windows too, and put both versions through the same cases.

## Files

- The format: `src/shared/agents/agent-record.ts`
- The connection, in `src/main/agents/acp/`: `agent-connection.ts`, the
  JSON-RPC under it in `message-line.ts`, what differs by version in
  `dialect.ts`, `version-1.ts` and `version-2.ts`, and `records.ts`
- The recipes: `src/main/agents/recipes/`
- The runner, in `src/main/runner/`. Its process: `runner-entry.ts`,
  `runner-server.ts`, `start-agent.ts`, `permission-level.ts`, `spool.ts`. The
  app's side: `runner-client.ts`, `agent-store.ts`, `agent-place.ts`,
  `project-git-folder.ts`, `agent-request.ts`, `agent-launch.ts`, wired in
  `app-agents.ts`. Both: `runner-protocol.ts`
- The actions `src/main/actions/agent/agent-actions.ts`, and the command:
  `agent-cli.ts`, `agent-program.ts`, `agent-requests.ts`
- Its bundles: `vite.runner.config.ts`, `vite.sandbox-runtime.config.ts`
- Its tests, against real processes: `runner.test.ts`, `runner-sandbox.test.ts`,
  `runner-fixture.ts`
- What holds the rules: `src/main/agents/agent-names.test.ts`

## Scenarios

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
- Given the runner is killed, then its agents end, the sessions are interrupted, and
  a message resumes one.
- Given an update while an agent works, then the old build's runner finishes the
  turn, and new sessions run in the new build's.

## Open questions

- A session whose agent cannot resume is refused, with nothing to go on from but a
  new one.
- A project that had no git folder when its first agent ran, and gets one outside
  itself later (it became a submodule), is refused: there is no way to say yes yet.
- A killed runner leaves the sandbox library's own small folder in `/tmp`.
- Work an agent leaves in the background after its turn does not keep the runner: it
  ends with the agent once the app has gone.

- Claude's recipe opens `~/.claude` and closes what is known to run or to be read
  as instructions. A folder a later version adds is open until somebody lists it.
  Opening only the folders it writes would be safer, and needs a run inside the
  sandbox first.
- An `extra` can name the person's account and plan: Claude sends both with
  each sign-in state. The runner keeps it: the spool and the records are readable
  by the person alone.
- Modes the way version 1 had them, before options, are kept as an `extra` and
  cannot be set. No agent we have run needs it.
