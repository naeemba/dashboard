# Agents

The base of v3's agent layer: a connection to any coding agent that speaks
[ACP](https://agentclientprotocol.com), version 1 or 2, and one format for all
that an agent says. It needs no Claude.

Nothing in the app uses it yet. Today's Claude screen (`docs/chat`) is separate,
and the runner of stage 2 is what will wire this in. The plan is in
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

## Recipes

A recipe is what an agent's name stands for, as data: how to find it, start it
and sign in, the version it was tried with, the folders it writes, the files
that stay closed, its variables, the options a session starts with, and how to
turn off its own sandbox. One is written only after its agent has been run
(agents-decision-3), so there is one.

### Claude

Found in [the trial](../research/v3-trial.md), and run again on 2026-12-25
through this connection, outside a sandbox, with claude-agent-acp 0.119.2, in
both versions of ACP. Each line below was tried with and without it:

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

## Open questions

- Claude's recipe opens `~/.claude` and closes what is known to run or to be read
  as instructions. A folder a later version adds is open until somebody lists it.
  Opening only the folders it writes would be safer, and needs a run inside the
  sandbox first.
- An `extra` can name the person's account and plan: Claude sends both with
  each sign-in state. Whoever stores the events decides whether to keep it.
- `order` counts from 1 in each connection. The runner has to go on from where
  the last one of a session stopped.
- Modes the way version 1 had them, before options, are kept as an `extra` and
  cannot be set. No agent we have run needs it.
