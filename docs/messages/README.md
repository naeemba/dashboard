# Messages

Everything said to a session that nobody typed: a worker's report, a notice of
the app's, a job's result, `pane send`, and what one session writes to another.
Each is a row in the records before it is given to anybody, so a quit loses
none.

## What it does

- **One path.** Every door gives its text to the mailbox (`mailbox.ts`), which
  writes it, hands it to the session and marks it (messages-decision-1). The
  doors are below.
- **Written, handed, delivered.** A message is `written` before anything else
  happens to it, `handed` just before the session is given it, and `delivered`
  once the session says it has it. A message taken back, or whose receiver is
  gone, is `dropped` (messages-decision-3).
- **After a restart** what was written goes out in the order it was written.
  What was handed over and never confirmed goes out again with a line after it
  saying it may be a repeat. A main or a worker's screen with something on its
  way is started at once, without being shown.
- **Sessions write to each other** with `dashboard message send <session>
  "<text>"`, or the `message_send` tool: a main (`main-<project>`) or a worker
  (`<project>-terminal-<n>`), of the same project or any other. The message
  opens with who sent it, which the app reads off the session that asks and
  never off the text (messages-decision-7). An agent in the sandbox writes only to
  one that may do no more than it does, so never to a Claude screen
  (command-decision-19). One still waiting when the main it is for has become a
  Claude screen is dropped, and the status bar says so (messages-decision-8). So is
  one whose main is by now an agent in the sandbox that may do more than the one it
  was written to (messages-decision-9).
- **A main that writes to its own worker gives it work**, as `pane send` does:
  the worker counts as running, and no longer as one whose work is in. A message
  from any other session leaves finished work counted as in; the worker still
  runs a turn on it, and its main hears when that ends.
- **A main whose project is closed** gets what was written to it when the
  project opens. The command says so: `kept for main-web: its project is not
  open`. A project whose folder is gone never opens, so its main has no name to
  write to. A notice that wakes nobody is not kept for a closed project.
- **Two sessions that keep answering each other are stopped** after 10 messages
  with no word from you and no finished task in between. The next is refused,
  its sender is told why, and the status bar names the two
  (messages-decision-4).
- **Delivered and dropped messages are removed after 14 days**, at launch and
  once a day. One still on its way is never removed (messages-decision-5).

How a session is given a message is as before: a Claude screen gets it in its
running turn or after it (chat-decision-7), an agent of the runner's when it takes
one (`docs/agents`), a terminal has it typed.

### The doors

| Who says it | What | Door |
|---|---|---|
| A worker's stop | Its report, a pause past its ceiling, a stall | `stop-notices.ts`, `row-notice.ts`, through `noticeDrafts` |
| The app, about a worker | A session that died, an error it gave up on, a usage limit | `session-requests.ts` |
| The queue, the budget | A start that began or failed, a hold | `pane/queue.ts` |
| The review | Started, held, stopped, restarted | `review-flow.ts` |
| A job | Its result, to the worker that asked, or to main when that one is gone | `job-runner.ts` |
| The browser | A question about tabs left open | `browser-actions.ts` |
| Memory, a new build | An agent killed at its cap, the commands that changed | `core.ts` |
| A main | `pane send`, a worker screen's first prompt | `pane/send.ts`, `screen-workers.ts` |
| Any session | `message send` | `message-requests.ts` |

What you type is no message: it goes straight to the session. Text typed into a
plain shell or a REPL is none either, and is never typed again.

### What wakes a session

`urgency` is `wakes` or `waits`. A message that waits is an information-only
notice (chat-decision-19): it starts no turn, and goes in one block before the
next prompt that does, yours included. It is marked with the prompt it rode on,
so withdrawing that prompt puts it back.

## The table

`messages`, in the records file (`docs/records`):

| Column | What it holds |
|---|---|
| `id` | The order they were written in |
| `key` | The message's name to the session, the same each time it is given |
| `time` | When it was written |
| `sender_project`, `sender_place` | The session that sent it; empty for the app |
| `receiver_project`, `receiver_place` | The session it is for: a project's folder, and its place on that page, 0 for its main |
| `text`, `urgency`, `state` | As above |
| `carrier` | The key of the prompt it went in |
| `repeated` | It may have been given before |
| `counted` | It counts towards the 10 |
| `from_sandbox` | An agent in the sandbox wrote it |
| `receiver_session` | The session it was let through to, for one of those |

## Files

`src/main/messages/`:

- `message-store.ts`: the table's reads and writes, and how long a row is kept
- `mailbox.ts`: the one path: write, mark, hand over, mark
- `exchange.ts`: when two sessions are stopped
- `notice.ts`: which of the app's notices wake a main
- `app-mail.ts`: the mailbox on what the app has open: who sits where, and how
  each kind of session is reached. A new kind of agent is a branch in `reach`
- `message-cli.ts`, `message-program.ts`, `message-requests.ts`: the command,
  and its door on the session socket

`src/main/actions/message/send.ts` is what `message send` does.
`src/main/workers/notice-drafts.ts` keeps which written report is whose.
`src/shared/chat/session-message.ts` builds and reads a session's message and
the line on a repeat, and `held-notices.ts` beside it the block of notices.

## Scenarios

- Given a worker that finished while its main was mid-turn, when the app is
  killed and starts again, then the main starts and is given the report, with
  no mark.
- Given a message handed to a session that had not confirmed it, when the app is
  killed and starts again, then the session is given it once more, followed by a
  line saying it may be a repeat. If the conversation already has it, no turn
  runs (messages-decision-3).
- Given three messages waiting for one main, when it starts, then it is given
  them in the order they were written.
- Given `main-web`'s project is closed, when `main-api` writes to it, then the
  command says the message is kept, and `main-web` is given it once the project
  opens, after a restart too.
- Given `main-api` and `main-web` have answered each other 10 times, when either
  writes again, then the command refuses, and the status bar says the two were
  stopped. When you write to either one, then they may go on.
- Given a worker closed with a message on its way, when another worker opens in
  that pane, then it is not given it, and the count of 10 starts at none.
- Given a disk that takes no write, when a worker reports, then its main is
  still given the report, and the log says it was not recorded.

## Open questions

- An agent of today's can set its own environment, and a command's sender is read from
  there. An agent of the runner cannot: its sender is known by the key of
  [its line](../command/README.md#from-the-sandbox).
- Claude Code's own SendMessage still reaches a session past the app: such a
  message is in no table and counts towards no limit. The prompts name `message
  send` instead.
- Every write waits for the disk, about 9 ms, on the main thread: three to a
  message. `synchronous = NORMAL` makes that nothing, and a power cut could then
  lose the last ones, in every table.
- A worker in a terminal, not on a screen, that ends its turn while the app is
  closed says so to nobody: its Stop hook has no app to call. A screen's is kept
  by the screen host.
- The first prompt of a worker in a terminal is on its command line, not in the
  table.
- A session that is not Claude's will be given a message on the answer of its
  next `dashboard` command, or when its turn ends (`docs/research`). Neither is
  built.
