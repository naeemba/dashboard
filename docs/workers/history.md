# Workers: history

One line per merged change: date and why.

- 2026-10-22 #76 — Resume each pane's Claude session after a restart
- 2026-10-29 #84 — A main session that dispatches tasks into worker panes (workers-decision-1)
- 2026-10-29 #85 — Fixed main pane, scrolling worker list, button and status row
- 2026-10-30 #93 — The project's main session is the Claude screen (workers-decision-1)
- 2026-10-30 #96 — Close a worker pane, or fold one to give its room to the others
- 2026-10-30 #97 — A new-pane button in the title row
- 2026-11-01 #135 — Session names use the shared slug instead of a second copy
- 2026-11-02 #176 — Main is told when its worker finishes; the who-ran-it record
  (workers-decision-1, workers-decision-3)
- 2026-11-02 #196 — A session request ends at its newline, not at a half close a Windows named pipe
  cannot do
- 2026-11-02 #195 — Workers start under Windows PowerShell: claude's words escaped for the program,
  --settings wrapped whole
- 2026-11-04 #203 — A pane command gives up on an app that never takes its request, and the app
  refuses another build (workers-decision-4)
- 2026-11-05 #209 — Main hears a worker stopped only after three minutes with no report, once per
  stop, as a status line (workers-decision-1)
- 2026-11-05 — Main hears a worker stopped at once when its Stop hook says nothing is in flight or
  scheduled, and a worker waiting on its own work is listed paused (workers-decision-1)
- 2026-11-05 — `pane run --screen` runs a worker as a Claude screen in its pane, opt-in, its done
  detection from its own Stop hook (workers-decision-5)
- 2026-11-06 — A worker screen's session runs in the screen host, so its turn goes on through an app
  restart (workers-decision-6)
- 2026-11-06 #224 — A worker screen asks permission as a terminal worker does: the user's allow
  rules, then a question in its box; the trial's `gh pr create` refusal was not reproduced
  (workers-decision-5)
- 2026-11-07 #228 — New Claude: the new-pane button splits into New Terminal and New Claude, which
  opens a Claude screen of your own, not main's worker (workers-decision-7)
- 2026-11-07 #227 — `pane run` starts a Claude screen by default; `--terminal` asks for Claude Code
  in the terminal, and Windows keeps the terminal (workers-decision-5)
- 2026-11-08 #233 — Every agent a pane starts goes through pane.dispatch: a ship and the review loop
  open a Claude screen off Windows too (workers-decision-8)
- 2026-11-08 #241 — `pane release` takes back a stop notice still queued for the worker it releases,
  and a released screen worker's late hook no longer counts as the next one's (workers-decision-1)
- 2026-11-09 #258 — Work sent with `pane send`, a ship or the review loop reports to the main that
  sent it, and the app closes a finished worker's pane itself (workers-decision-1)
- 2026-11-09 #265 — A stop notice due while main is mid-turn waits for the turn to end, at most
  PAUSE_CEILING_MS from its start, and is dropped when that turn read the worker's report
  (workers-decision-1)
- 2026-11-09 #267 — `pane release` after a merge that took the throwaway worktree no longer fails as
  `spawn git ENOENT`: a folder already gone is neither asked about nor removed, and git's
  registration of one deleted by hand is pruned
- 2026-11-09 #283 — A killed screen host's sessions are ended before a worker starts again, neither
  host takes a live host's socket, and the app runs no worker itself while a host answers: one
  session per pane (workers-decision-6)
- 2026-11-09 #284 — A resumed conversation opens as what it last ran as: a screen stays a screen, a
  terminal a terminal, one of unknown kind pane run's default (workers-decision-8)
- 2026-11-16 #290 — Every session the app starts allows the pane, session and board commands in its
  own settings (workers-decision-9)
- 2026-11-16 — A review worker with merging off reports its rounds, fixes, open items and CI to main
  instead of merging (ship-decision-1)
- 2026-11-16 — A stop notice carries the end of the worker's last message, `pane report` prints it,
  and a turn you typed into a worker is not told to main (workers-decision-1)
- 2026-11-16 — `pane finish` releases a worker once its card is Done or its branch merged; main's
  prompt dispatches a card with `board ship` and waits with a wake-up, not a sleep loop
- 2026-11-16 — The finished-worker sweep closes a worker whose worktree's branch merged, as
  `pane finish` does, without waiting for a card or its grace period (workers-decision-1)
- 2026-11-16 — A card worker the finished-worker sweep closes still gets its review: the review
  start that found it at work no longer leaves its card marked as tried
- 2026-11-19 — Main's prompt names `dashboard --version` for the installed build, and every session
  may run it
- 2026-11-19 — Main asks the user before landing a pull request whose review loop changed what the
  card asked for or its design, and the review report says whether one did: a loop swapped a card's
  rule for its own heuristic and main landed it, relaying the change
- 2026-11-19 — Main's prompt names `project add` for work in a repository that is not a project yet:
  main ran such a change in a pane on its own page, working in another repository
- 2026-11-23 — A throwaway worktree is removed whenever its pane goes, unless it holds
  uncommitted changes or commits no remote has, and the launch sweeps the ones a restart left:
  new-crm kept 32 research worktrees, 25 GB, as never pushed or with no pull request
- 2026-11-24 — `pane list`, `report` and `release` work across builds of one major version: after an
  install main lost its panes to "restart the app" until a restart (workers-decision-4)
- 2026-11-25 — Workers close when main's own command puts their work in, `pr land` or a board move
  into Done or Cancelled, never on a timer: the sweep closed a pane the user still needed, and kept
  three paused review workers with their cards Done; `workers.closeAfterMinutes` is gone
  (workers-decision-1)
- 2026-11-26 — `pane status`: each pane with its card, branch, pull request, CI and last message,
  then open pull requests no pane holds, in one call: main made about 250 status calls rebuilding
  its state after its compactions (pane list, board list, gh pr list in turn)
- 2026-11-26 — `pane run --worktree` fetches its base twice and, failing both, starts on the last
  fetched base with a warning: one session met nine transient `Permission denied (publickey)`
  refusals and its agent wrote retry loops by hand
- 2026-11-26 — A throwaway worktree whose only changes or unpushed commits are the board's is
  removed when its worker goes, the board being a stale copy of origin's (ship-decision-7)
- 2026-11-26 — The workers popup opens just above the count, and the count shows a worker idle as
  soon as its agent exits rather than at the next hook mark
- 2026-11-26 — The app holds main's workers to a cap of 4 and queues a start past it (`pane
  start`, `board ship`, the review sweep), since only main kept count and the review sweep could
  push past it (workers-decision-11)
- 2026-11-26 — The finished-work tests build their bare origin and clones once and copy them per
  test: building them in every test took one past vitest's 5 s on the Windows CI job
- 2026-11-26 — A withdrawn card goes back to the column its move took it from, and a review
  retried by hand starts through the pane pool like every other start (workers-decision-11)
- 2026-11-26 — A card moved on the board screen goes back when withdrawn too: the screen names
  the column it came from on card:move (workers-decision-11)
- 2026-11-27 — A queued ship or review waits while a card file does not parse, instead of being
  dropped as not on the board: only the drain reads the board that strictly (workers-decision-11)
- 2026-11-27 — A worker at work with no hook for `workers.stallMinutes` (20) is shown stalled in
  `pane list` and `pane status`, and main is told once; it keeps its pane (workers-decision-13)
- 2026-11-27 — The workers popup lists main's queued starts under its workers and D withdraws
  one, and the settings screen has a Workers row for the cap: the queue was only `pane queue`'s
  to see, and the cap only settings.json's to change (workers-decision-11)
- 2026-11-27 — Workers are started with permissions.denyInsteadOfPrompting, so a call that would
  wait on a prompt is refused and shows in the report instead of holding a pool slot
  (workers-decision-12)
- 2026-11-27 — The pane pool caps main's workers per project (`workers.cap`, 4) and in all
  (`workers.totalCap`, 8), and a worker waiting only on CI gives its slot back until `pr wait` or
  `pr land` asks for it again: one busy project no longer queued another's cards, and a review
  loop's CI wait held a queued card for its whole length (workers-decision-11)
- 2026-11-27 — A terminal worker blocked on a question is marked from its OSC 7501 status: no hook
  fires for it, so it read as running until it stalled. A failed turn is left to the stall sweep,
  since blocked would take it out of the sweep and tell main nothing
- 2026-11-27 — Workers are started with idleCompaction false, so a worker paused on CI or a review
  loop is not compacted while it waits (workers-decision-12)
- 2026-11-27 — The workers popup and status line count mark a stalled worker, redrawn every minute:
  only `pane list` and `pane status` said it, so the popup called a hung worker `working`
  (workers-decision-13)
- 2026-11-27 — The stale-origin block of finished-work.test.ts has a 60 s timeout: a Windows
  runner's disk stall took one of its tests to 5005 ms on main, failing the release
- 2026-11-28 — A worker's stop, pause and stall notices carry its `pane status` line, card and pull
  request: main ran `pane list` 146 times in one session after notices that told it to
- 2026-11-28 — A turn that ends on a transient API error is sent `continue` after 1, 2, 5 and 10
  minutes from its StopFailure hook, and main told when the tries run out: three sessions sat
  idle on a dropped connection for about 50 session-minutes until the user typed it
  (workers-decision-14)
- 2026-11-28 — Main confirms a review started a few minutes after a worker's report, since the
  worker cannot see it: three pull requests sat unreviewed for five hours behind reports saying
  the review loop would pick them up
- 2026-11-28 — A worker inside a tool call is stalled only past the 30 minute pause ceiling and
  its notice names the call, and a silence counts only the minutes the machine was awake:
  a main released a working pane on a bare `no sign of life`, and a frozen machine woke to four
  stall warnings at once (workers-decision-13)
- 2026-11-28 — Each queued entry says why it waits, on its own `pane queue` line, in a start's
  `queued` answer and in the workers popup, and `held:` is only for what holds them all: a main
  read one entry's reason as the whole queue stuck and gave two pull requests two review loops
  each (workers-decision-11)
- 2026-11-29 — A turn's end frees its slot 5 seconds later, `pane run` holds its slot for the
  whole start, and a review asked for again inside its own start holds one too: a worker's next
  turn began 72 ms after its Stop, and the queue had already started a fifth pane under a cap of 4.
  `pane finish` reads the board off the disk, so a `board move` to Done right before it counts
  (workers-decision-11)
- 2026-11-29 — `pane run --card` and `--in` refuse on the ship's one worktree question, on real
  paths: a worker opened at a symlinked spelling of a worktree was not seen in it, and a second
  `--in` there went ahead
- 2026-11-29 — a hook, `pr wait` and `pr land` from a shell kept through a restart name their own
  pane as this run numbers it: a Stop hook sent the id the worker was spawned with, which marked
  another project's pane done, or was refused, and its main never heard
- 2026-11-29 — a queued review starts ahead of every queued ship and run: behind 25 ships, finished
  workers' pull requests went unreviewed for an hour while new cards started, and the merges the
  `--after` chains wait on came last (workers-decision-11)
- 2026-11-29 — `pane run` waits on the restart and the budget as the queue does, not only the cap:
  one right after a restart started a fifth worker under a cap of 4 (workers-decision-11)
- 2026-11-29 — `session-requests.ts`'s worktree matching (`pane finish`, `landed`, `conflicted`)
  moved to `session-worktrees.ts` and its read-only lines (`pane list`, `status`, `report`, the
  roster) to `session-lines.ts`, and `--in` is resolved once for `run` and `start`: at 596 code
  lines, the next `pane` verb would have met max-lines
- 2026-11-29 — The `pane` and `board` usage and main's prompt read the default worker caps from
  settings.ts, not a typed 4 and 8: a raised default left all three telling main 4, and a fifth
  start queued read as a bug
- 2026-11-29 — `pane unqueue`'s queue id is `queueId` in the session command, pane.unqueue's
  input and the popup's IPC, and `queue-id` in the `pane_unqueue` tool, so `id` names a pane
  wherever a command carries one: from outside every project, `pane unqueue q7` was refused as
  though q7 were a pane
- 2026-11-29 — the pane link (`PANE_ADDRESS`) and the notice check (`isDoneReport`) are built from
  terminals.ts's `PANE_ID_SOURCE` instead of spelling the pane id again: their copies already
  dropped the editor's negative index, and a change to the id's spelling would have left links and
  notices unread with no test failing
- 2026-11-30 — A worker's report is heard from main's UserPromptSubmit hook, not the stream, which
  never carried one main read mid-turn: those workers' stops were told as stops with no report
  seconds after main read it (workers-decision-1)
- 2026-11-30 — A pause names the background tasks it waits on, each by its command or description
  (`--tasks`), so a dev server left running reads as that and not as a CI wait; the work-card and
  dashboard-browser skills say to stop a server before reporting
- 2026-11-30 — A pause only on the worker's own CI waits is never told as paused 30 minutes and
  stays at work past the ceiling: new-crm's main was told twice in an hour while CI sat queued
  (workers-decision-15)
- 2026-11-30 — A worker whose session ended on its own is told to main at
  once, with why, out of memory included (processes-decision-7)
- 2026-11-30 — A terminal worker that dies of anything is told to main with its exit code and the
  last lines its pane printed: only an out-of-memory kill was, so a crash left main waiting on a
  report that never came
- 2026-11-30 — A ship's answer names its pane, `pane queue <id>` says where an entry went, the pane
  it started in included, with exit 0, and a queued answer says main is told when it starts: main
  looked each shipped pane up with guessed greps of `pane list`, and polled `pane queue | grep q12`
  four times after a merge, meeting exit 1 once the entry had started
- 2026-11-30 — A watchdog interrupts and resumes a turn whose model request had no answer for 15
  minutes, main's included, and tells a worker of a workflow silent an hour or background shells
  whose process is gone: each left a session idle for hours that night and the next day
  (workers-decision-16)
- 2026-11-30 — Every session's prompt says heavy runs go to the job queue, and a worker that ends
  its turn on a job it registered is paused on it, never told to main as stopped (jobs-decision-4)
- 2026-11-30 — Workers start without Claude Code's language-server plugins: a new-crm worker's
  tsserver held 1.4-1.7G of its pane; `workers.languageServers` turns them back on
  (workers-decision-17)
- 2026-12-03 — A worker no longer sends main a report: the notice of a stop with nothing left
  running carries its last message whole as the report, and one still settling when the pane is let
  go of is told rather than dropped. A sweep found 41 of 51 sessions loading SendMessage only to
  retype their final message (workers-decision-18)
- 2026-12-04 — The prompts telling main how long to let `pane run --worktree` and `board ship` wait
  read `LONGEST_BASH_MS` instead of a hand-written 600000, so a change to the ceiling reaches them
- 2026-12-04 — A start waiting on its --after card says `after "<card title>"`, not
  `waits on card <id>`: the id told the reader nothing without a board lookup
- 2026-12-06 — `pane send` into a pane whose review is starting is refused instead of answering
  `typed` for text that only reached the hidden shell; a fix main sent there was lost unseen
- 2026-12-06 — A project's main starting work on another project's page is refused and told to ask
  that project's main: accounting's main started a ledgeria worker that reported to ledger's main,
  which knew nothing of it, and the user relayed. `pane report` on a released pane says when and by
  whom, with its last message, where accounting's five lookups got `not a pane of this project`
- 2026-12-06 — A worktree held by a done worker says so and names `pane send` and `pane release`, a
  `pane run` the gates refuse names `pane start` on a line of its own, and a review start while
  another swaps the worktree is needless: main took four calls to find `pane start`, and a queued
  review beside the card's move was logged as a failed start
- 2026-12-06 — Every `--worktree` worker is asked to pull before it pushes and tell main the commit
  it pushed, and one started beside others in the project's throwaways, and main's reply, names
  them (a finished one as done): three workers on a project without pull requests pushed to main
  over each other, and a deploy shipped the wrong commit
- 2026-12-06 — `board ship` and `board review` into a worktree an idle pane holds say it is idle
  (done) and how to free it, as `pane run` does: they still said the pane had an agent at work
- 2026-12-07 — `pane start`, `pane run` and `board ship` take `--model`, `--effort` and `--mode` for
  the worker they start, with `workers.model` and `workers.effort` settings for when none is named:
  every worker ran on whatever Claude Code defaulted to, and only a screen could change it, by hand
- 2026-12-07 — A worker's report past 4000 characters keeps its head and tail in main's notice, with
  `… N characters cut …` between and a pointer to `pane report`, which now prints the whole message:
  the tail-only cut dropped the outcome and pull request link workers open with, in 7 of 20 reports
- 2026-12-07 — Workers start without the claude.ai connectors, synced skills and the Playwright and
  product-tracking plugins, `workers.extras` turning them back on: no worker used them, and they
  were about 9k tokens of every worker's prompt and 7k of each subagent's
- 2026-12-07 — `pane model <id> <name>` moves a running worker onto another model, and `pane send`
  asks no report of `/model`, `/effort` or `/fast`: asked for opus everywhere, main sent six
  workers `/model opus` and none switched, a screen taking it as a prompt and a terminal reading
  the report ask as its argument (workers-decision-23)
- 2026-12-07 — `workers.everyModel` (`dashboard workers --every-model`) puts every worker, review
  round, resume and subagent on one model at once: running everything on Fable took hand edits and
  a `/model` in each pane, and pinned subagents stayed where they were (workers-decision-22)
- 2026-12-08 — a worker's report reaches main when its review starts in the pane seconds after its
  last message: the swap's kill cleared the pane first and the notice dropped it; `pane report`
  keeps that message until the review ends a turn (workers-decision-18)
- 2026-12-08 — the usage cap holding the queue is said once to each main with a start held and on
  the status bar, again when it lets go, and in the done notice of a worker whose review it holds:
  five reviews waited up to 53 minutes behind it with main saying each started next
- 2026-12-08 — `pane start --worktree --from <ref>` makes the throwaway at a branch or a commit:
  on pragma main made five worktrees at merge-request branches by hand with `git worktree add` and
  removed them by hand, since `--worktree` could only cut a new branch off the base
- 2026-12-08 — a project's `.dashboard/worker-brief.md` is added to every worker's instructions,
  and a worker in a worktree with no codegraph index is told the checkout to run it from: pragma's
  main retyped the same project rules into 16 briefs, leaving the job queue out of 3 and the
  codegraph line out of 9
- 2026-12-16 — a turn that ends on the usage limit reads `usage limit until <reset>`, tells its
  main once, holds the pane queue and is sent `continue` after the reset: on 2026-12-15 review loops
  and workers hit the 5-hour limit, the queue kept starting work into it, and main restarted them by
  hand
- 2026-12-16 — the usage limit is read only from a fresh `rate_limit` entry, with its own reset and
  never past 7 days: a 500 read an old weekly limit line from the transcript and held the queue for
  a year. One model's limit holds only its pane, a pane at work or woken early is typed no
  `continue` every minute, the queue's notice no longer wakes main or blames the usage cap, and the
  frame keeps the words through a reload, for main too and in Alt+W
- 2026-12-22 — Each worker stop's last message is cut to its outcome and pull request and kept on
  its session index row, for the drawer's Memory: the report lived only in memory and went with
  the pane
- 2026-12-25 — The pane queue, the screen workers and the project names are in the app's records
  (records-decision-5)
- 2026-12-25 — A worker's report is written to the records when its stop is heard, and a main is
  told to use `message send` for another project's main: both were in memory, or past the app, and a
  quit lost them (messages-decision-6, messages-decision-7)
- 2026-12-25 — Main and the manager on the runner start workers, each an agent in the sandbox, and
  only the person starts a review of what they wrote (workers-decision-26)
- 2026-12-26 — With workers off no start is taken, a shipped card's and a review's included
- 2026-12-26 — A Claude screen or terminal worker that had finished, paused or asked something comes
  back from a restart as that: every one read as running, kept its slot and was waited on
  (workers-decision-27)
- 2026-12-26 — An agent in the sandbox is asked to leave the base to main and name its branch and
  commit. It was asked to push to the base, which the sandbox refuses (sandbox-decision-11)
- 2026-12-26 — A worker whose screen host cannot start runs in the app at once, in place of after
  five seconds of waiting for the host
- 2026-12-26 — A start with no kind named, and a shipped card, run on the agent the rules name for
  workers (agents-decision-18)
- 2026-12-30 — A card's worker closes when the app sees its pull request merge, not only after
  main's own `pr land`, and an `--after` start goes then too: a merged card may wait for a release
  in a column that is not finished (board-decision-28)
- 2026-12-31 — The queue holds no reviews: the app starts none (ship-decision-12)
