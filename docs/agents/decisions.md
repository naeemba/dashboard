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

## agents-decision-3: One recipe, Claude's

2026-12-25. The recipes for Antigravity, Codex and the rest are not written from
their documentation. A closed file missing from a list is a way out of the
sandbox, and only a run shows it: the trial found four of Claude's that way.
Each comes with the card that runs its agent.

## agents-decision-4: The format waits in src/shared for the screen

2026-12-25. `src/shared` is for what more than one process reaches (app-rule-2),
and for now only main reaches the format. It is there all the same, since the
session screen will draw it. `shared-sides.test.ts` lists it as awaiting the
screen, and fails once the screen reaches it, so the entry cannot outlive its
reason.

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
