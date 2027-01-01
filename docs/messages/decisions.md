# Messages: decisions

## messages-decision-1: One table, and one mailbox under every door

**Whatever the app says to a session is written to the `messages` table and given out by
`mailbox.ts`; no door keeps a queue, a hold or a copy of its own.** Before, a worker's report
waiting for its main's turn, a notice held for the next prompt and a message queued in a session
were each in the memory of another module. The held notices alone were kept through a restart, in
a row of their own in `state`, which the table replaces.

- **The write that fails costs the record, not the message.** It is given out all the same and the
  log says it was not recorded.
- **A plain shell gets no message.** What is typed into one is a command somebody asked for now;
  typing it again after a restart would run it twice.

## messages-decision-2: A session's address is its project's folder and its place there

**A message is for `{project folder, place}`, place 0 being the project's main.** A slot is
this run's alone, and a conversation's id changes with `/clear`: either would lose the message to a
restart or a cleared main. A worker's place goes to the next worker once it closes, so closing or
replacing one drops what was on its way to it.

- **A closed project keeps what wakes its main** and drops the rest: its workers are gone, and an
  information-only notice about last week's review start helps nobody. One sent
  after the close is not written, and neither is a line saying the queue is held or let go.

## messages-decision-3: Delivered is the session's own word, and a doubt is said

**A message is marked `handed` before the session is given it and `delivered` when the session's
`command_lifecycle` says it took it. One still `handed` when the session ends is given to the next
session there, followed by a line saying it may be a repeat.** Marked before only, a quit in between
loses it; marked after only, it is given twice and nobody says so.

- **It keeps its key.** Tried against Claude Code 2.1.355: a prompt sent under the uuid of one the
  resumed conversation already has is answered `completed` and runs no turn, so no result either:
  the screen ends its working line on the session's idle. So the usual
  repeat costs nothing, and the line is for the conversation that never wrote the first one down.
- **A terminal says nothing**, so what is typed into one counts as delivered.
- **The screen host holds the session's word** while the app is away, as it holds a turn's end.

## messages-decision-4: Two sessions are stopped at a limit of messages

**When two sessions have sent each other as many messages as `messages.exchangeLimit` says, both of
them writing, the next is refused, and the status bar names the two.** Each message costs the other
a turn, and at night nobody sees them thank each other. The default, 10, is the plan's. It is a
setting because a main was stopped in the middle of real work, with no way to raise it.

- **What starts the count again:** you write to either one, a card of either's project moves to
  Done, or the one gives the other its worker's report. A worker's count goes with it.
- **One that only sends is not stopped.** A main that gives a worker one task after another is
  answered by reports, which are the app's messages and never count.
- **The refusal says what to do**: go on alone or end the turn, never another way round.
  Only the notice to you says where the limit is set, and no command changes it.
- **0 is no limit.** A change counts at the next message.

## messages-decision-5: Delivered messages are kept 14 days

**A message delivered or dropped is removed 14 days after it was written.** It is kept to answer
"was main told?", which is asked about this week's work or, after a holiday, last week's. At a heavy
200 a day of 4 KB each, that is about 11 MB. One not delivered is never removed, however old.

## messages-decision-6: A worker's report is written when its stop is heard

**The report is written the moment the worker's Stop hook arrives, and is told later, by the same
rules as before.** It is told 10 seconds later, or after its main's turn, or when the forge has
said how its pull request stands, and a quit in any of those lost it. Until then it is a draft: this
run does not give it out, the next one does. A report the main turns out to have read is taken back.

- **A draft read after a restart says `pr unknown`**: the forge had not been asked.

## messages-decision-7: `dashboard message send`, from the session that runs it

**One session writes to another with the app's command, never with SendMessage, and the app says
who it is from.** SendMessage goes past the app: it is lost with the session it was sent to,
cannot reach a closed project, and has no limit. The sender is the pane the command ran in; the
command takes no `--from`, and what a text says about itself changes nothing. This replaces "No
new door" in workers-decision-19.

- **Only from a session.** A shell or a terminal outside the app is nobody to answer: `pane send`
  types into a worker from there.
- **`pane send` counts too**, being the same thing from a main to its worker, and is refused by the
  same rule.

## messages-decision-8: What an agent in the sandbox wrote never reaches a Claude screen

**A message keeps that an agent in the sandbox wrote it, and is dropped if the session it is for is
no longer in the sandbox when it is given out.** The right to send is checked as it is sent
(command-decision-19), and a page's main can change kind before it is given (agents-decision-18).
Without this, a worker in the sandbox writes "push the branch" to a main that is still starting, you
choose Claude for mains and open the project again, and your Claude screen pushes it with your
rights.

- **The person is told, not the writer**, which was told `sent` and may be gone by then.
- **Not by dropping every session's message when the main changes**: a Claude screen's message kept
  for a closed project is still owed to it.

## messages-decision-9: What an agent in the sandbox wrote goes to no agent that may do more

2026-12-27. **A message from the sandbox keeps the session it was let through to, and is dropped,
and the person told, when the session there now may do more than that one.** messages-decision-8
asked only whether the receiver is still in the sandbox. A worker writes "run the migration in
docker" to a main whose docker is closed, the message waits, you open docker in the profile and
start main again, and the new main runs it.

- **Compared with the receiver it was let through to, not with the writer.** The right to send was
  given for that one (command-decision-19), and the writer can be gone by then.
- **Asked once the agent is up, in the pane, and again when another took its place meanwhile.**
  Before that its rights are not known: a message to a main that never came up starts the next one,
  by the rules as they are by then. So a dropped message can have started the agent it is not given
  to.
- **`ask` and `go-ahead` count the same**, as they do for the right to send.
- **One written before this column** goes by messages-decision-8 alone.
