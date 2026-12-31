# Workers: decisions

Settled questions. Read the entry before re-litigating it.

## workers-decision-1: The main session and its workers

A project's terminals are its main session, full height on the left, and worker panes in a scrolling
list on the right, as many as have been opened. The card asked for this layout; four things it said
were changed on the way, each for a reason that is the card's own goal, and they come after the two
paragraphs on main.

**Main is the Claude screen, not a pane.** It began as Claude Code in pane 0; it is now the Agent
SDK session the Claude screen draws, started with the project in auto mode, named `main-<project>`
and given the dispatch prompt, as the pane was. The separate Claude view went with it: two Claude
sessions on one page was one too many. Its keys are heard on the terminals view while it has the
keyboard, and where a rebind makes one share a key with a terminals key the screen answers it.
The first launch after the change carries on the conversation the terminal main left, over one
the old Claude view remembered: the terminal one was the project's main, the one its workers report
to. Pane 0 keeps the number so a notification and the focus keys still name main; nothing is ever
spawned in it.

Main is started again at once after a new conversation or a /resume, so a worker's report never
finds no main to arrive at. An end nobody asked for, a crash, is not restarted: a session that dies
on start would die again in a loop. The screen says it ended, and the next prompt starts it.

**The focus keys are not Ctrl+1..9.** Ctrl with a digit is the tab jump on every platform, and
taking it would cost every tab key to reach a pane. The nine focus rows are where the five were: Cmd
with a digit on a mac, and Alt with a digit elsewhere, which used to ship unbound. The first is
main, the rest count down the worker list by place, not by pane number, so the second key is always
the top worker. Past the eighth, Alt+J/K walk the list.

**Main is called `main-<project>`, not `main`.** Every open project has a main session, and a
worker's SendMessage to `main` with two of them open names two sessions. dispatch.ts spells it.

**`<project>` is the folder's own.** `~/work/api` and `~/clients/api` both slug to `api`, and with
both open a worker's SendMessage to `main-api` could land in the other project's main. The first
folder to open is `api` and the next is `api-2`, saved by path in the app's
records (`project-names.ts`) and never given to another folder, open or not. Not handed out by
open order: a worker resumed after a restart still has `SendMessage to main-api-2` in its
conversation (`workerResumeArguments` sends no prompt), so a restart with the tabs reordered would
have sent its report to the other main. Not the projects.yaml name: the file is optional, and an
open project need not be in it.

**The Stop hook goes through the app, not to main directly.** A hook is a shell command, and Claude
Code has no command that sends a message to a named session; the mailbox under `~/.claude/sessions`
is its own undocumented business. So the hook runs `session notify <id> done`: the pane gets a green
edge, `session list` says `done`, and for a pane main's worker is in, the app may queue a short
prompt into the session of the main that dispatched it (the claimer's, for a pane claimed with
`--project`): the worker's name, its pane, and that it stopped without a report. It goes through the
session's own queue (chat-decision-7), so a main mid-turn reads it after the turn. That is the
report main can count on when a worker forgot to write or died before it could. The worker's own
prompt ended by telling it to SendMessage main, since the hook knew nothing of what the worker did,
until the hook carried its last message (workers-decision-18). A card's agent a ship or the review
loop started reports to its project's main like any worker (see "Work handed over is reported"
below); a Claude opened by hand tells nobody until a main sends it work.

**A turn end is not a stop.** A worker's turn also ends while it waits on its own background work —
a review subagent, `/pr-loop`, CI — and the next notification wakes it. Telling main at every Stop
hook (#176) gave it dozens of prompts per card, each a turn spent checking `pane list` and saying
"still waiting". #209 told main only once the worker had stayed out of `running` for three minutes,
which made every real stop three minutes late.

Claude Code's Stop hook input says which it is. `background_tasks` lists what is still in flight
(shells, subagents, monitors, workflows; empty when nothing is) and `session_crons` what is
scheduled to wake the session (CronCreate, ScheduleWakeup, `/loop`). The worker's hook runs
`session notify <id> done --stop-input`; the command reads the input and sends the app only the two
counts. Checked against Claude Code 2.1.318 with a throwaway `claude -p` whose Stop hook logged its
input: the stop it ended with a `sleep 25` still running in the background had
`background_tasks: [{type: "shell", status: "running", ...}]`, and the stop after the task woke it
had `[]`; `session_crons` was `[]` in both.

So stop-notices.ts decides each stop on its own. Anything in either list is a pause: nobody is told,
`pane list` and the workers popup say what it waits on, and the next stop decides again. Both empty
is the worker done: main is told after `REPORT_SETTLE_MS`, ten seconds, which is there because a
report is counted only once main reads it, and an idle main reads one sent just before the stop
within that. Only once until the worker runs again. A stop the worker's own SendMessage covers gets
no notice at all: chat-sessions.ts sees the message in main by its sender's name, once the turn that
read it ends. A report read before a pause still covers the stop after it. The Claude screen draws
the notice as a status line, not a prompt bubble, since nobody typed it; the older wording, still in
conversations saved before this, is drawn the same way.

The three-minute grace (`STOP_GRACE_MS`) stays only for a stop that sends neither count: a Claude
Code older than the fields, whose input lacks them, or a worker started before this whose hook still
runs plain `notify <id> done`. Dropping it would bring back a notice per turn end for those.

A main busy for longer than the settle reads a worker's report only after the notice was queued, and
a main mid-turn for ten seconds is its normal state while it dispatches. So the notice is taken back
when the report is read: `tell` answers with the queued prompt's uuid, and `heard` withdraws it
through chat-decision-7's `cancelAsyncMessage`, which does nothing once main has taken the prompt.

A pause has a ceiling, `PAUSE_CEILING_MS`, thirty minutes: a worker that leaves a dev server, a
watcher or a hung `gh pr checks --watch` running and forgets to report is never woken, so no later
stop would come. Past the ceiling main is told once, unless a report covered it, in its own words:
the worker is paused, waiting on its own background work, not stopped. Told it had stopped, main may
release it and kill the work it waits on, while `pane list` says paused. The stop that ends the
pause is still told, since main heard only that the worker waits.

Off the stream, main heard a report only when the turn that read it ended. Checked 2026-11-08 with
the agent SDK 0.3.316 and a throwaway session sent a SendMessage: the peer prompt opens the turn
with no message of its own on the stream, and its `origin`, the sender's name, comes only on that
turn's `result`.
The turn main spends on a report is the merge and the `pane release`, longer than the settle after
the worker's stop, so the notice was queued before every report was heard; then the release made the
pane nobody's, the report heard at the turn's end found no worker to cover, and main read the notice
at once, about fifteen times across #221 to #236. So the release takes the notice back: pane.release
forgets the worker's stop notices, and forgetting withdraws one still in main's queue, as a run in
the pane or a close does. A screen worker's hooks count only while the pane is still that worker's,
so a hook of one released a moment ago never reads as the stop of the next one at its number.
workers-decision-18 replaced this take-back for a finished stop, whose notice is now the report and
stays queued; only a pause's is still taken back.

A main that reads a report and does not release the worker (#219, 2026-11-06) still got the notice:
queued during its turn, main took it the moment the turn ended, before the app had read the result
that names the report, and a prompt main has taken cannot be withdrawn. So a notice due while main
is mid-turn is held, not queued, and decided when the turn ends: dropped if that turn read the
worker's report, told otherwise. Main's session is started with
`CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS`, which puts `session_state_changed` on the stream: `running`
(or `requires_action`, a permission wait) as a turn begins, `idle` after its `result`. Checked
2026-11-09 with the agent SDK 0.3.316 and a throwaway session: `running` came before the turn's init
and `idle` 3 ms after its result. The report is heard as Claude Code hands main the prompt, before
the idle, so it is in before the held notice is decided. A session that ends counts as
idle, so nothing is held for a main that is gone. The sweep that closes finished workers skips a
worker whose main is mid-turn for the same reason: a close told then, "closed without a report
read", would reach main after the very turn that read the report. A worker screen runs with the
variable too, since 2026-11-29, but only for the session actions' refusal under a running turn: its
states never reach the held notices or the close sweep, which wait on main's turns alone.

A report is heard from main's UserPromptSubmit hook (reports-heard.ts), never from the stream. The
stream carried only a report that starts a turn of its own: one that arrives while main is mid-turn
is folded into that turn as a queued command, streamed only under `--replay-user-messages`, which
the app does not pass. Every report main read mid-turn went unheard, and its worker's stop was told
as one with no report seconds after main read it: 25 of one kamandsystem main's 152 reports on
2026-11-29 came that way. Claude Code runs the hook for both, its prompt the
`<cross-session-message>` envelope naming the sender in `from-name`; a prompt the app sent or a
person typed is never read as one, whatever it quotes.

Watch for: the sender is read off the envelope's text, so a Claude Code that renames
`<cross-session-message>` or its `from-name` brings back the false notice with no error; the hook's
input carries no structured origin to read instead.

Watch for: `idle` comes only once main has nothing left to do, so a main that goes from one queued
prompt straight into the next holds the notice through all of them. Main is told late, never twice.
`idle` also waits on main's background work: the CLI holds a turn's result back while a background
agent or a Monitor runs, so a main whose reply has ended can stay mid-turn for as long as that work
does, or for good. A main mid-turn for `PAUSE_CEILING_MS` counts as idle: every notice held for it
is told then, one due later is queued behind the turn, and the close sweep no longer skips it: late,
never silent. The ceiling counts from the turn's start, one clock, so a notice due late in the turn
is not held a ceiling of its own past one told before it. A session state the CLI stops sending
leaves nothing held: the notice is queued as before and taken back only if main has not yet taken
it.

**The notice says what the worker said, and a turn you typed is not told.** A retro of 30 sessions
(2026-11-16) found a manager that read worker session logs under `~/.claude/projects` by hand 62
times to learn what a worker had done, and 12 notices for a pane the user was talking to directly.
Claude Code's Stop hook input carries `last_assistant_message` (in the 2.1.318 input above, and in
the agent SDK 0.3.316's `StopHookInput`), so the command sends it as `--last-message` beside the
counts, the app keeps its last 4000 characters per pane, a notice ends with the last 600 on one
line, and `pane report <id>` prints the pane's `pane list` line and the kept message. The end of a
message is where a worker says what it did, so it is the tail that is kept. (Since
workers-decision-21, the head is kept too, and the app keeps the whole message.)

Whose turn it is comes from UserPromptSubmit's `source` (the SDK's `UserPromptSubmitHookInput`):
`user` from Claude Code's composer, `sdk` from an Agent SDK session, `system` for a task
notification or a peer's message, and the wakeups. `user` and `sdk` are a prompt somebody typed, but
main's `pane send` types into the pane, or hands a screen its prompt, exactly as you do, so the
source alone cannot say whose. The prompt can: every prompt main hands a worker goes through
`workerPrompt` and ends with the line asking for a report, which the hook input's `prompt` carries,
so the command sends `--handed yes` when the line stands on a line of its own anywhere in it
(`asksForReport`), so queued prompts joined into one, yours after main's, still count as main's: a
main's prompt read as yours leaves main waiting on a finished worker, the other mistake costs one
extra notice. prompt-source.ts counts a typed prompt with that line as main's and one without as
yours, whatever order they are submitted in: two sends queued behind a turn, or yours typed while
main's waits, are each told apart. A first version kept a flag set by each send and cleared by the
next typed prompt, which read the second of two queued sends as yours. The first prompt a worker was
started or resumed on is main's with or without the line, since a ship's or the review loop's agent
is started on its own prompt with no send behind it. A stop whose last typed prompt was yours is
told to nobody; a `system` prompt, the worker waking on its own background work, leaves the turn
whose it was. A source the hook does not name, an older Claude Code, decides nothing, so its stops
are told as before.

Watch for: a worker resumed after a restart with nothing saved of its turns (workers-decision-27)
counts the first prompt you type into it as main's, and main hears that one stop. A turn you typed
whose work you then want main to pick up is never told: send it through main, or tell main yourself.

The words grew, and an app of the build before refuses `--last-message`. A rebuild leaves that app
running under the new command until the restart, and a refused Stop hook leaves the pane `running`
with main never told, so the command sends a refused notify again without the grown words
(workers-decision-4).

**A throwaway worktree is not on the worktree record.** That record is per card, and a throwaway
worktree has no card. The manager's worktree list finds it through git like any other folder, and
whenever its pane goes (released, closed by hand, closed with its project) it is removed unless
`unfinishedWork` in finished-work.ts finds uncommitted changes or commits no remote has. Kept
otherwise, and the reply or the log says why. No pull request is asked for: a research worker that
changed nothing, or one that merged somebody else's pull request, has no branch of its own to open
one for, and keeping those piled 32 worktrees, 25 GB, into new-crm until `/home` was full. Which
pane holds it lives in memory, so a file in git's own folder for the worktree marks it a
throwaway (`throwaway-marker.ts`), and the launch's worktree.sweep gives each one a restored pane
stands in back to that pane and lets go of the rest, in one log line.

**Release kills only main's worker, while it is still there.** core.ts keeps one record of the panes
holding main's worker now: a session run adds the pane, and the agent exiting, anything else started
in the pane, or the pane closing takes it out. The saved layout marks those panes `dispatched`, so
after a restart they come back as main's workers, resumed as the pane's agent with the worker's
flags, and no other conversation does: a Claude you opened by hand and no main ever sent work is
refused.

**Work handed over is reported, however it arrived.** The report line,
`SendMessage to main-<project> when done`, used to be added only by `pane run`. Work that reached a
pane any other way carried no line and no dispatcher: `pane send` into a pane, a ship, the review
loop. A worker on another project (2026-11-09) finished a pull request and told nobody, then said
nothing marked the task as coming from another session. Now pane.dispatch gives a ship's and the
review loop's agent its project's main as dispatcher, and pane.send makes an agent a main sends text
the main's worker and adds the line to the text (send.ts holds the rule: only to an agent that
reports its turn ends, since a shell would run the line). So the stop notices, their withdrawal and
the false-notice rules above cover these panes too. Text sent to a shell is typed as it is and hands
nothing over, and so is text sent to Claude Code started without the worker hooks (resumed from the
drawer): handed over, it was listed at work forever, its stop never told and the app never closing
it.

What this costs: a ship's agent on a Claude screen is main's, so /clear, /resume, /branch and
/rewind are refused in it as in any worker screen, and main may release it. A screen you opened by
hand and main then sent work keeps its owner (screen-owner.ts) and, after a restart, comes back as
yours, not main's worker: its saved row is not rewritten on a send.

**Main's own commands close finished workers, never a timer.** Mains were told to `pane release` a
worker once they had its report and often did not. A sweep every half minute then closed them, on
the card's Done, a merged branch, or a report read and ten quiet minutes: it closed a pane the user
still needed data from, and kept three review workers open with their cards Done, because a leftover
one-hour wakeup made them paused and paused stopped the verdict before the card was read. So the
close is driven by the commands with which main finishes the work, and no rule in any prompt or
CLAUDE.md asks main to remember it: `pr land` that merged, which asks the app `pane landed --branch`
for the pull request's head branch (`--keep` merges without), and a board move into Done or
Cancelled through the command or its MCP tool, which asks `pane landed --card`. Each matching pane
of the asking project (the worker whose own worktree is on that branch, or stands in the card's
worktree) goes through auto-release.ts and, released, through pane.release (actions-rule-1), which
keeps a worktree with no pull request as before. The app answers a line each, `released 2:3` or
`kept 2:3: <why>`: `pr land` prints a released one before its verdict and ends the verdict `kept 2:3
(<why>); pane finish 2:3 once it is done` for a kept one, since main reads only the last line.
Logged and shown as `Closed pane 2:3: fix-it merged`. Asked only from a pane,
and never starting the app: a command outside every pane finished no main's worker.

Kept: a pane no main handed work, the pane a page of any screen puts the keyboard back on (a zoomed
pane always is), a worker blocked on a question, one mid-turn, and one whose last typed prompt was
the user's (prompt-source.ts: that turn is theirs). A worker only paused on its own background work
is released, since what it waits on is moot once its work is in. Nor any pane on the manager page:
the saved layout has no manager page, so the pane you are typing in there cannot be told apart.

With no timer, a kept worker, or one whose work went in some other way (a merge by hand that the
follow moved to Done), is listed by `pane list` as `done, work in: pane finish 2:3`, so reading the
list tells main what is left. Its 30-minute pause notice is not told, nor one of a worker main read
a report from since it last handed it work.

A worker brought back by a restart reads as what it was doing (workers-decision-27), an agent of the
runner as its records say.

Watch for: worker numbers stay put while others close, and a new one takes the lowest number free,
so it can appear in the middle of the list. Workers come back after a restart only when they were
running Claude Code; a plain shell worker does not.

## workers-decision-2: A pane in another project

`pane claim --project <name|aka>` takes only an exact name or aka from `~/.dashboard/projects.yaml`,
in any case. A fuzzy match is a guess, and a guess here starts a worker in the wrong checkout; the
refusal lists what the word comes close to so the asker can say it again. A closed project is opened
through project.open, the action the picker's open uses, so it starts, watches its board and goes in
the recent list the same way. The pane belongs to the page it is on: its worker is named for that
project, works in it and takes that project's cards and worktrees. Only its report goes elsewhere,
to the main that claimed it. The claimer and the pane's own project may both run and release it;
nobody else. Which slot claimed a pane is kept in memory only, so after a restart the pane is its
own project's, except that the main that dispatched a worker still running in it may report on, send
to, finish or release it (workers-decision-3).

## workers-decision-3: Who dispatched a worker, and the screen's links and popup

`session-requests.ts` keeps one record per worker a `pane run` started: the slot whose main ran it
and the first words of its prompt, until it is released, its number is claimed again, or its pane
closes or something else starts in it (core.ts calls `forget` where it drops its own mark). An agent
that only exits keeps its record and is listed idle. It sits beside the hook states `pane list`
already reads, so the done report, the foot's count and the workers popup all read the one record
rather than a store of their own. It is not `dispatchers`, which says who may run a pane, not who
did: a project's own main may run a pane the manager claimed on its page, and then its own main
hears the report. Kept in memory, as `dispatchers` is, so after a restart a resumed worker has no
record. Its report still goes to the main that dispatched it: core.ts saves each worker's dispatcher
path with the pane in the saved layout, `dispatcherOf` hands it over, and that page's main hears the
report and may report on, send to, finish or release the worker, as the claimer could before. The
workers popup lists every open pane holding main's worker, not only the ones a run started: after
those, a resumed worker, a card shipped from the board and a Claude handed work with `pane send` are
listed under the main they report to, with no prompt words. Each reports to that main
(workers-decision-1), so it is that main's to see. Only when that page is not open does the report,
and the listing, go to the pane's own page's main. Before 2026-11-16 the popup listed a resumed
worker under nobody, and a worker the manager dispatched into another project came back reporting to
that project's main, which never ran it, and the manager heard nothing (issue #187).

**A pane reference is an address, not a bare id.** `pane run` and the done report print
`dashboard://pane/<slot>:<index>`; the screen links only that, so `2:1` in a reply about a time or a
ratio is never a link. It names the number, not the worker: numbers are reused, so an old link lands
on whatever holds the number now, and a link to a number nothing holds says the pane is not open.
`pane claim` still prints the bare id: main pipes it into `run`, and a second token there would be
one more thing to strip. A link is drawn from text nodes only, so an address in an attribute stays
text.

**The popup is anchored to the count.** It opens just above the count it was opened from, through
`anchored-popup.ts`, the context meter's popup: the arrows, Enter and Escape and the `watch` that
reads main again while it is open are that popup's, so there is no second list dialog to keep in
step. It has no search box: a session has a handful of workers, and they are ordered by state. With
no worker open the count is not drawn, so Alt+W says none is open instead. A pane link is reached
from the keyboard by the link key, as every other link in an entry is.

The count refreshes on a hook mark, on the open-pane list changing, and on a pane's shell ending:
a terminal worker's agent exiting ends its pane's shell, and main sends that after it has stopped
counting the agent, so the worker shows as idle at once.

## workers-decision-4: The command and the app must be the same build, but for reads and release

**The app answers only a command with its own build stamp, `<version>+<commit>`.** A rebuild
replaces the command files while the old app keeps running, so a command run from the build is
newer than the app it asks until the restart. Panes run a copy a rebuild does not touch
(command-decision-12); the refusal still catches the `dashboard` launcher in a terminal and shells
from before that change.
Matching the stamp exactly, not a protocol number, means nobody has to remember to bump one
when a request changes shape: any rebuild from another commit is refused
with a line naming both builds and saying to restart. A command older than the stamp sends none and
is refused the same, whether it ends its request with a newline or, from before #196, by closing its
side. A hook's verb (`HOOK_VERBS`: `notify`, and StopFailure's `failed`) is the one exception, let
through from any build: a refusal there lands in a hook log nobody reads, and the worker would stay
`running` with its main never told, or a failed turn never sent on; an app from before `failed`
refuses it as another build, since its exception names only notify. notify's words only grow
after the state, an unknown state is still refused by the parser, and a notify an older app
refuses for words it does not know is sent again in the words it does
(`olderHookArguments`), only for that refusal (`refusedForItsWords`). Since the last message, the
parser reads past a flag it does not know, so the retry is for apps from before it, as long as every
flag a hook grows takes a value: the parser reads the words in pairs and refuses an odd number of
them.

**`pane list`, `pane report`, `pane status` and `pane release` are answered from any stamped
build of the same major version** (2026-11-24). After an install main still runs them before anyone
restarts, and the refusal cost main every pane until the restart. Their words are a verb and a pane
id or a flag or two, or for `status` nothing past the verb, so an older parser has nothing to
misread; an older parser refuses a flag it does not know in words the person can read, a read
changes nothing, and a release is the one thing main needs to tidy up before restarting. The two
words `project list` asks what is open in are let through the same way (2026-12-25): refused, the
list showed nothing open until the restart. Every other verb is still refused across builds: `run`,
`send` and `claim` are where the shape of a request has changed.

**The app accepts a request before answering it, and only the acceptance is timed.** An app from
before the stamp cannot refuse anything; it hung waiting for a half close the command no longer
sends. So the app writes a newline the moment it has read a request it will answer, and the command
gives up after 5 seconds of silence with a line saying the app is likely older and needs a restart.
Timing the whole answer would cut off `pane run --card`, which waits for a worktree to be made.

Watch for: an app too busy to read its socket for 5 seconds is reported as older than it is. The
request is already written when the command gives up, so that app, or an older one that answers
without accepting, may still claim or dispatch; the line says to check `pane list` after restarting
before asking again, or a card can end up with a second worktree and worker.

## workers-decision-5: A worker is a Claude screen unless `pane run --terminal`

**A worker runs as a Claude screen, the Agent SDK pane main already is, unless main asks for the
terminal with `--terminal`.** Agreed with the user on 2026-11-05 in stages: opt-in behind `--screen`
first, the default only once it had held up on real cards. It became the default on 2026-11-07 (card
0e903031), once the blockers below that could end a turn were settled. `--screen` is still accepted
and changes nothing, so a prompt written for the opt-in keeps working.

Windows keeps the terminal by default: it has no screen host (workers-decision-6), so a screen's
turn there ends with the app, which is the blocker the default waited on. `--screen` still asks for
one. The condition is `hasScreenHost` in `screen-host-protocol.ts`, which `screenHostSocket` reads
and `defaultPaneKind` in `pane-kind.ts` turns into the default that pane.dispatch starts and main's
prompt describes; the parse in `session-cli.ts` only reads which flag was given
(workers-decision-8). Telling main in the usage text instead was weighed and rejected: a main asked
to dispatch does not reread its usage, and a worker that dies on a quit is not something a sentence
prevents.

How it is built, so the chat code does not fork:

- The screen runs in `chat-sessions.ts` under a key of its own, `screenKey(<pane id>)`, in the same
  numbers the pages' slots use. Every chat channel and event already names a slot, so the renderer's
  Claude screen (`createChatView`) is reused as it is; only the pane wiring knows it is a worker.
- Its folder, conversation id (chosen by the app and in the session index, as for a terminal
  worker), name, auto mode and hooks come from `screen-workers.ts` through `ChatHost.worker`. No
  dispatch prompt is appended. /clear, /resume, /branch and /rewind are refused on it: it keeps the
  conversation it was started on, which is what a restart resumes.
- Done detection is the session's own Stop hook, as an SDK callback in the app, not a
  `session notify` command: its input carries `background_tasks` and `session_crons` natively, which
  feed the same `stop-notices.ts` rules (workers-decision-1). UserPromptSubmit and PostToolUse
  report running. A permission question is the screen's own ask, which marks the pane blocked. Stop
  does not run for an interrupted turn or a session that dies, so the SDK's `result` and the
  session's end also end the turn for the review sweep, without a report to main. A worker back from
  a restart starts with its turn over, unless the screen host kept it mid-turn (workers-decision-6).
- Pane readings carry `screen`, so `paneIsBusy` and every picker and refusal built on it count the
  pane as an agent's; its hidden shell sits at a prompt and its command runs nothing.
- The pane keeps its plain shell, hidden under the screen, so everything that counts panes, releases
  them and brings shells back after a restart is unchanged. The app's records
  hold each screen worker by project and pane number, so a restart opens it again on its
  conversation.

What the trial run showed (one real Backlog card, b96468cf, run with `--worktree --screen` in a
throwaway clone on a second instance; it opened draft PR #216, left unmerged):

- Worked: the prompt and folder, Bash, the board command, `/simplify` and `/pr-loop` with their
  subagents, a background `pnpm test`, plugins' MCP servers, SendMessage to its main, the done
  report, `pane send` as a prompt, an AskUserQuestion answered from the box with the pane marked
  blocked until then, the foot's model, mode, context, seven-day limit and `warm 59m`, and a
  restart: the worker came back as a screen on its conversation and answered from it.
- Different: the screen skipped the folder-trust question a terminal worker asked in a new folder.
- Memory after one short turn each: the terminal worker's Claude 205 MB PSS plus 112 MB of MCP
  servers, the screen's 182 MB plus 86 MB; the screen's share of the renderer was not measured.

What blocked making it the default, each a Backlog card. The two that could end a turn or refuse
work are settled (struck through here, and the `gh pr create` refusal below); the rest stay open and
are watched on real cards rather than held against the default:

- ~~A worker screen's Claude is the app's child, so a restart ends the turn it was in.~~ It runs in
  the screen host now, off Windows (workers-decision-6).
- The working line once kept counting after the turn ended; not reproduced.
- ~~The real card's screen once showed no reply after a `pane send` its transcript had.~~ The reply
  was drawn, below the end: it arrived while the screen was out of sight, where a scroll does
  nothing, and nothing scrolled the long log on its return. A pinned log now goes to its end when
  shown (card 8309bbf6).
- The task strip was never caught with a row in it, so it is unchecked on a worker screen.
- A worker screen is not read by the working-panes sweep, so the review sweep counts it working
  until its Stop hook says done rather than by its spinner.
- A screen started fresh in the project folder (no `--worktree` or `--card`) shares its folder with
  main; its /resume list shows main's conversations.

Not a blocker after all (checked 2026-11-06, card 01509ff6): the trial's refusal of `gh pr create`.
A worker screen is asked as a terminal worker is:

- Every settings file loads (`settingSources` in `chat-sessions.ts`), so the user's allow rules
  apply first. With `Bash(gh pr *)` allowed, the trial's exact command ran with no question under
  `--permission-mode dontAsk` in the CLI and the SDK's pinned binary, and through `query()` with the
  screen's options.
- A call auto mode cannot decide comes to `canUseTool`, the question in the box (chat-decision-1).
- A call auto mode blocks is refused in the terminal too; neither asks until repeated denials.

Why the trial's session reached the classifier is not known: its debug log and demo instance are
gone. If a worker screen is refused again, run the command through the CLI with
`--permission-mode dontAsk` in the same folder; a refusal there means the rules did not match, not
that the screen differs.

## workers-decision-6: A worker screen's session runs in the screen host, outside the app

**A worker screen's Agent SDK session runs in the screen host, a detached `node` process beside the
pane host, so a quit or restart leaves its turn going the way a terminal worker's goes on in the
pane host.** Card 461bb646, the first of workers-decision-5's blockers. A page's main stays in the
app: it is resumed on its conversation at every launch, and nothing waits on it mid-turn the way
main waits on a worker.

Why a process of its own rather than the pane host: the SDK and every session's traffic would then
live in the process holding every terminal of every project, and a session that crashes it or grows
in it takes them all down. The two share their socket code instead: `reachHost`, `attempt` and
`acceptApps` from `src/main/panes/host-socket.ts`, the framing (`line`, `lineReader`) and
`prepareHostSocket` from `pane-host-protocol.ts`, and `launchPaneHost` from `pane-host-client.ts`,
which starts either host.

How it is built:

- `chat-sessions.ts` still drives every session. For a worker it asks the screen host first and gets
  back a Query whose methods all go over the socket (`hostedQuery` in `screen-host-client.ts`); with
  no host it runs the SDK in the app as before. Nothing else in the chat code knows the difference.
- The host keys a session by its conversation id, which stays the same across a restart where its
  pane id does not. The app's `start` for a key the host already runs takes that session up instead
  of starting another.
- The callbacks stay in the app. A question (`canUseTool`, `onElicitation`) is sent to the app and
  waits for its answer, through a restart if it has to; the app that takes the session up is sent
  the questions still waiting. A hook is answered by the host at once and told to the app, held
  while no app has the session: a Stop hook that ran while the app was away reports done to main
  when the project opens again. A held hook keeps only its name, Stop's input excepted. Every hook
  the app has today returns nothing, so none needs its answer heard.
- Messages are not held, but for a result: a screen opening reads its conversation back from the
  transcript, as it does after any restart, and a result is what says a turn ended without a Stop
  hook (an API error, a usage limit). The host counts a turn running from UserPromptSubmit to the
  result, so a worker taken back mid-turn is counted working for the review sweep, and one whose
  turn ended is not.
- A stop ends the session in the app at once, and the host tells the app nothing more of it, so
  nothing of the one still closing can land on a new session under the same key. A start for a key
  the app just stopped begins a new session.
- An option that is a callback, other than those, is refused rather than dropped by the line.
- The app tries to reach or launch the host once per run, shared by every worker starting together,
  and again once a host it had went or one answered and turned it away.
- The host answers one app at a time, as the pane host does. It exits once no app is connected and
  no session runs.
- One live session per worker, whatever happened to the host (card c5b8a687). On 2026-11-09 earlyoom
  SIGKILLed the host; its sessions share its process group, heard nothing, and ran on with parent
  pid 1, while the next start of each worker launched a new host that resumed the same conversation:
  two sessions in one pane, both working. So the host writes its pid beside its socket
  (`screens-1.sock.pid`), and a host starting kills the group of the one recorded there if that pid
  is dead (`dead-host.ts`). Only then: Linux hands no pid out again while a group still carries it,
  so a dead pid's group is the old host's leftovers and nothing else. The file names the boot too,
  and is removed once acted on, so a number from before a reboot, or one already used, is never
  signalled; what is left is the leftovers ending by themselves and the pid coming round to a
  process whose own group outlives it, all before the next worker starts. A host starting also
  leaves the socket alone while another answers on it, rather than taking it and running a second
  copy of each worker its app asks for (`claimHostSocket` in `host-socket.ts`, which the pane host's
  start uses too, so two pane hosts started together leave no shells where no app can reach them).
- Not done: the orphans are ended at the next start of a worker or a host, not the moment the host
  dies, so a killed host's sessions can finish their turns unseen until then. Tying each CLI's life
  to the host's (a parent-death signal, or stopping its scope) is the follow-up.
- With no host, a worker runs in the app only once nothing answers on the socket, and after the same
  kill. A host that answers but would not take this app (a second Dashboard on the same user data,
  or a host too slow to say what it kept) may be running that very worker: the start is refused, the
  screen says so, main is told the worker stopped (so it can dispatch again), and the next prompt
  tries again.
- It is run by the `node` a login shell finds, as the pane host is, so the Agent SDK is bundled into
  `screen-host-entry.mjs` (node cannot read it inside the asar) as an ES module, since the SDK reads
  `import.meta.url` as it loads. The CLI binary is the app's unpacked one, named in the options.

Checked by hand with the bundled host and the real CLI (Haiku), a stand-in app on the socket: a turn
running `sleep 15` went on after the app quit 1.5s in and wrote its file 14s later; a second app saw
it `busy` while running and heard its reply, result and Stop hook live, or, arriving after it ended,
saw it idle and heard the held Stop hook. Stopping every session let the host exit.

Watch for:

- Windows has none: a named pipe needs the proof the pane host does (`paneHostAddress`), not built
  yet. Worker screens there still die with the app.
- A tool a session ran in a process group of its own (a detached dev server) is not in the host's
  group, and outlives the kill; its systemd scope, when it has one, ends it with the pane.
- A protocol bump, or an app update that changes the socket's name, leaves the old host's sessions
  running unseen; a worker brought back then resumes its conversation in a second process. Bump only
  for a change an older host would misread.
- A session that dies while no app is connected and is the last one running takes the host and what
  it held with it; that worker comes back with its turn over and main is not told, as before.
- A session in the host runs the build that started it until it ends, as a terminal worker's Claude
  does.

## workers-decision-7: A Claude screen opened by hand is yours, not main's worker

**New Claude opens a worker pane as a Claude screen of yours: in the project's folder, empty, and
started only by your first prompt.** Card 20be4145. The title row's new-pane button became two
halves, New Terminal (the old button and `terminal-add`) and New Claude (`terminal-add-claude`,
Ctrl+Shift+A).

How it is built, on the worker screen's own path so nothing forks:

- `pane:add` takes a `claude` flag; `worker-channels.ts` opens the worker as before, then hands it
  to pane.dispatch with no prompt (workers-decision-8), which starts it through
  `screen-workers.ts`'s `start`; that saves it in the app's records with a new id from the
  session index (so the drawer lists it) and no first prompt. Its session starts on the first prompt
  and runs in the screen host as a worker screen's does (workers-decision-6), so it outlives a
  restart off Windows, and comes back on its conversation when the project opens.
- Which screen is whose is `screen-owner.ts`: saved with a dispatcher's folder it is main's worker,
  saved with `null` it is yours. A file from before this names a dispatcher on every screen.
- Yours reports to nobody: it is never put in core.ts's `mainsWorkers`, so `session-requests.ts`
  never tells a main of its stop, and `pane release` will not kill it. Its hooks still mark the
  pane, so a question still turns its edge yellow and a turn end green.
- The refusals of /clear, /resume, /branch and /rewind are main's worker's only:
  the slot conversation's `keeps` in `chat/slot-conversation.ts`, asked by the four session
  actions. On yours, all four carry the screen on in another conversation through
  `ScreenSession.carryOnIn`, which saves it, so a restart resumes the one it was last on. Nothing of
  main's is touched: main's remembered conversation and its pending rewind cut are kept per project,
  which the screen shares with main.
- So a /rewind of the conversation on yours forks a copy cut at the prompt at once, rather than
  holding the cut until the next prompt as main does; the original stays in /resume's list either
  way. A /resume of the conversation main is on is refused as running in main: two Claudes on one
  conversation each write their own turns into it.

Watch for: a `conversation_reset` the CLI sends by itself moves the session to a new conversation
that the saved screen does not follow, so a restart after one resumes the conversation from before
it. Every /clear the screen sends goes through `chat:reset` and is followed.

Watch for: the session index row is written when the screen opens, as a dispatched worker's is when
it runs, so a New Claude closed before its first prompt leaves a drawer row with no conversation
behind it.

## workers-decision-8: Every agent a pane starts goes through pane.dispatch

**One action, pane.dispatch (`src/main/actions/pane/dispatch.ts`), starts every agent in a pane and
decides once whether it is a Claude screen or Claude Code in the terminal.** Card ece7e995. #227
made a screen the default for `pane run` alone: a ship, the review loop, a resume after a restart
and New Claude each started their pane their own way, so a card shipped on v2.43 on Linux still
opened a terminal worker.

`paneKind` is the whole choice: no prompt and nothing to resume is New Claude, a screen; otherwise
the caller's `as` wins (`pane run --screen` or `--terminal`; for a resume, what the conversation
last ran as), and with none it is `defaultPaneKind`: a screen wherever `hasScreenHost` (not on
Windows). Since 2026-11-09 a resume is no longer always a terminal: insta-experiences' crashed
worker screen, resumed, came back as `claude --resume` in a terminal. The session index records each
conversation's kind (`kind` on its row: what pane.dispatch started it as, what a resume carried it
on as, a screen's /resume picking it); the drawer passes it, a restart's resumes pass `terminal` (a
screen comes back through `screen-workers.ts`'s `comeBack`, never here), and a row from before the
kind was recorded, or a main's conversation, opens as pane run's default. A screen resume starts the
screen on the conversation (`ScreenStart.resume`) rather than a new one. Main's prompt tells main
the same default from the same function. What either half is started with follows from the caller's
input: main's worker gets its hooks and report-back prompt, and since 2026-11-09 so does a card's
agent, which reports to its project's main (workers-decision-1).

The action also claims the pane for the main a worker reports to, so no caller sets `mainsWorkers`
after it, and decides when a screen's hidden shell is started over (`screenNeedsShell`: wherever it
is not already running in the screen's folder, so the status bar, a removal's kill and the sweep's
wait, which all read the pane's folder off its shell, see a screen's pane where its agent works).
Removing a worktree closes the screens working in it (`closeIn`), as it kills a terminal agent's
shell. The action runs synchronously (`startPane`), so a throw reaches the caller's own catch. The
ports are in `pane-actions.ts`, main's wiring: `startAgent` in main.ts became its terminal half, and
`screen-workers.ts`'s `openByHand` folded into `start`. Nothing else calls either. A new place that
needs an agent in a pane is a caller of pane.dispatch, with its case in `dispatch.test.ts`, not a
sixth path.

What it changes, on purpose:

- A card's agent and its review loop are Claude screens off Windows. Saved with their project as
  dispatcher since 2026-11-09, they come back after a restart as main's worker screens, the card's
  record naming the pane again as a terminal agent's does.
- A screen's pane stays busy until it is closed, as a terminal agent's does while Claude Code runs,
  so a ship takes a new pane rather than one whose screen has finished its turn. Closing it frees
  it.

## workers-decision-9: The app's own commands are allowed in the settings it starts a session with

**Every session the app starts (main's screen, a worker's screen or terminal) is started with
`permissions.allow` rules for `node "$DASHBOARD_COMMAND" pane *`, `session *`,
`node "$DASHBOARD_BOARD" *`, and two readings: the bare `node "$DASHBOARD_COMMAND" budget`
(`budget --cap` is asked; command-decision-6) and `node "$DASHBOARD_COMMAND" --version`, which
main's prompt names for the installed build** (`appSessionSettings` in
`src/main/workers/dispatch.ts`, beside the board guard, passed in the screen's `settings` and a
terminal worker's `--settings`). Before, the rules lived only in the user's own
`~/.claude/settings.json`, so on a fresh machine main's first `pane claim` waited on a question, or
the classifier, until the rule was copied in by hand.

`permissions.allow`, not `autoMode.allow`. Claude Code does read `autoMode` from a `--settings`
source (user, flag and policy settings; project and local are ignored as repo-controlled), and
concatenates each source's `allow`. But a source's `allow` without `"$defaults"` stands in for the
classifier's default list, so a flag rule on a machine whose user settings name no `autoMode` would
drop the defaults. An allow rule is decided before the classifier is asked, so it is enough.

## workers-decision-10: A throwaway's base fetch tries a refused key again

**When `pane run --worktree` cannot fetch its base, it fetches once more a second later for any
failure but a branch the remote does not have** (`fetchWorthRetrying` in
`src/main/actions/worktree/make.ts`), a refused key included. The board sync takes the opposite
line and does not retry a refused key (the 2026-11-17 entry in `docs/board/decisions.md`). Both
hold: an SSH agent that drops its key for a moment was most of the failures behind this retry, and
a board write's refusal reaches a person who runs it again, where a throwaway's falls back silently
to a stale base nobody asked for. A branch the remote does not have fails the same way every time,
so it is not tried again.

## workers-decision-11: The app holds main's workers to a cap, through one queue

**Every start of new work, `pane start`, a ship and a review, goes through pane.start, which starts
it when fewer than `workers.cap` (4) of main's workers hold a slot in its project and fewer than
`workers.totalCap` (8) in all, and queues it otherwise**
(`src/main/workers/pane-pool.ts`, `src/main/actions/pane/queue.ts`). Before it, the 4 lived only in
what the user told main, and main was the only thing counting: on 2026-11-09 eight workers ran
tests at once, earlyoom killed the screen host, and panes came back with two sessions each. The
review sweep's own starts could push past a main that counted perfectly.

- **A slot is held by a worker running, blocked on a question, or paused on its own background
  work** (`holdsSlot`). Blocked carries on the moment it is answered. Done frees it, so does a pause
  whose work is in, and a Claude opened by hand or main itself never holds one. The cost: a
  question asked at night holds its slot until morning.
- **A turn's end frees its slot only 5 seconds later** (`STOP_SETTLE_MS`, 2026-11-29). A
  background task that finishes just before a Stop is not in that Stop's count, and its
  notification starts the next turn milliseconds later: kamandsystem's 1:1 stopped at
  16:05:56.117 and was at work at .189, and the drain its Stop ran had already started a fifth
  pane under a cap of 4. A drain runs again once the end settles. The cost: a queued start waits
  5 seconds longer after every worker's turn.
- **A pause whose only background work is waiting on CI gives its slot back** (2026-11-27). The Stop
  hook reports only counts, so the hook alone cannot tell a CI wait from a test run; the wait is its
  own command, so `pr wait` and `pr land` say so: pane.ci-wait before they wait on the checks,
  pane.ci-resume once they are done (`../actions/pane/ci-wait.ts`). A paused worker with no more
  background tasks than CI waits frees its slot. Before it, a review loop waiting 15 minutes on CI
  kept a queued card waiting 15 minutes. pane.ci-resume answers when the slot is back: at once while
  the worker holds one anyway, else when both caps have room, ahead of every queued entry, so a
  worker CI wakes never takes the count over a cap. Kept: a test run or build beside the wait (more
  background tasks than waits), and `pr wait` in the foreground, a turn still running, which agents
  are told not to do. A scheduled wake-up is no running work, so it does not keep the slot; one that
  fires before CI is done runs over the cap until its turn ends. Main is no pool member: run by
  main, or outside a pane, the command asks nothing, and the actions answer a pane that is no main's
  worker at once. A wait lost to an app restart is forgotten, and the pane holds its slot. A wait
  is the process id of the `pr wait` or `pr land` that asked, and frees the slot only while that
  process runs (`liveWaits`, read at every count the drain makes): a `pr wait` killed before its
  resume, by any signal, SIGKILL included, is over at once, so a test run started in the same turn
  holds the slot. Before it, the count was lowered only by the next Stop's background count, and a
  wait killed beside a new test run left the slot free for that whole run. A SIGTERM handler alone
  was not taken: SIGKILL runs no handler. Each Stop still lowers the count to the background it
  reports, for a dead wait's process id taken up by another process.
- **A cap per project, and a total across them** (2026-11-27): 4 a project, so one busy project
  never queues another's card behind its own, and 8 in all, since memory, the one-heavy-run lock
  (workflow-decision-14) and the 7-day usage are machine- or account-wide: the 8-worker night above
  is why the total stays. A worker counts against the project of the page it is on; one working in
  another repository is on that project's own page. An entry whose project is at its cap waits as
  one for a closed project does, letting later entries for other projects go ahead; the total
  holds every entry.
- **Reviews first, then first in, first out** (`inStartOrder`, 2026-11-29), with `--first` for the
  head of its kind and `pane unqueue` to withdraw; reordering is unqueue and queue again. A review
  carries an open pull request to its merge, and a merge is what an `--after` chain waits on; behind
  25 queued ships, finished workers sat an hour with their pull requests unreviewed while new cards
  started, and 8 pull requests stood open at once. `placed` keeps the queue in this order and the
  file is read in it, so the order it starts in is the order every place prints. The cost: a run or
  ship queued before a steady stream of reviews waits until they stop coming. `--after <card>`
  holds an entry until that card is Done or Cancelled, letting later ones go ahead, for a card main
  knows would conflict with an open pull request: the app cannot see file overlap before the work
  exists.
- **A withdrawn card goes back to the column its move took it from**, through card.move
  (`withdrawnColumn`): main unqueues a card it moved from Todo into Ship, and the card is in Todo
  again rather than sitting in Ship with nothing coming. Only a card still where the move put it
  goes back, and never into Review, whose entry would start the review being withdrawn. A move made
  on the board screen is saved before the app hears of it, so the screen names the column it came
  from (`from` on card:move), and a drag or key move goes back the same as the command's.
- **An entry starts only while its card is still where it was queued from**: a card Done,
  Cancelled, deleted, or moved out of the column whose move queued it is dropped (`readiness`), so
  a card dragged back out of Ship is not shipped from Todo later. The board is read off the disk at
  each look, since a `board move` is written plainly and the move log hears of it only later. A
  column renamed in that board is heard then too (board-decision-34). An entry also waits while
  the page of the main that queued it is closed: that main is the one told.
- **A queued ship or review is its asker's**: the `board` door hands on the folder the command ran
  in, so the manager's `board ship --project` is told to and withdrawn by the manager.
- **No start goes around it**, the review sweep's retry of a review a person started included: it
  goes through card.review, as every other review start does. Every start holds a slot while it
  runs, and the one cap check (`capReached` over `taken`) counts them: a queued start through
  `begin`, `pane run` into a pane main holds through the pool's `hold` (it checked the cap once and
  then made its worktree counted nowhere, minutes in which the drain gave its slot away), and a
  review asked for again inside its own start through `begin` too, its review counted twice while
  it runs rather than a second, separate start's swap counted nowhere. `pane-starts.test.ts` pins
  every call that puts an agent in a pane; a new one fails there.
  `hold` reads the queue's own gates, in the drain's order (`startHeld`, 2026-11-29): a restart
  not done, the caps, the budget. Before it, it read only the cap: a `pane run` before a restart's
  panes were back started a fifth worker under a cap of 4, `taken` not counting them yet, and one
  with the weekly limit reached started while `pane start` answered `held: 7-day usage`.
- **The pane and worktree are picked when the entry starts, never when it is queued.** Six queued
  runs holding claimed panes would be six empty shells, and a ship takes any free shell pane.
- **Restore, `pane send` and New Claude never queue**: they carry on work already begun or a
  person's own screen. Lowering the cap stops nothing running; starts wait until fewer run.
- **The budget holds the queue only with a limit set** (`budgetHold`): a fresh install's settings
  make `budget` exit 2, and a gate on that alone would never start its first queued worker.
- **The queue is saved in the app's records on every change**: a main told `queued` never dispatches
  the work again, so a lost queue is planned work gone without a word.
- **Under the cap a start answers what its start answers**, `pane run`'s line for a run and the
  ship's for a ship, as the board screen's status bar needs; queued, it answers at once.
- **Each entry says its own reason; `held:` is only what holds them all** (2026-11-28,
  `queueWaits`). One reading of the queue serves `pane queue` (and its MCP tool), the `queued q7,
  2nd: …` answer of a start or ship, and the workers popup. Before it, `pane queue` printed one
  held line, the first entry's reason: kamandsystem's said `held: q12039 waits on card b7455bd1`,
  its main read the whole queue as stuck behind that card and withdrew six reviews the project's
  cap was really holding, and two pull requests got two review loops each.

## workers-decision-12: A worker is denied a permission prompt rather than waiting on one

**Every worker the app starts, on a screen or in a terminal, carries
`permissions.denyInsteadOfPrompting: true` in its settings; main does not** (`appSessionSettings`
in `src/main/workers/dispatch.ts`, whose `kind` says which, passed in the screen's `settings` and a
terminal worker's `--settings`). Claude Code 2.1.319 added the setting: a call that would prompt is
denied at once, the model is told, and the turn carries on. Before, a worker that hit a prompt sat
blocked, holding a pool slot (workers-decision-11), until someone noticed the banner.

- **Workers only.** Main is where you are, and a session you start yourself gets none of the app's
  settings. A follow-up you type into a worker is denied the same way: the setting is the session's,
  not the turn's.
- **Allow rules, auto mode and PermissionRequest hooks still decide first**; the setting only turns
  what would have been a prompt into a refusal, so workers-decision-9's allow rules are untouched.
- **A worker's questions are denied too, on purpose**: a worker stopped on a question holds a pool
  slot until someone looks at its pane, so it reports its open questions to main instead.
- **A screen worker's `canUseTool` is not asked either**, per the setting's own description in
  Claude Code: read from user settings, `--settings` and managed settings, never project or local
  ones, which is why it goes in the app's flag settings.
- **The blocked mark stays**: the `permission_prompt` Notification hook and the screen's ask still
  mark a pane blocked under a Claude Code older than 2.1.319, which does not know the key.
- **A screen runs the CLI the Agent SDK bundles**, not the installed one, so the SDK pin moved from
  0.3.316 (Claude Code 2.1.316, which keeps the key and never reads it) to 0.3.332.
  `package-pins.test.ts` fails if a later pin bundles a Claude Code older than 2.1.319.
- **A worker carries `idleCompaction: false` too** (2026-11-27). Claude Code compacts a
  conversation over 200K tokens left idle about an hour, so a worker paused on CI or a review loop
  came back with a summary of its own task in place of the detail. Claude Code's own idle
  compaction never reaches a main, which runs as the SDK's; the app compacts an idle main itself
  (chat-decision-18).

## workers-decision-13: A worker silent past a setting is shown stalled, never stopped

**Main's worker at work whose hooks have said nothing for `workers.stallMinutes` (20) is shown
`stalled` in `pane list`, `pane status`, the workers popup and the status line count, and its
main is told once** (`src/main/workers/stall.ts`). Before it, a worker hung on a test that never
ends sat in Doing holding a pool slot (workers-decision-11) with nothing to say so.

- **A sign of life is any hook**: a prompt going in, a tool starting or finishing, a stop or a
  question. Pane output is not one: Claude Code's spinner redraws its timer every second whatever
  the worker is stuck on, and a worker screen has no pane output at all. The cost: a worker
  thinking 20 minutes without running a tool is called stalled, which one look at its pane settles.
- **A worker inside a tool call waits out the pause ceiling (30 minutes)**, and its notice names
  the call: `Bash has been running 31 minutes: pnpm check`. A long check, or a review loop waiting
  on its own work, looks the same as a test that never ends, and a main released a working pane on
  a bare `no sign of life` (2026-11-28), whose replacement did the work again. Every call
  PreToolUse starts is kept until its own PostToolUse or PostToolUseFailure, or any hook but a
  tool's, and the notice names the oldest still running: of two calls run side by side, the one
  ending first leaves the other its name and its ceiling. A call refused before it ran is kept until
  the next hook that is not a tool's. A terminal worker's PreToolUse runs only for
  the calls that can run that long (Bash, agents, MCP tools and a few more): each one is a node
  start the call waits on.
- **A sweep more than two minutes after the one before it is the machine, not the workers**: the
  minute's interval does not fire while the machine sleeps or the main process is blocked. That
  sweep moves every worker's last hook and every running call's start on by the gap, so a silence
  counts awake minutes only: a worker hung before the sleep is told once it has been silent for the
  setting's minutes awake, and one mid-step is not told. A machine asleep or frozen woke to one
  warning per pane, four delivered at once. Telling each main once that the machine was away, and
  each stall a sweep later, still told a worker a minute into its test that it had been running 43
  minutes. Counting silent workers instead called two workers hung on their tests a sleeping
  machine. The shift is made by whatever looks at the clocks first after waking, a sweep, a read
  or a hook: made by the sweep alone, `pane list` and the workers popup in the minute before it
  showed a worker a minute into `pnpm test` as silent 44 minutes.
- **Only a worker at work**. Blocked waits on you, done is finished, and paused has its own 30
  minute notice (workers-decision-1): their silence is waiting, not a hang.
- **The workers popup is redrawn each minute while one is stalled**, and once on the minute after
  the last stall ends: a stall begins with no hook to mark the pane, and a raised
  `workers.stallMinutes` ends one with none either.
- **Shown and told, never acted on**, except a silence with no tool call running, past 15 minutes,
  which the watchdog interrupts and resumes (workers-decision-16). It keeps its pane and its slot
  and is never released: a long build looks the same as a hang from the hooks, and killing one
  loses work. The user or main decides.
- **A worker no hook has spoken for since the launch is never stalled.** Starting its clock at the
  first look only told main of every resumed worker at once twenty minutes later, when each still
  read as at work after a restart (workers-decision-27).
  A worker screen whose turn carried on through the restart starts its clock at its next tool. The
  cost: one hung across a restart is never called stalled.
- **A notice still waiting for main is taken back** when the worker's next hook comes in, or it is
  let go of, as its stop notice is: main never reads that a worker that is working again may be
  stuck.

## workers-decision-14: A turn that ends on an API error is resumed by the app, from its StopFailure hook

**A worker's or a main's turn that ends on an API error a wait can outlive is sent `continue`
after 1, 2, 5 and 10 minutes, and its main is told when the fifth failure comes**
(`src/main/workers/turn-failures.ts`). Before it, on 2026-11-28 three sessions ended on a dropped
connection within 17 minutes and sat idle until the user typed `continue`, about 50
session-minutes, one pull request sitting with green CI.

- **The signal is Claude Code's StopFailure hook**, which runs in place of Stop when a turn ends on
  an API error and names its type. It is one command hook in `appSessionSettings`, the settings
  every session the app starts carries, so a terminal worker, a worker screen (hosted or not) and
  main's screen are all heard through one door, `session failed "$DASHBOARD_PANE" --project
  "$DASHBOARD_PANE_PROJECT"`: the project maps an id a shell kept through a restart to the pane
  as this run numbers it, as the browser door does (`livePane`). Reading
  main's stream for the error was the other choice: it covers main only, and a terminal worker has
  no stream.
- **Every command that names its asker's own pane is read the same way**, once, in the session
  dispatcher (`src/main/workers/own-pane.ts`): a hook's notify, failed, `pr wait`'s ci, and the
  pane `pr land` or a board move ran in. The command sends its pane's `DASHBOARD_PANE_PROJECT`
  with every request, beside its words, so an app from before it reads past it and no hook's
  words change. Before it, a Stop hook from a worker kept through a restart that moved its page
  marked another project's pane done, or was refused as not open, and its main never heard. An
  id typed off `pane list` is this run's already and is never read again. The project is found
  by its exact path (`slotOfProject`), as the browser door finds it, never by the folder lookup a
  request's directory goes through: a project opened inside another, or a worktree opened as its
  own project, is inside both, and the folder lookup answered the outer one's pane.
- **Only `server_error` and `overloaded` are resumed.** Claude Code calls a dropped connection, a
  stalled stream, a timeout and an API at capacity `server_error`. An auth, billing, request,
  model or rate limit error fails the same way after any wait, so it is logged and left.
- **Tries count by time, not by a turn that went well.** A failure within 30 minutes of the one
  before it is the next try; one later is a first. A successful turn end would be the better sign,
  but main's turn end and its StopFailure reach the app by different paths in no promised order,
  and a reset that came second would retry for ever. The cost: a resumed turn that works 20
  minutes and then fails counts as a try, and its main hears sooner.
- **A prompt in between calls the wait off**: a worker's prompt or tool hook, or main beginning a
  turn, means somebody else resumed it. So does a worker's Stop, which a failed turn does not run:
  after a restart it can be all that is still to be heard of the turn that followed
  (workers-decision-27). A stop of main's session you asked for calls it off too:
  the `continue` would land in the next conversation. An end nobody asked for keeps it, and it
  starts the same conversation again; so does a worker's turn that ends on an error once the
  watchdog interrupted it.
- **A main's worker on main's turn is sent it as `pane send` would**, typed into a terminal or
  handed to a screen, and main gets it queued as a worker's report is. Any other pane, a screen
  opened by hand or a worker on a turn you typed, gets the bare text: through `pane send` it would
  become main's worker, and its stops main's.
- **A pane on the app's own question gets nothing**, and the failure counts as no try: either
  prompt would end the app's turn, and its answer would stand as the worker's report. The cost:
  the tabs it had not closed yet go to you when it is let go of.
- **Giving up is told to the pane's main.** For main itself that tell is one more prompt, so main
  stays given up: a failure within 30 minutes of the last is logged and not resumed, or the notice's
  own failure would start the four tries over for as long as the outage lasts.
- A Claude opened by hand in a terminal pane carries none of the app's settings, and is not
  resumed.

## workers-decision-15: A pause only on CI waits has no ceiling

**A pause whose every background task is one of the worker's own `pr wait` or `pr land` runs
still waiting on the checks is at work however long it lasts, and its 30-minute pause notice is
not sent** (`pausedOnlyOnCi` and `pausedAtWork` in `src/shared/workers/worker-roster.ts`). On
2026-11-29 new-crm's main was told twice in an hour that a worker was paused 30 minutes without a
report; each time its CI was only queued behind the one self-hosted runner.

- **The signal is the CI wait, not the task's name.** `pr wait` and `pr land` call pane.ci-wait
  just before `gh pr checks --watch` and pane.ci-resume once it returns, and a wait whose process
  is gone is over (`liveWaits`), so a live one is checks queued or running now. A Stop hook's task
  name says only that a `pr wait` was started.
- **One predicate, three readers.** `holdsSlot` gives the slot back on it (workers-decision-11),
  `pausedAtWork` keeps the pane and folder at work on it past the ceiling for the review sweep and
  the pane's folder, and the pause notice holds back on it. The notice reads `pausedOnlyOnCi`, not
  `pausedAtWork`: its timer has measured the ceiling already, and measuring it again with
  `Date.now()` came out a millisecond short about once in 150 timers, dropping the notice for good.
- **Nothing is said in its place.** A CI wait ends in the worker's wake whatever CI does, so the
  stop or report after it is what main hears. Any other task beside the wait still has the
  ceiling.
- **The end of the CI wait gives a fresh ceiling.** A `pr land` goes on after its checks, through
  a conflict hand-off of up to hours, so a pause whose notice was held back for CI gets a new
  30-minute ceiling at pane.ci-resume (`recheck` in `stop-notices.ts`), and so does one still held
  for main's turn end. Not told at once: a `pr wait` ends right after its ci-resume and wakes the
  worker, and main would hear of every long CI wait again.

## workers-decision-16: The app's watchdog resumes what a stall left with nothing to wake it

**Each minute the app looks at every session it runs for three stalls nothing else ends, and hands
each back to the session the way a person would** (`src/main/workers/watchdog.ts`). On 2026-11-28
dashboard main's request went out at 00:23 and its answer came at 02:35, below every timer of the
CLI's; on 2026-11-30 a review loop's workflow agent sat silent 58 minutes, and three workers paused
on background tasks whose processes were gone sat idle 4.5 hours until main typed into each.

- **A model request with no answer is a turn silent 15 minutes with no tool call running.** The
  clock is the hooks' (stall.ts): a prompt going in or a tool's result is the request out, and any
  hook after it is the answer. Main runs the same hooks in process (`main-hooks.ts`), a terminal
  worker and a screen theirs, and each one's test holds it to `CLOCK_HOOKS`. A question to you
  (AskUserQuestion, ExitPlanMode) is a call running, in a terminal worker's PreToolUse matcher too.
  Reading the transcript for the last request was the other choice: a third clock, beside the
  hooks', for the same silence. API_TIMEOUT_MS was tested and left (card 17f24de6): it bounds only
  the wait for headers, and a low value cuts a long answer's non-streaming retry.
- **Interrupted, then resumed by the API error path**: Escape for a terminal, the session's
  interrupt for a screen or main, then turn-failures.ts's `failed` with `unanswered`, so the 1, 2,
  5 and 10 minute tries, the count and the notice to main are one schedule for both
  (workers-decision-14). 15 minutes sits above the CLI's own timers (about 6) and below the
  stall's 20, so a worker it resumes is never also told stalled. One silence is interrupted once:
  an interrupt that does not take leaves the stall's notice to tell main, not an interrupt each
  minute. "Once" holds until the silence reads as none, not by its start, which a machine's sleep
  moves on. A main paused on a background agent, a Monitor or a workflow is held mid-turn by the CLI
  (workers-decision-1) and waits on that work, not the model, so it is never interrupted; its pause
  and clock go when its session stops, so a new conversation is never told of the old one's
  shells.
- **A turn you stopped is over, though no hook says so.** Escape runs no Stop hook, so a worker you
  stopped would read as a request unanswered and be sent `continue` 16 minutes later, and as
  stalled at 20. A terminal's OSC 7501 `done` or `idle` (program-status.ts) and a screen's result
  or end stop its clock (stall.ts's `over`) until its next hook, which both readers go by; main's
  turn end is its own.
- **A pause on shells with no shell left is told to read their output.** A shell or monitor task is
  a `<shell> -c` process carrying the pane's `DASHBOARD_PANE` and `DASHBOARD_PANE_PROJECT`, read
  off `/proc` through `process-table.ts`; a pause the Stop hook says waits on one, with none left
  on two sweeps a minute apart, had its completion notice lost. Once per pause. Seen once only, it
  may be a task that ended a moment ago. No `/proc`, a mac, reads nothing and tells nothing.
- **A workflow whose run wrote nothing for an hour is told to resume from its run id.** Claude Code
  keeps a run's agent transcripts in `<session>/subagents/workflows/<run id>/`, beside the Stop
  hook's `transcript_path`; resuming from it replays the agents that finished and restarts only the
  stuck one, which is what fixed the 2026-11-30 loop by hand. The pause must be an hour old too: a
  workflow just started has not written its first agent beside an older run that finished. Once per
  pause, as the lost shells are: neither the folders nor `/proc` is read again for a pause told.
- **Only what the Stop hook says.** The task kinds travel as `--shells` and `--workflows`, and the
  session's transcript, kept per pane, as `--transcript`, each read past by an older app. A job of
  the job queue is no shell task, so a pause on one is never called lost. Main's pauses are watched
  the same: its in-process Stop hook says what it waits on (`main-hooks.ts`), kept apart from the
  workers' `states` until its next hook, and its notice goes into its own queue.

## workers-decision-17: A worker starts without Claude Code's language servers

**Every worker, terminal or screen, starts with each plugin that only serves a language turned off;
main and a claude started by hand keep them** (`src/main/workers/language-servers.ts`, through
`appSessionSettings`). Measured 2026-11-30: each new-crm worker ran its own tsserver, started by the
`typescript-lsp` plugin, at 1.4-1.7G, three at once about 4.5G, the largest share of a light pane
and close to half of its 4G box.

- **Off, not shared or capped.** Claude Code starts each session's servers itself, over stdio, from
  the plugin's declaration: no setting points a session at a running one, and a cap on tsserver's
  memory would be a second copy of the box (processes-decision-1).
- **The switch is enabledPlugins in the settings the app starts a worker with**, each such plugin
  `false`; that layer outranks the user's and the project's. `ENABLE_LSP_TOOL=0` was tested and is
  no switch: both servers still loaded. `--bare` drops the servers and the skills, hooks and
  CLAUDE.md with them.
- **Only a plugin whose whole job is a language server.** Its manifest (its marketplace entry under
  its own `plugin.json`) declares `lspServers`, or its folder holds a `.lsp.json`, and it declares
  or holds nothing else: a plugin that also brings a skill or a hook stays on, server and all, since
  turning it off takes the rest away too. Read from the manifests, not a list of names.
- **What a worker loses is the type errors Claude Code shows it after an edit.** In 213 new-crm
  worker transcripts, 74 sessions were shown 990 errors, a good share noise from the server's
  inferred project (no test or node types: codes 2593, 2591). The typecheck job finds the real ones.
  Until skills-decision-7 took the step out with `/start-task`, a worker was told to run it once,
  after the edits that touch types and before the tests; since then it learns of them from the
  project's own checks. Never after each edit: a six-file change would end its turn six times behind
  other workers' checks.
- **`workers.languageServers: true`** in the settings file, or the Workers row, gives workers their
  servers back, read at each worker's start.

## workers-decision-18: A worker's last message is its report, handed to main by the app

**A worker is no longer told to SendMessage main. The notice of a stop with nothing left running is
its report: the last message it ended the turn with, the 4000 characters the app kept of it, lines
and all** (`done-report.ts`'s `doneReport` and `reportAsk`; cut in its middle since
workers-decision-21). The sweep of 51 sessions after 2.66.0 (card 5ba68c32, 2026-12-02) found 41
`ToolSearch select:SendMessage` and 47 SendMessage calls in 41 sessions: every worker loaded the
deferred tool to retype the summary it had just written. workers-decision-1 kept the SendMessage
because "the hook knows nothing of what the worker did"; since the Stop hook sends
`last_assistant_message`, it does.

- **The prompt line changed, the old one is still read.** `reportAsk` now ends a worker's prompt
  with `When done, end your turn with your report to main-<project>, saying what you did: the app
  hands it your last message.` `asksForReport` matches it and the SendMessage line, which a worker
  resumed from before this still carries. A SendMessage still sent is heard as before and covers the
  stop, so no notice follows it.
- **Only a finished stop carries the whole message.** A pause past its ceiling, a session that ended
  on its own, and a stop whose hook sent no message keep the old wording and 600 characters on one
  line, both ends of it since workers-decision-21: none of them is the worker saying it is done.
- **A finished stop's notice is told when the worker is let go of, not dropped.** The review sweep
  starts a review in a free pane once the worker's turn ends, which can be the worker's own pane
  inside the 10-second settle; forgetting the worker then would have thrown the report away. Told at
  once on a release, a run or a close, while it is still settling or held for main's turn. One
  already queued stays queued: it is the report now, and taking it back, as workers-decision-1 did
  when a SendMessage carried the report, would leave main with nothing. Only a pause's queued notice
  is still taken back. The notice's words are read when it is due, before the worker's state is
  cleared, and the pane is forgotten before its screen is dropped, while main's worker is still
  in it.
- **A worktree's removal lets go of its panes first.** The review's worktree swap removes the
  worker's folder, and `worktree-keeper.ts`'s `remove()` killed the worker and cleared the pane's
  agent, then its death (`releaseAgentPane`) cleared its main, all before the review started in the
  pane and forgot the worker. The notice asked whether the pane held main's worker when it came
  due, found none, and dropped the report: 3 of 5 ledger-cli-ui dispatches on 2026-12-07, where the
  review started 8 to 14 seconds after the last message, while the settle ran or the notice was
  held for main's turn. `remove()` now lets go of each pane in the folder before the kill, as
  `dropPane` does, so the report is told with the worker's own row. A finished stop is also told
  without asking again, since only main's worker's stop reaches the notice: a worker that exits
  inside the settle has its pane cleared before anything forgets it. It goes to the main its stop
  was heard for, not the one asked for when it is told: by then the cleared pane names only the page
  it sits on, another project's for a card's agent claimed from elsewhere. A pause still asks. `pane
  report` keeps the earlier worker's message after a new run in the pane until the new one ends a
  turn, from `released-panes.ts`, until the pane closes.

## workers-decision-19: Work in another project goes through that project's main

**A project's main asking for a pane on another project's page, by `pane start` or `pane claim` with
`--project`, or by a `board ship`, `review` or move into either on another project's board, is
refused with what to do instead: `project open <name>` prints that project's main, and a SendMessage
to it carries the task and the asker's name. The main that receives one runs it on its own board and
workers and messages the asker back** (`cross-project.ts`, the main prompt in `dispatch.ts`). The
user ruled this on 2026-12-06 after the retro of 2026-12-04: accounting's main started a ledgeria
live test in a pane on ledgeria's page; the worker reported to ledger's main, which did not know the
task, filed a card and released the pane, and the user had to relay. Accounting then tried five
lookups, and `pane report 4:1` answered `not a pane of this project` for the released pane.

- **No new door**, until messages-decision-7 gave sessions `dashboard message send`, which the
  refusal and the prompt name now. SendMessage already reaches `main-<project>`, and `project
  open` already prints that name once the session can be reached (projects README). A `project
  ask` command would have been a second way to type into a main.
- **Who asked is the request's pane, not its folder.** The command now sends its `DASHBOARD_PANE`
  beside `DASHBOARD_PANE_PROJECT`; only place 0 of a project's page is a main. The manager's main is
  about no project and dispatches into every one by `--project`, so it is left alone, as are a
  worker and a command typed outside the app or in a worker pane's shell: you aim those yourself.
  The manager's main is known by its slot, which never moves: its pane's project is `~/.dashboard`,
  not the renderer's empty path, so a check on the path refused it everything.
- **Projects are compared in real paths.** A board verb's folder is the command's `process.cwd()`,
  symlinks resolved, while the pane's project keeps the spelling `projects.yaml` gives it; compared
  as text, a main reached through a symlink was refused its own board.
- **The guard sits at the two socket doors**, the session command's and the board's
  (`actionRequests`): every board verb that reaches the app starts work in its board's project.
- **A released pane keeps its report.** `released-panes.ts` keeps, per pane id, when its worker was
  let go of, by whom (the session that ran `pane release` or `finish`, else the app) and its last
  message, until the next worker there is let go of. `pane report` answers with it, from any
  project, while the pane is not open again; an open pane answers as before.

## workers-decision-20: A worker starts without the extras no worker used

**Every worker, terminal or screen, starts with the claude.ai connectors, the skills synced from
claude.ai, and the `product-tracking-skills@synced` and `playwright@claude-plugins-official` plugins
off; main and a claude started by hand keep them** (`src/main/workers/worker-off.ts`, through
`appSessionSettings`). Measured with `claude -p` runs (research card 38caaea8, 2026-12-07): a
worker's prompt prefix went from 40,109 tokens to 25,189 with these and the language servers off,
a subagent's from 28,052 to 20,705, and no worker used any of them in the week measured.

- **What each removes**: `disableClaudeAiConnectors: true`, Figma and Claude Docs, 4,440 tokens;
  `skillOverrides` with `anthropic-skills:<name>` set `off` for each synced skill, 3,218;
  `enabledPlugins` false for the two plugins, 1,326 and 585.
- **The synced skills are read at each start** from each account's `skills/synced/*/manifest.json`
  in Claude Code's folder, as the language servers are from the plugin manifests: a written list
  misses the next skill synced. An unreadable manifest turns no skill off.
- **Tried and no switch**: `enabledPlugins` for `anthropic-skills@synced` (synced skills are no
  plugin); `CLAUDE_CODE_SYNC_SKILLS=0`; `--strict-mcp-config` with an empty config, which also
  takes codegraph and the dashboard server away.
- **Left on**: Claude in Chrome, which a screen turns on (chat-chrome.ts) as the browser's named
  fallback, and with it the synced `chrome-browser` skill, its guidance (`SYNCED_SKILLS_KEPT`);
  ponytail and superpowers, which change how a worker writes code and are the person's to turn
  off.
- **A brief that names Playwright** warns main that a worker has its tools only with
  `workers.extras` on (`otherBrowserWarning`): the worker's prompt still calls Playwright right
  when the person asks for it.
- **`workers.extras: true`** in the settings file, or its Workers row, gives workers them back,
  read at each worker's start.

## workers-decision-21: A long report is cut in its middle, and `pane report` keeps all of it

**A finished notice carries at most 4000 characters of the worker's last message: its first and last
2000 with `… N characters cut …` between, and a line saying `pane report <id>` prints the whole of
it. The app keeps the whole message, uncut, for `pane report`, which answers it
after a release too, until another worker takes the pane** (`done-report.ts`'s `cut`). A retro of
the sessions on 2.69.1 and 2.70.0 (2026-12-06 to 2026-12-07) found 7 of 20 worker reports cut to
their last 4000 characters, one of 8,813 with more than half gone. Workers open with the outcome and
the pull request link, which workers-decision-18's prompt asks of them, so the tail-only cut dropped
exactly that: main's next call each time re-found it (`gh pr list`, `glab api …/notes`), and one
summary reached the person without the worker's verdict.

- **Both ends, not the head alone.** A report ends with its caveats and the decision it needs, which
  a head-only cut would drop the same way.
- **The notice stays at 4000.** It is main's prompt, read whole on every report; a longer report is
  rare and `pane report` has all of it.
- **The app keeps the message uncut.** A first version bounded it at 50,000 characters, with a
  mark inside, and every view then cut that stored text again: a 100,000-character message reached
  main as `… 46,029 characters cut …` when 96,000 were, with a promise that `pane report` printed
  the whole of it. The hook sends the message whole, so the app is the one place it could be cut,
  and one turn's text is bounded by the model's output limit already.
- **Every one-line view is cut the same way**, for the same reason: a paused or stopped notice's
  600, and the 200 of `pane list --reports` and `pane status` (`oneLineCut`). Why a session ended
  keeps its tail: the error is at the end.

## workers-decision-22: One setting puts every session a main starts, and its subagents, on one model

**`workers.everyModel` replaces the model of every session a main starts (a worker, a ship, a
review round) and of every resume of one, a typed `pane start --model` included, and holds each
subagent those sessions start to it** (`withEveryModel` in `src/shared/workers/worker-choice.ts`,
its `env` set in `workerOff`, which goes into the worker's settings). Asked 2026-12-07: the
Fable allowance reset and the person wanted everything on Fable; it took hand edits and a `/model`
typed into each pane, and subagents with a pinned model stayed where they were.

- **It beats a typed `--model`**: it is the switch for running everything on one model at once,
  and main types `--model` out of habit, so a typed one winning would leave the switch half on.
  It is the same call Claude Code's own FORCE makes for subagents. To run one worker on another
  model, clear it, or change the running worker's model.
- **Subagents through `CLAUDE_CODE_SUBAGENT_MODEL` with `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`**, in
  the worker's settings `env`. Without FORCE an Agent call's `model` and an agent's frontmatter
  win. Checked on the app's bundled CLI (2.1.332), parent on Haiku, forced to `fable`: Explore,
  Plan, a general-purpose agent and a project agent pinned `model: sonnet` each logged
  `claude-fable-5-2` in its transcript under `subagents/`; with it off, Explore logged Haiku and the
  pinned agent Sonnet. With FORCE on, the CLI offers no `model` on the Agent tool at all.
- **In the settings, not the pane's environment**: the settings are built at each start, for a
  terminal worker and a screen alike; a pane's environment is its shell's, set before the change.
- **Effort and mode stay as chosen.** A Claude opened by hand keeps Claude Code's own model, as
  with `workers.model`. A worker resumed after the setting is cleared resumes on the model it was
  started on, which the session index recorded, with its subagents on their own defaults.
- **Not covered**: a typed skill or command with `model:` in its frontmatter runs that turn on it.
- **Left out**: remapping `ANTHROPIC_DEFAULT_*_MODEL`, a list of allowed models, and the per-stage
  defaults themselves (the review loop's are the pr-loop repository's).

## workers-decision-23: Main moves a running worker onto another model with `pane model`

**`pane model <id> <name>` (and the `pane_model` tool) moves a running worker onto another model
without losing its conversation** (`src/main/actions/pane/model.ts`). Asked on 2026-12-07 for
"opus everywhere": main typed `pane send <id> "/model opus"` into six workers and none switched.
`pane send` had appended the report ask, so the command's argument was `opus` and the ask, and a
worker on a Claude screen takes sent text as a prompt, where `/model` is the screen's own command,
read only from its box.

- **A screen** is moved the way its own `/model` moves it: the name read against the models its
  session offers (`namedModel`), then session.configure. A name it does not offer is refused,
  listing the ones it does; a screen with no session running is refused, since its models cannot
  be read.
- **Claude Code in a terminal** is typed `/model <name>` on its own line and reads it as its
  command. The app cannot read whether it took it, so the name is first read against the models
  the project's main session offers: a name it does not offer is refused as a screen's is, and
  `pane list` names the model matched. A main in a terminal has no session to read them from; the
  name is then typed unchecked and `pane list` names no model for the pane, rather than claim one
  Claude Code may have refused.
- **`pane list` shows the model switched to** from then on.
- **`pane send` asks no report of `/model`, `/effort` or `/fast`** and does not count the pane at
  work: they start no turn, so nothing would end one to report. Not of every line starting with a
  slash, as the card asked: a skill is work whose report main waits on. On a screen these three are
  refused, naming `pane model` for the model.
- **Not kept through a restart**: a worker brought back starts on the model it was started on, as
  the session index and the screen's saved row keep it. A screen the screen host kept stays on the
  new one.

## workers-decision-24: A project's standing worker brief is a file, appended to every worker's instructions

**`.dashboard/worker-brief.md`, when a project has one, is added to the system prompt of every
worker started there** (`src/main/workers/project-brief.ts`, through `workerInstructions`). The
retro of 2.69.1 and 2.70.0 found pragma's main typing the same rules into 16 briefs of 1.8k to
6.4k characters: zsh's brace before a colon in 16, no `pnpm install` in 16, never rebase in 8,
the codegraph line in 7. 3 briefs left out the job queue and 9 the codegraph line.

- **In the system prompt, not the task's text**: `workerInstructions` is the one append every
  start goes through, terminal or screen, pane start, pane run, ship and a resume, so a new door
  cannot leave it out, and a resumed worker reads the file as it is now.
- **Read from the project's checkout at each start**, never the worktree's copy: an edit reaches
  the next worker without a commit, and a card's worktree cut before the edit still gets it.
- **A file the person edits, with no screen**: main is told it exists and to suggest a line for
  it, not to write it.
- **The codegraph line is the app's, not the brief's**: a worker in a folder other than the
  checkout, with no `.codegraph/` while the checkout has one, is told the checkout's path. The
  brief cannot say it, since only the app knows which folder the worker is in.
- **Not in `.dashboard/README.md`**: naming it there means a new seeded docs version, which
  rewrites that file in every project and pushes it where `.dashboard/` is committed.

## workers-decision-25: A turn that ends on the usage limit waits it out, holding the queue

**A session whose turn ends on Claude's usage limit reads `usage limit until 4:40pm`, its main is
told once, the pane queue starts nothing until the reset, and the session is sent `continue` a
minute after it** (`src/main/workers/usage-limit.ts`). On 2026-12-15 review loops and workers hit
the 5-hour limit: StopFailure fired 18 times with `rate_limit`, each logged `not resumed`, the
queue kept starting workers into the same limit, one stopped with 22 files half-edited, and main
restarted them by hand.

- **The signal is the CLI's limit line on a `rate_limit`.** `rate_limit` is also a server
  limiting requests, so the line tells them apart: `You've hit your 5-hour limit · resets 4:40pm
  (Asia/Tehran)`, carried as `--limit`, from the input's last message or details, else the
  transcript's last API error. Only the whole message counts, so a worker discussing the limit is
  not one stopped on it. Any other error carries no limit, and a transcript entry counts only when
  it is a `rate_limit` minutes old: an older one is a past limit's, whose reset rolled forward held
  the queue for a day, or a year for a weekly line. One door, the StopFailure hook every session
  carries, covers terminals, screens and main.
- **The reset is the entry's own `resetsAt`** (`--resets`), and only without one the time the
  line names in its zone, a weekly one with its date. No reset holds anything past 7 days, the
  longest window, so a reading gone wrong costs a week at worst, never a restart.
- **One model's limit holds its pane only.** The entry's `rateLimitType` (`--window`) names the
  window; only `five_hour`, `seven_day` and `overage`, or none, hold the queue. A worker on the
  Opus weekly limit does not stop the Sonnet ones.
- **Told once, with nothing to answer**: a waking notice would start a turn of main's on the same
  limit. The several failures a limited session takes in a minute, each task notice a new turn,
  tell nothing more, though each marks the bar again with its reset.
- **The hold is the usage cap's gate** (`budget` in the pool's ports), ahead of the cap, so
  `pane queue`, `pane run` and the status bar say it with no second path. Its notices to main are
  the limit's own words, `Claude's usage limit is reached until 4:40pm`, information only like the
  stop's, never the cap's waking line: that started main's turn on the same limit and sent it to
  change a budget that was never the cause (`budget-hold.ts`). It is the account's, so it lasts
  until the latest reset heard of, past a worker let go of meanwhile, and a minute past the wake.
- **Woken by the minute sweep against the clock**, never a timer of hours: a timer stops while
  the machine sleeps. A minute past the reset, so a clock ahead of the API's wakes nothing into
  the limit. A pane woken and stopped again at once was woken early, a clock ahead or an hour read
  twice on a fall-back night: each such wake waits twice the last, with no new notice.
- **A pane at work is never typed `continue`**: a turn begun on the limit, the CLI's own wait, a
  prompt you typed under another account, reads as working, and ends well (forgotten) or on the
  limit again. A limit hit on the app's own question only holds the queue: the turn is not the
  pane's work, so its state stays `done`, its main is told nothing, and it gets no `continue`, which
  would end the app's turn.
- **The bar reads the state**: `pane list`, `pane status`, Alt+W (`limited`) and the pane's frame,
  main's included, say it; a window loaded again or a pane rebuilt reads it back (`pane:limits`).
- **The stall clock stops on the limit** (`stall.ts`'s `over`): hours of silence there are not a
  stall, and the watchdog's `continue` into the limit is what it would send.
- **Not kept through a restart**: the first start after one ends on the limit again and puts the
  state back. A second account through `CLAUDE_CONFIG_DIR` is out of scope.

## workers-decision-26: Only the person starts a review of what an agent in the sandbox wrote

Superseded on 2026-12-31 by ship-decision-12, as the app starts no review; the `sandboxed` record
stays, for the runs of columns (board-decision-23).

2026-12-25. A review makes the card's worktree again, installs, and starts Claude there with the
person's rights, which runs the tests. On a branch that an agent of the runner worked on, all of it
is what that agent wrote. A test that copies a key would run outside the sandbox with nobody having
asked for it. So the record of the worktree says `sandboxed` once such an agent is put in it, by the
card or by `--in`, and the app starts no review there by itself.

The person may, and it then works as for any other branch: from the board, or with
`dashboard board review`. They decided so the same day, over refusing every review of such a branch.
A session outside the sandbox may too, main or worker, as it acts with their rights already. An
agent of the runner may not, by any command: asking for the review would be its way out of the
sandbox.

- Who asked goes with the start, through the queue and its file, and through a retry and a restart.
  One that does not say counts as the app's own.
- The app says that it held a review back, to the project's main and on the card, and how to start
  it. A card that sat in Review with nothing said would look forgotten. It says so once the agent
  has stopped, as information only: a main woken by it would start the review unasked.
- A card's number and branch are written by its project's main, also one in the sandbox, and a
  worktree's board by its agent. So the app reviews by itself no pull request of another branch than
  the card's, and on a sandboxed branch nobody does.
- No such agent is put on a card while its review is queued or starting: the yes was to the branch
  without its work.
- The record is read again just before the worktree is taken: an agent put on the branch while the
  start waited needs the person's word anew.
- The mark stays after a review by hand: the next push by such an agent is again its own.

A review that runs in the sandbox belongs to v3's own work stages. Not recording the worktree was
the other way: the card would stay in Backlog with no branch, and its worker could not comment on
it.

## workers-decision-27: What each worker's hooks last said outlives the app

2026-12-26. The ledger of what each worker is doing was in memory, and a pane with no entry reads as
at work. So after a restart `pane list` said `running` for every Claude that had finished: main
waited on it, it held its slot, and `pane landed` left it open. Now each stop is in the app's
records (`worker-stops.ts`), by project and pane number, and pane.restore tells the ledger what it
knows of each Claude's turn once its pane is open (`turns-back.ts`):

- **A terminal the pane host kept** is what its hooks last said. The hooks go on while the app is
  closed, with nobody to tell, so the command leaves the last one of each pane in `hooks-left/` in
  the app's folder (`hooks-left.ts`), and the next launch hears it as if it came then: a worker that
  finished meanwhile is reported to its main, and one that its background work woke is at work. The
  saved stop alone would call that one finished, and `pane landed` would close it mid-turn.
- **A screen the screen host kept** is at work while the host says so. Otherwise it is as it
  stopped, paused or finished, until the hooks the host held say more. The host knows only whether a
  turn runs. A failed turn's hook is a command in a screen too, so it is left in `hooks-left/`, and
  heard at the first replayed turn end that finds the pane at work: heard before, the turn's own
  replayed hooks would call off its `continue`. A turn end that finds it stopped is another turn's,
  so the failure is kept, and one of those hooks that comes after it was heard has it heard again at
  the next end. Heard inside a later turn that then finished or paused, its `continue` is called off
  by that turn's Stop. It is let go of at the first live prompt, or when the pane is forgotten.
- **A session that ended with the app** is done: its turn, and what it left running, are over. Its
  main is not told that a turn was cut off.

Whose turn it is is saved with the stop, and when a turn begins: `pane landed` keeps a pane whose
last turn was the person's, one the restart cut off too. The jobs a worker waits on are not saved:
the queue has them, and they are counted again.

Reading `status` from Claude Code's own file of each session was the other way for a terminal. It is
not documented, and it says neither what a pause waits on nor what the worker said last.

A hook is left by any connection that fails, also with the app up. So the next hook the app hears of
the pane drops the file, or a restart would hear an old stop as the last word. A usage limit's reset
is worked out as its hook runs: read off the line hours later, `resets 4:40pm` is tomorrow's.

Watch for: a hook that runs after the new app answers and before its project is open is refused, and
is lost as before. A turn that ends with no Stop hook, one you interrupt in a terminal, reads as at
work until the next prompt, with a restart or without. Only the last hook is left, so a turn you
both type and finish in a terminal while the app is away counts as yours only if the turn before it
was.
