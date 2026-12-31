# Workers

A project's main session dispatches work into worker panes and the `session`
command lets an agent in a pane talk to the running app: start a worker, say
it is done, list what runs where. Each pane's Claude conversation is resumed
after a restart, by pane.restore (docs/actions).

Main and every worker, in a terminal or on a Claude screen, are told about the
board in their system prompt (`BOARD_INSTRUCTIONS` in `dispatch.ts`; a worker's,
`workerInstructions`, adds which browser to use, browser-decision-12) and run the
board guard hook beside their own, so none of them hand-edits a card or moves a
shipped one (board-decision-8).

A project's `.dashboard/worker-brief.md`, a file the person edits, is added to
every worker's instructions there, by pane start, pane run or board ship, after
the app's own rules; a worker in a worktree with no codegraph index is told the
main checkout's path to run codegraph from. The file can be a link inside the project.
One that leads out of it is not followed, as an agent could point it at a key, and none
is followed in a project that holds the person's keys itself, such as the home folder.
When the file is there and cannot be read, or is over 256 KB, the worker is told so, and
says it in its report. Main's prompt names the file so it stops retyping it into briefs
(workers-decision-24).

## A worker an agent of the runner starts

Main and the manager on the runner start workers with `pane start`, which is there always
`pane start --agent`: the worker is an agent of the runner, in the sandbox
([what may be asked](../command/README.md#from-the-sandbox)). Main on a Claude screen can use
`--agent` too, and gets it with no kind named when the rules name another agent than Claude for
workers (`ruled-kind.ts`, agents-decision-18). It takes a slot and a place in the queue as any other
worker does.

- **Which agent, and how free.** The person's profile for `worker` says
  ([agents](../agents/README.md)). Every switch closed for the agent that asks is closed for the
  worker. The permission level is not compared: it is the person's own choice for workers.
- **Where it works.** With `--worktree`, in one made for it. With `--card <id>`, in the card's, made
  when there is none, and the card goes to Doing with its branch. With neither it only reads, since
  it would write beside whoever is in the project's folder.
- **The app installs nothing in such a worktree and runs no git hook there.** Both would run what an
  agent wrote with the person's rights. The worker is told to install, and does it in its sandbox.
  The next agent in a card's worktree is told too, as the first may have ended before it did.
- **Its report** goes to the agent that asked, while that pane has an agent, and to the page's main
  otherwise. It comes 10 seconds after the turn ends when the agent says that it left nothing
  running, and after 3 minutes when it does not say, as with a Claude that does not. The
  app's own words to the worker (`continue` after a failure) leave it with that agent, and so does
  another project's main taking the worker over.
- **Only the person starts a review of its card** (workers-decision-26), or a session outside the
  sandbox, which has their rights: a main or a worker on a Claude screen. The card follows its pull
  request into Review and Done as any other. Where `review.autoLoop` would start the review, the app
  tells the project's main, once the worker has stopped, that it is held and how to start it: move
  the card out of Review and back, or run `dashboard board review <id>`. The card gets that line
  once, main again after a restart of the app. Nothing an agent of the runner can run starts it.
- **It is let go with its worktree**: a review that takes the worktree, or the removal of a finished
  one, closes the worker first.

## Files

- What a worker of the runner is started in: `src/main/workers/worker-folder.ts`, and who hears of
  it: `asking-agent.ts`, `session-request-ports.ts`, tested in `session-requests-agents.test.ts`

Folders: `src/main/workers/`, `src/shared/workers/`.

- Dispatch: `dispatch.ts`, `../../shared/workers/worker-choice.ts` (the model, effort
  and mode a worker starts on, and `workers.everyModel` over them),
  `../projects/project-named.ts` (the project
  `--project` names), `project-names.ts` (the name each project's sessions go
  by), `ruled-kind.ts` (what a worker runs as when its start does not say), `worker-starts.ts`,
  `worker-channels.ts`, `finished-work.ts` (also whether a worktree's
  branch merged, for `pane finish`, tested in `session-finish.test.ts`, and the
  branch `pane landed` finds a worker by)
- The `session` command: `session-cli.ts`, `session-cli-entry.ts`,
  `session-program.ts`, `session-socket.ts`, `session-requests.ts` (also
  `dashboard pane`, see [command](../command/README.md)), its read-only
  `pane list`, `status` and `report` and the workers roster in
  `session-lines.ts`, and `session-request-ports.ts`, its ports built from
  what main holds
- A project's main refused work on another project's page, and who sent a
  request: `cross-project.ts`; what `pane report` keeps of a released pane:
  `released-panes.ts` (workers-decision-19)
- The folder `pane run --in` may start a worker in: `run-folder.ts`
- Which browser a worker uses and the warning on a brief naming another:
  `browser-brief.ts` (browser-decision-12)
- The project's standing worker brief and the codegraph line:
  `project-brief.ts` (workers-decision-24), which reads the preview recipe too (ship-decision-11)
- Throwaway worktrees: `throwaway-marker.ts`, `finished-work.ts`, and
  `../actions/worktree/throwaway.ts` and `sweep.ts`
- What the command and the app agree on before an answer, the build stamp and
  the acceptance timeout: `app-handshake.ts`
- When main hears a worker stopped: `stop-notices.ts`, `done-report.ts`, the
  worker's `pane status` line it carries, `row-notice.ts`, and whose turn it
  was, `prompt-source.ts`, and the app's own question about a worker's tabs,
  whose turn counts as none of them, `app-question.ts`
- Work sent into a pane reported to the main that sent it:
  `../actions/pane/send.ts`, `../actions/pane/dispatch.ts` (workers-decision-1)
- Finished workers closed by main's own commands: `auto-release.ts`,
  `pane landed` and `pane finish` in `session-worktrees.ts`, which matches a
  pane to its worktree, branch or card (tested in `session-landed.test.ts` and
  `session-finish.test.ts`),
  asked by `pr land` (`../command/pull-request-cli.ts`) and a board move into
  a finished or cancelled column (`../board/board-cli.ts`), the keyboard's pane
  from `../app/session-store.ts` (workers-decision-1)
- The agent on a conflicting pull request's branch asked to resolve it:
  `pane conflicted` in `session-worktrees.ts` (tested in `session-landed.test.ts`),
  asked by `pr land`
- Resume: `pane-sessions.ts`, `claude-resume.ts`, `resume-ledger.ts`; what each worker was doing:
  `worker-stops.ts`, `hooks-left.ts`, `turns-back.ts` (workers-decision-27)
- What each main dispatched, as its status line and workers popup read it:
  `worker-roster.ts`, `pane-link.ts`; the pane pool's queue in the same popup,
  `queued` and `unqueue` in `session-requests.ts`, drawn by
  `src/renderer/chat/chat-workers-view.ts` (workers-decision-11)
- The app's index of every Claude it started: `session-index.ts`,
  `session-index-store.ts` (listed by the [drawer](../drawer/README.md)); each
  worker stop's last message is kept on its row, cut down by `reportSummary`, by
  session.report as the hook lands (`actions/session/report.ts`), for the
  drawer's Memory
- A worker's Claude screen, the `pane run` default off Windows:
  `session-cli.ts`; `screen-workers.ts`, `../../shared/workers/screen-key.ts`;
  the session is the [chat](../chat/README.md)'s `chat-sessions.ts`, the pane
  `src/renderer/app/page.ts` (workers-decision-5)
- A Claude screen opened by hand with New Claude, and which screen is whose:
  `screen-owner.ts`, `screen-workers.ts`, `worker-channels.ts`, the button
  `src/renderer/app/chrome-bars.ts` (workers-decision-7)
- Every agent a pane starts, screen or terminal, from every caller: the
  pane.dispatch action, `src/main/actions/pane/dispatch.ts` and
  `pane-actions.ts`, the default `pane-kind.ts`, the kind's type in
  `src/shared/panes/pane-kind.ts` (workers-decision-8,
  [actions](../actions/README.md))
- The pane pool, which holds main's workers to `workers.cap` (4) in a project
  and `workers.totalCap` (8) in all and queues a start past either: the
  decisions in `pane-pool.ts`, the queue read back from the app's
  [records](../records/README.md) `pane-queue-store.ts`, what main
  builds it on (settings, budget, boards) `pane-pool-ports.ts`, what is
  said when the usage cap starts or stops holding it `budget-hold.ts`, the
  pane.start, pane.queue and pane.unqueue actions and the drain in
  `../actions/pane/queue.ts`, `pane-starts.test.ts` (every call that puts an
  agent in a pane, pinned to where the pool holds its slot), the CI wait's
  pane.ci-wait and pane.ci-resume in
  `../actions/pane/ci-wait.ts` (asked by `pr wait` and `pr land` around their
  wait on the checks, `../command/pull-request-cli.ts`), built and drained by
  `session-requests.ts`
  (`pane start`, tested in `session-requests-pool.test.ts`); a ship and a review
  start through it from `../actions/card/card-actions.ts`
  (workers-decision-11)
- A worker gone silent, shown stalled and told to main once: `stall.ts`, its
  notice in `done-report.ts`, read by
  `session-requests.ts` (tested in `session-requests-stall.test.ts`), asked
  each minute by `../core.ts` (workers-decision-13)
- The screen host a worker screen's session runs in, so it outlives the app:
  `screen-host-server.ts`, `screen-host-entry.ts`, `screen-host-client.ts`,
  `screen-host-protocol.ts`, `dead-host.ts` (with `../app/process-alive.ts`),
  `../chat/input-queue.ts` (workers-decision-6)
- A turn that ends on an API error, sent `continue` again: the StopFailure hook
  in `dispatch.ts`'s `appSessionSettings`, the `failed` verb in
  `session-cli.ts`, the schedule in `turn-failures.ts`, wired in
  `session-requests.ts` (tested in `session-requests-turn-failed.test.ts`),
  a kept shell's id mapped once by `own-pane.ts`, for every command naming its
  asker's own pane and for the browser door (workers-decision-14)
- A turn that ends on the usage limit, waited out: the line and transcript
  entry read, and the state, hold and wake, in `usage-limit.ts`, the hook's
  `--limit`, `--resets` and `--window` in `session-cli.ts` and
  `session-program.ts`, the transcript's end read by `src/main/app/file-end.ts`,
  the queue's words in `budget-hold.ts`, wired in `session-requests.ts`
  (tested in `session-requests-usage-limit.test.ts`), the frame's words in
  `src/renderer/app/page.ts`, read back through `pane:limits`
  (workers-decision-25)
- Which project a session command asks for: `asking-slot.ts`, its folder's,
  else its pane's (`DASHBOARD_PANE_PROJECT`), else the one the pane id names
- The watchdog over every session the app runs, main's included, on the stall
  sweep's minute: `watchdog.ts`, its readings of `/proc` and the transcripts in
  `watchdog-readings.ts`, the hang reading in `stall.ts`, main's clock hooks in
  `../chat/main-hooks.ts`, the interrupt in `../panes/pane-channels.ts`, wired in
  `session-requests.ts` (tested in `session-requests-watchdog.test.ts`)
  (workers-decision-16)

## Scenarios

- Given a project is open, when main dispatches a task, then a worker pane opens
  in the list on the right and runs it.
- Given a project with `.dashboard/worker-brief.md` and a `.codegraph/` index,
  when main runs `board ship` on a card, then its worker's system prompt ends
  with the file's text and names the project's checkout to run codegraph from,
  since the card's worktree has no index.
- Given Dashboard on Windows, when a pane runs
  `node "$DASHBOARD_COMMAND" pane list`, then the app's answer comes back over the named pipe rather
  than an empty reply.
- Given a rebuild swapped the command under an app still running the old build,
  when a pane runs `pane list`, `claim` or `run`, then within 5 seconds it
  prints that the running app is likely older than the command and needs a
  restart and may still act on the request, and exits 1, rather than hanging.
- Given the command and the running app are different builds that both carry the
  stamp, when the command asks anything, then the app refuses it naming both
  builds and saying to restart; a command older than the stamp, including one
  from before #196 that ends its request by closing its side, is refused the
  same way.
- Given the command and the running app are different builds, when a worker's
  hook runs `session notify <id> done`, then the app still takes it and the pane
  goes green (workers-decision-4).
- Given a request the app has taken, when its answer takes longer than 5 seconds (a
  `pane run --card` making its worktree), then the command keeps waiting and prints the answer. A
  `pane run --worktree` answers only once the project's packages are installed in the new worktree
  (worktree.make, [ship](../ship/README.md)), minutes for a cold `npm ci`, so main's prompt and its
  usage tell main to give the call the longest timeout (`LONGEST_BASH_MS`) rather than Bash's
  two-minute default, which would report a failure for a worker that then starts anyway.
- Given 4 of main's workers in a project running, blocked on a question or
  paused on their own background work, when main runs `pane start "<task>"` or
  `board ship <id>`, or the review sweep starts a review, then it answers
  `queued q7, 1st: waits for a slot: 4 running in api, the cap per project
  is 4` at once, claims no pane and makes no worktree; when one of the 4 is done
  (5 seconds after its turn ends, with no new turn begun), released or gone, q7
  starts, its pane and worktree picked then, and the main
  that queued it is told `q7 started: …`, except a review the project's own
  main queued, told by the review's start notice instead (workers-decision-11). An entry for
  another project behind q7 starts meanwhile, unless 8 run in all: then the
  answer is `8 running, the total cap is 8` and nothing starts.
- Given ships and runs queued, when a review is queued (`board review`, a move
  into Review, the review sweep), then it goes behind
  the reviews already queued and ahead of every ship and run, answering
  `queued q9, 1st: …` when it is the only review, and starts at the next free
  slot under the same caps; a `--first` ship goes ahead of the other ships only
  (workers-decision-11).
- Given a worker whose only background work is `pr wait` or `pr land` waiting on
  CI, when its turn ends, then its slot is free and a queued start may take it;
  when CI is done, the command asks for the slot back before it prints its
  verdict, ahead of every queued entry, and waits there while both caps are
  full. A worker running tests beside the wait, or running `pr wait` in the
  foreground, keeps its slot, and `pr wait` or `pr land` run by main never asks
  the pool anything. A `pr wait` killed before CI is done, by any signal, frees
  nothing from then on: the worker's other background work holds the slot again
  (workers-decision-11).
- Given fewer than 4 running and nothing queued, when main runs `pane start`,
  then it claims a pane and answers as `pane run` does; `pane run <id>` at the
  cap, with the budget's limit reached, or before a restart's panes are all back
  is refused with the reason the queue gives, and a `next:` line under it
  naming `pane start`, which queues it. Under the cap, `pane run <id>`
  holds its slot from the moment it is asked, so a queued start does not take
  it while a `--worktree` run installs packages.
- Given a ship, a review or a `pane start` that does not start, now or from the
  queue, then `actions/pane/queue.ts` records it in the friction log as
  `start-failed` (docs/friction), but a review no longer needed (`needless`),
  a second start while the first swaps the card's worktree included.
- Given a worker done in a card's worktree, when `pane run --card` or `--in`,
  `board ship` or `board review` asks for that worktree, then the refusal says
  it is idle (done) and names `pane send` to go on with it or `pane release` to
  free it (`worktree-held.ts`).
- Given a worker whose background task finishes just as its turn ends, when the
  task's notification starts its next turn a moment later, then its slot was
  never free and nothing queued started in it (workers-decision-11).
- Given a queued ship whose card is moved into a finished or cancelled column,
  deleted, or moved out of the Ship column its move queued it from, when the
  queue is next looked at, then the entry is dropped and its main told
  `q7 dropped: card … is Done` (`is not on the board`, `left Ship`). Given
  `board ship B --after A`, then B waits, letting later entries go ahead, until A is
  finished or cancelled. Given a card file that does not parse (caught mid-write
  in a board sync), then the queued ship or review waits,
  `the board of api cannot be read`, never dropped; a withdrawal and the refusal of a start still
  read the board.
- Given the manager runs `board ship <id> --project crm` and the ship is queued,
  when it starts, then the manager is told `q7 started: …`, and the manager's
  `pane unqueue q7` withdraws it. Given api's main queued `pane start --project
  crm` and api is closed, then the entry waits until api is open again.
- Given `board review <id>` on a card still in Doing just after its pull request
  opened, with review.autoLoop on, then the review starts and answers so, rather
  than refusing itself as already queued.
- Given main ran `board move <id> Ship` from Todo and the ship is queued as q7, when main runs
  `pane unqueue q7`, then it answers `withdrew q7; card … back in Todo` and the card is in Todo.
  D on q7 in main's workers popup does the same. D on its row in the manager's queues section
  does too, for any project's entry, and main is told `q7 withdrawn by you on the manager`.
- Given a card dragged on the board from Todo into Ship and the ship queued, when main withdraws
  it, then the card is back in Todo, the same as a move made with the command.
- Given `board ship` or `pane start` queued as q12, when q12 starts, then main is
  told `q12 started: "<title>" shipped on <branch> in pane 0:3` (a run says
  `started a Claude screen in 0:3`), and `pane queue q12` answers that same line
  with exit 0; before it starts it answers its place and why it waits, and an id
  this run never queued answers `q12 is gone: …`, never an exit 1
  (`queue.test.ts`). A ship that starts at once answers with its pane the same
  way (`log-entry.test.ts`).
- Given a weekly cap set and the 7-day usage at or over it, when a slot frees,
  then nothing starts and `pane queue` says why; with no limit set, the budget
  never holds the queue.
- Given the usage cap starts holding queued starts, then the main of each
  project with one held is told once, with the budget's verdict line (the usage,
  the cap and what lets it go) and what is held, and the status bar keeps that line; a main whose
  start is queued later while it holds is told then. When it lets go, each main told hears so and
  the bar says it in passing. A worker whose card's review waits behind it ends its done notice's
  row in `review queued behind the usage cap` (`budget-hold.ts`).
- Given a worker whose turn ends on `You've hit your 5-hour limit · resets
  4:40pm (Asia/Tehran)`, when its StopFailure hook runs `session failed`, then
  `pane list`, `pane status`, Alt+W and the pane's frame, main's included,
  say `usage limit until 4:40pm` (the reset in the machine's clock, as a Claude
  screen says it), its main is told once with nothing to answer, however many
  turns the limit ends meanwhile, and it is neither stalled nor interrupted
  while it waits. A reload or a pane rebuilt keeps the words
  (workers-decision-25).
- Given a turn that ends on a `server_error`, or on a `rate_limit` whose
  transcript's last limit line is days old, then no limit is read: only a
  `rate_limit` entry minutes old counts, its own `resetsAt` is the reset, and
  no reset waits past 7 days. One model's limit (`seven_day_opus`) holds its
  pane, not the queue (workers-decision-25).
- Given a worker stopped on the usage limit, when a slot frees before the
  reset, then nothing starts: `pane queue` ends in `held: Claude's usage limit
  is reached until 4:40pm`, a `pane run` is refused with it, and each main with
  a start held is told so in those words, information only, never the usage
  cap's waking line. The hold outlasts the worker being let go of, and the
  queue starts again two minutes past the reset with that worker gone too
  (workers-decision-25). A limit hit on the app's own question holds the queue
  as well, and nothing more: that pane keeps its state, its main is told
  nothing, and it gets no `continue`.
- Given a worker stopped on the usage limit, when the reset is a minute past,
  then the app sends it `continue`, saying a workflow the limit stopped, a
  review loop among them, is resumed from its run id, not started again; the
  bar's words go and the queue starts again. A turn it began meanwhile, the
  CLI's own wait or a prompt you typed, is never typed `continue`; it ends well
  and is forgotten, or on the limit again. One woken too early, a clock ahead,
  is woken again 2, then 4, then 8 minutes later, telling main nothing new
  (workers-decision-25).
- Given a turn that ends on `rate_limit` with no limit line, a server limiting
  requests, then it is logged and not resumed, as before (workers-decision-14).
- Given q1 waiting on its --after card and q2 for a slot in api, when main runs
  `pane queue` or opens the workers popup, then each entry's line ends in its
  own reason, `after "<card title>"` and `waits for a slot: …`, and there is no
  `held:` line: that is only for what holds every entry, the total cap, the
  budget, or a restart's panes not back yet (workers-decision-11). When q1's
  card is Done with api still at its cap, the open popup's q1 row turns to
  `waits for a slot: …` at the next drain, though nothing started.
- Given the app quits with 3 queued, when it starts again, then the 3 are still
  queued in order, and none starts until the panes the restart brings back are
  back and counted.
- Given the pane shell is Windows PowerShell, when main dispatches a task whose
  prompt holds double quotes, then the worker starts with its --settings JSON
  and its prompt exactly as they were written.
- Given a worker's agent stops, when its Stop hook runs
  `session notify <id> done`, then the pane gets a green border and `session list` says `done`.
- Given main dispatched a worker, when the worker's Stop hook runs
  `session notify <id> done --stop-input` with no background task in flight and no wakeup scheduled,
  and main has not read a report from it within 10 seconds, then the main that dispatched it (the
  claimer's main for a pane claimed with `--project`) gets one prompt naming the worker and its
  pane, queued behind its turn if it is busy, and the Claude screen draws it as a status line; a
  card's agent tells its project's main the same way, and a Claude opened by hand tells nobody until
  a main sends it work (workers-decision-1).
- Given a terminal worker, when its Claude stops on a question (its OSC 7501
  status says blocked), then the pane is marked blocked as for a permission
  prompt, which marks the pane and tells main nothing, and its next working
  status takes the mark off, even after an idle. A failed turn (error) is not
  marked: it reads running until the stall sweep tells main. Running and done
  stay the hooks': the status says nothing of a pause's background work, the
  prompt's source or the last message.
- Given a worker waiting on its own background work, when its turn ends with a
  background task in flight or a wakeup scheduled, then main is told nothing,
  and `pane list` says `paused, waiting on 2 background tasks (pnpm dev; pr
  wait 12)`, each task named by its command or else its description, and the
  workers popup the same without `paused, `; its next stop decides again, and a
  pause that lasts 30 minutes is told to main once, unless main read a report
  from it since it last handed it work, or its work is in.
- Given a worker paused only on its own `pr wait` or `pr land`, its checks
  queued or running, when the pause passes 30 minutes, then main is told
  nothing and the pane and its folder still count as at work: the wait's end
  wakes the worker (workers-decision-15). Once the checks are done, a run
  that goes on, as `pr land` does through a conflict, is told 30 minutes later.
- Given main's worker at work, hung on a test that never ends, when no hook of
  its has run for `workers.stallMinutes` (20), then `pane list` and
  `pane status` say `stalled, silent 20 minutes` in place of `running`, the
  workers popup the same on its row (redrawn every minute, its count saying
  `1 stalled`), the manager's Needs you lists it as `agent gone quiet` when it
  works a card, and its main is told once, within a minute, naming it and its pane, which the Claude
  screen draws as a status line. It keeps its pane
  and its slot; the next prompt or tool it finishes makes it `running` again,
  takes back the notice if main has not read it yet, and a later stall is told
  again. A turn you typed into it is not told, and a worker resumed after a
  restart is never stalled until a hook of its runs (workers-decision-13).
- Given main's worker inside a tool call, a check or a wait, when no hook of
  its has run for 30 minutes, then it is stalled as above, `pane list` adds
  `Bash running 31 minutes`, and main's notice says
  `Bash has been running 31 minutes: <its description>` (workers-decision-13).
- Given main's worker a minute into `pnpm test` when the machine sleeps, when
  it wakes 40 minutes later, then the worker is not stalled: the stall check
  ran more than two minutes after the last one, so the time between is not
  counted, and a silence counts awake minutes only; `pane list` read on waking,
  before the next check, counts the same (workers-decision-13).
- Given a worker whose Claude Code's Stop hook input has no `background_tasks`
  or `session_crons`, when its turn ends, then main is told only once it has
  stayed out of `running` for three minutes, as before them
  (workers-decision-1).
- Given a worker that sent main a report, when its turn ends, then main is told nothing more.
- Given a worker whose Stop hook input has `last_assistant_message`, when main
  is told it finished with nothing left running, then the notice is its report:
  it says `has finished its turn with nothing left running.` and ends with the
  message, lines kept; one past 4000 characters keeps its first and last 2000
  with `… N characters cut …` between, and the notice says `pane report <id>`
  prints the whole of it. A pause past its ceiling or a session that ended on
  its own ends `Its last message: ` and 600 on one line, cut the same way.
  `pane report <id>` prints the pane's line from `pane list` and the whole
  message, uncut, kept while the worker works again. When the pane is run
  again, a review's start included, it prints the earlier worker's message
  after `It has not ended a turn since it was started.` until the new one ends
  a turn; a release drops it (workers-decision-1, workers-decision-18,
  workers-decision-21). Once the pane is
  released and not open again, `pane report <id>`, from any project, answers
  `<id> was released at <time> by <session>; <worker>'s last message:` and
  that message (`released-panes.ts`, workers-decision-19).
- Given a worker finished with nothing left running and its notice is still in
  the 10-second settle or held for main's turn, when its pane is released, run
  again or given to a review, then the notice is told at once rather than
  dropped, even when the review's worktree swap killed the worker and its
  pane's death let go of it first (workers-decision-18).
- Given main's worker in a pane, when main is told it stopped, paused or
  stalled, then the notice carries the worker's `pane status` line without its
  report: its id, label, state and folder, and for a card's pane the card,
  branch and open pull request with its CI, asked of the forge before the
  notice is told, `pr unknown` when the forge cannot answer. Main need not run
  `pane list` and `gh pr list` after each one (workers-decision-1).
- Given main's worker in a pane, when you type a prompt into it yourself and its
  turn ends, then main is told nothing of that stop, nor of the turns its own
  background work wakes it for after, until main sends it work with `pane send`
  and that prompt is submitted, however many of either are queued; the first
  prompt a worker was started or resumed on counts as main's
  (workers-decision-1).
- Given a rebuild swapped the command under an app still running the old build,
  when a worker's Stop hook sends its last message, then the old app's refusal
  is answered by sending the notify again without it, and the pane still goes
  green.
- Given main is mid-turn when a worker's report arrives and is folded into that
  turn, when the worker stops seconds later, then main is told nothing: the
  report is heard from main's prompt hook, not the stream.
- Given main is mid-turn when a worker reports and stops, when the notice was
  queued before main reads the report, then the notice is taken back out of
  main's queue.
- Given main is mid-turn when a worker's notice comes due, when that turn read
  the worker's report, then main is told nothing, and when it did not, main is
  told once the turn ends, or, for a turn held open by main's background work,
  once the turn has run 30 minutes; a notice due after that is queued behind the
  turn.
- Given a worker reported and stopped, when main releases it and the notice was
  queued meanwhile, then a finished stop's notice stays queued, since it is the
  report, and only a pause's is taken back; main is told nothing of that worker
  afterwards, nor of a hook it fires late into a new worker at the same number
  (workers-decision-18).
- Given a worker ran Claude Code, when the app restarts, then the pane comes
  back resumed as main's worker with the worker's flags.
- Given a worker that had finished, paused on its own background work or asked
  for a permission, when the app restarts, then `pane list` says so again and
  its main is not told a second time; one whose session ended with the app is
  done, and `pane landed` leaves it open when that turn was yours
  (workers-decision-27, `turns-back.test.ts`).
- Given a terminal worker that finishes while the app is closed, when the app
  starts again, then it is `done` and its main is told, with its last message;
  one that goes on working is `running`, and one whose turn failed is sent
  `continue` (`turns-back.test.ts`; the file it is left in, `hooks-left.test.ts`).
- Given a worker one page's main dispatched into another project's pane, when
  the app restarts and it is done, then the main that dispatched it is told and
  may report on or release it; the pane's own page's main is told only when that
  page is not open (workers-decision-3).
- Given a conversation that last ran on a Claude screen, when it is resumed from
  the drawer, then it opens on a Claude screen carrying that conversation on;
  one that last ran in a terminal opens as Claude Code in the terminal, and one
  the session index has no kind for opens as `pane run` would
  (workers-decision-8).
- Given a project folder called `My API`, when its sessions start, then main is
  `main-my-api` and its workers `my-api-terminal-<n>` (lower-case, every other
  run one hyphen, none at either end, never cut short); a folder name with no
  Latin letters gives `main-project`, and the manager's folder `~/.dashboard`
  gives `main-manager` (manager-decision-2).
- Given the manager's main, when it runs `pane claim --project crm` and `crm` is
  an exact name or aka in `~/.dashboard/projects.yaml`, then a worker opens on
  that project's page (the project opened first if it was closed, its `~`
  expanded) and its id is printed; a word that is not an exact name or aka is
  refused with the projects it could be (workers-decision-2).
- Given a pane claimed with `--project`, when the asker runs it, then it works
  in that project as `<project>-terminal-<n>` and reports to the asker's main;
  any other project but the pane's own is refused it.
- Given a project's main, when it runs `pane start` or `pane claim --project`
  naming another project, or a `board ship`, `review` or move into either on
  another project's board, then it is refused and told to give that
  project's main the task with `message send`, after `project open <name>`
  prints that main's session name; its prompt says so, and that a message from
  another project's main is a task to run and report back on. The manager's
  main, a worker, and a command typed outside the app are not refused
  (`cross-project.ts`, workers-decision-19).
- Given main has work in a repository that is not a project yet, when it
  dispatches it, then its prompt says to run `project add <path> --name <name>`
  and ask that project's main, never a pane on its own page in that repository;
  the manager's main runs `pane start --project <name>`.
- Given main runs a worker, when `pane run` answers, then the line ends with
  `dashboard://pane/<id>`, which the Claude screen draws as a link to the pane;
  `pane claim` still prints the bare id, since main passes it straight to `run`.
- Given a worker in pane 2:3, when `pane send 2:3 "run the tests"` runs, then
  the text is typed into the pane and Enter pressed a moment after, and it
  prints `typed into 2:3`; main's pane and a closed one are refused.
- Given a card's review is starting in pane 2:3 (the worktree swapped, the new
  agent not yet started), when `pane send 2:3` runs, then nothing is typed and
  it is refused with `nothing typed into 2:3: the review of "<title>" is
  replacing its session; send it again in a moment: ...`, which holds whether
  the start goes ahead or stops (a dirty worktree, a refusal), when the pane
  takes text again; a job's result or the browser's question for that pane is
  dropped the same way, never typed into its hidden shell.
- Given an agent in a pane that no main dispatched (a Claude screen you opened,
  a card's agent), when a main runs `pane send` into it, then the text ends with
  the line telling it to end its turn with its report to that main, the pane is that main's worker
  from then on (listed in its workers popup, its stop told to it, releasable by
  it), and text sent to a plain shell, or to Claude Code with no worker hooks
  (one resumed from the drawer), is typed as it is (workers-decision-1).
- Given a worker running on sonnet, when main runs `pane model <id> opus`, then a
  Claude screen's session switches as its own `/model opus` would and it prints
  `<id> runs on opus now`, a terminal worker is typed `/model opus` on its own
  line, and `pane list` says `running on opus` from then on; a model a screen's
  session does not offer, or for a terminal worker one the project main's session
  does not offer, is refused with the ones it does; under a main in a terminal the
  name is typed unchecked and `pane list` names no model (workers-decision-23).
- Given a worker in a terminal, when main runs `pane send <id> "/model opus"`
  (or `/effort`, `/fast`), then it is typed as it is, with no report asked and
  the worker not counted at work; sent to a screen, it is refused and names
  `pane model` (workers-decision-23).
- Given a card is shipped or its review loop starts, when its agent starts, then
  it is told to end its turn with its report to its project's main, and its stop
  is told to that main as a worker's is, carrying that report.
- Given merging is off for the project, when a review worker finishes, then its
  report to main names the loop's rounds, what each fixed, what is still open
  and the CI state, and whether any round changed what the card asked for or
  its design, and the merge is the user's (ship-decision-1).
- Given a worker's report says its review loop changed what the card asked
  for, or its design (the review prompt asks it to say so), when main is asked
  to land it, then main asks the user first instead of relaying the change.
- Given a worker reports a pull request a review will start on, when its turn
  ends, then the app tells main when the review starts, or once what holds it
  when a start is coming (none is with review.autoLoop off, nor by itself
  on a branch an agent in the sandbox worked on), and main's system prompt tells it never to poll
  for a start (ship README).
- Given a worker main handed work in a worktree on branch `fix-it`, when
  main's `pr land 12` merges that branch, then the app releases the pane through
  pane.release, the status bar says `Closed pane 2:3: fix-it merged`, and a
  line before the verdict says `released 2:3`; with `--keep` nothing is asked.
- Given a worker in a card's worktree, when main moves the card into a finished
  or cancelled column with the board command or its MCP tool, then the pane is
  released the same way, the status bar says `Closed pane 2:3: card finished`,
  and the move's output ends `released 2:3`.
- Given a review pane's own `pr land`, or a worker moving its own card into
  Done, when the app is asked `pane landed`, then the pane the command ran in
  (`--from`, its `DASHBOARD_PANE`) is never released: it is waiting on that
  answer, and main releases it with `pane finish` after its report.
- Given a worker in a card's worktree, when the app sees the card's pull request merge, by whatever
  hand, then the pane is released the same way and by the same rules (board-decision-28), but one
  with background work running is kept: it may be its own `pr land` (`session-landed.test.ts`).
- Given a worker main finished that way, when it has the keyboard, is blocked
  on a question, is mid-turn, you typed into it since main last sent it work,
  or no main ever handed it work, then it stays open and the line says why:
  `kept 2:3: it has the keyboard`. One only paused on its own background work
  is released: its work is in.
- Given a worker whose card is finished or cancelled, or one `pane landed` kept,
  when its turn has ended, then `pane list` says
  `done, work in: pane finish 2:3` until main sends it work. Nothing closes a
  pane on a timer.
- Given a worker whose card is finished or cancelled, or whose worktree's
  branch's pull request (the open one if any, else the newest, as the follow
  reads it) merged before the follow moved its card, when main runs
  `pane finish <id>`, then the pane is released as `pane release` would, the board read off
  the disk, so a `board move <id> Done` the moment before counts; otherwise it
  is refused saying the work is not in and the pane stays open. A worker in the
  project's own checkout is finished only by its card. A worktree already
  removed by the merge is released without asking git.
- Given main is asked to work a card, when it reads its prompt and
  `pane --help`, then both send it to `board ship <id>`, which makes the worktree, the pane and the
  agent; there is no pane verb for it.
- Given a plain terminal outside every project, when
  `dashboard pane claim --project crm` runs, then a worker opens on crm's page and reports to crm's
  main; `pane run`, `send` and `release` there act on the project their pane id names, and
  `pane unqueue q7`, whose queue id names no pane, is refused for the folder.
- Given several open projects, when `pane list --all` runs, then every open
  page's panes are listed, the manager's first, each line led by its project's
  name.
- Given three workers that ended turns, when `pane list --reports` runs, then
  each pane's line ends with a fifth column, 200 characters of its worker's
  last message on one line, its first and last 100 when longer, empty for a
  pane that has said nothing;
  `pane report <id>` still prints the whole kept message.
- Given workers on cards and open pull requests, when `pane status` (the
  `pane_status` tool) runs, then each pane's line is `pane list --reports`'s
  with its card's id, column and title, its branch, and its open pull request
  with its CI state (`passed` when every check passed or skipped, one at
  least passing, but the glyph has nothing to say: waiting on a review, or
  it cannot merge; command-decision-14) before the
  report, then the open pull requests no pane holds follow, all from one
  `gh pr list` (or `glab mr list`); a forge that cannot answer leaves the
  panes printed, a card pane's pull request `pr unknown`, and says why. It is
  let through across builds of one major version, as list is
  (workers-decision-4).
- Given main dispatches a worker or a card is shipped, when its Claude starts,
  then it starts with `--session-id` the app chose and the app's session index
  has its row first (drawer-decision-1).
- Given a worker's session has used the prompt cache, when the workers popup
  (Alt+W) is drawn, then the worker's row says `warm 42m` or `cold` for its own
  session, from the usage sweep (chat-decision-12).
- Given a throwaway worktree with uncommitted work or commits no remote has,
  when the worker is released, then the worktree is kept and the reply says why;
  one with neither is removed, pull request or not, never pushed or not. A change or commit of
  `.dashboard/board/` alone is neither once origin's default branch holds it; one origin never
  held, or a fetch that fails, keeps it and the reply names the files (ship-decision-7,
  `finished-work.test.ts`).
- Given a throwaway worktree whose pull request squash-merged at its HEAD and whose remote branch
  is gone, when the worker is released, then the worktree is removed, not kept for commits on no
  remote (`finished-work.test.ts`).
- Given a throwaway worktree, when its pane is closed by hand or with its
  project instead of released, then it is let go of as release would, and the
  log says `pane 2:3 closed: removed <folder>` or why it was kept.
- Given a full cap and a queued `pane start --worktree`, when a release frees the pane and its
  scopes take seconds to stop, then the queued worker starts at the freed number with a worktree of
  its own, and the release removes only the released worker's.
- Given throwaway worktrees left on disk at a restart, when the launch's panes
  are back, then each one a pane stands in is that pane's again, each other one
  with nothing to lose is removed, and one log line says what was removed and
  what was kept, and why. A pane counts as standing in one when its folder is
  inside it in real paths, so a project opened through a symlink still holds
  its throwaways.
- Given 2:1 in a throwaway worktree of the project, when `pane start --worktree "fix the avatar"`
  starts 2:2, then the reply ends `(others in worktrees: 2:1 (<its task>); told to pull before it
  pushes and name the commit it pushed)`, with `done` beside the task once 2:1's hooks said done,
  and 2:2's prompt ends with the same names: on a project without pull requests every worker pushes
  to the same base. Every `--worktree` worker, 2:1 too with nobody beside it, is asked to pull
  before it pushes and tell main the commit it pushed, since a later one may push to that base. A
  worker still making its worktree is not named yet.
- Given the same with `--agent`, then the worker is asked to leave the base to main and name its
  branch and last commit, and the reply says so: the sandbox lets it push only to its own branch
  (sandbox-decision-11), so a commit of its own on the base would never come.
- Given `pane start --name "cache study" "research the cache"`, when it starts in 2:2, then 2:2's
  bar, the status bar and `pane list` call it `cache study · terminal 3`; with no `--name` it is
  `research the cache`, and with `--card` the card's title. A queued start keeps its `--name`.
- Given a merge request's branch `fix-login` on the project's remote, when `pane start --worktree
  --from fix-login "review it"` runs, then the app fetches the base's remote, makes a throwaway at
  `git worktree add <folder> fix-login` (a local branch tracking the remote's, or the local one
  there already, brought up to its remote; one that has diverged is kept, with a warning),
  installs or runs the project's `worktreeSetup`, and removes it with its pane as any throwaway.
  `--from gitlab/fix-login`, a tag or a commit stands detached at it. `--from` with no `--worktree`
  is refused, and a ref git cannot read fails the run with git's own line.
- Given marking a new throwaway fails (a full disk), when `pane run --worktree`
  runs, then the worker starts anyway and the reply says a restart will not
  sweep that folder.
- Given fetching the base fails (an SSH key lost for a moment), when `pane run
  --worktree` runs, then it fetches once more a second later (not for a branch
  the remote does not have); if that fails too, the worktree
  is cut from the remote-tracking ref as the last fetch left it, and the reply
  and the log warn that it may be stale.
- Given a throwaway worktree a merge already removed
  (`gh pr merge --delete-branch` takes the branch's worktree with it), when the worker is released,
  then the pane closes and the reply says `released 2:3; <folder> was already removed`, not
  `session release failed: spawn git ENOENT`; a folder deleted by hand is pruned from git too, so
  its branch can be checked out again; a prune that fails (the project folder gone as well) is named
  in the reply, and the release still stands.
- Given main runs `pane run <id> "<prompt>"` (with `--card` or `--worktree` or
  neither), when the worker starts, then the pane shows a Claude screen instead
  of its terminal, in the same folder, in auto mode, named and indexed as a
  terminal worker is, with the prompt as its first message; `--screen` is still
  accepted and changes nothing (workers-decision-5).
- Given main keeps its own worktree of the project's repository on a branch, at
  `../api-mr174`, when it runs `pane run <id> --in ../api-mr174 "<prompt>"`,
  then the worker starts there as any `pane run` worker does (a Claude screen,
  or `--terminal`, with the worker settings, the report to main, its scope and
  the close once its branch merged), the path read from the folder the command
  ran in; `pane release` closes the pane and leaves the folder, which nothing
  made. A folder that is not there, or is neither inside the project nor in
  `git worktree list` from it, is refused saying so, and `--in` with `--card` or `--worktree` is
  refused. A worktree another pane's agent is at work in is refused, naming that pane, since two
  agents in one worktree write over each other's work, and `--card` is refused the same way for a
  card's worktree an `--in` worker is in; the project's own checkout is not, since main stands
  there, nor is an agent in a worktree nested below the one asked for. Both are the ship's
  question, `agentAtWorkIn` in `src/main/panes/agent-in-worktree.ts`, asked of every open worker
  on real paths, so a worker opened through a symlink is in the worktree git names by its real
  path. A worktree nested in the
  checkout (`.claude/worktrees/<name>`, a folder whose `.git` file points into a repository's
  `.git/worktrees/`, which a submodule's does not) is its own worktree, so its worker closes once
  its branch merged, after a restart too, or once the worktree is gone. The main checkout is offered
  too when the project was opened at a linked worktree. A worker outside the project's folder and
  its worktree folders (projects-decision-3), like `../api-mr174`, is not counted in the project's
  token totals on the manager, only in its pane's own figure.
- Given a pane with a shell and no agent, when main runs `pane send` with text
  whose command starts Claude Code (`claude ...`, by name or path, also after
  `&&`, `;` or `|`, or inside `sh -c`, `powershell -Command`, `pwsh -c`,
  `cmd /c` or `find -exec`), then the send is refused, nothing is
  typed, and the refusal points at `pane run` with `--card`, `--worktree` or
  `--in`, since Claude typed into a pane gets none of the worker settings and
  never reports to main. The same text sent to a pane with an agent in it, or
  with a program in its foreground (a Claude opened by hand, nvim, a REPL), is
  input and goes in as it is. A program that does not read its input, `npm test`
  or `make`, leaves the text for the shell to run once it exits, and the send is
  not refused.
- Given main runs `pane run <id> --terminal "<prompt>"`, when the worker starts,
  then it is Claude Code in the pane's terminal, as every worker was before
  screens were the default; `--terminal` with `--screen` is refused
  (workers-decision-5).
- Given main runs `pane start --model opus --effort high "<prompt>"` (or `pane run`, or `board ship
  <id>` with the same flags, or the `pane_start`, `pane_run` and `board_ship` tools' parameters),
  when the worker starts, then a terminal worker's `claude` gets `--model opus --effort high`, a
  Claude screen starts on them and its foot shows them, and `pane list` and `pane status` say
  `running on opus`. Left out, they are settings `workers.model` and `workers.effort`, else Claude
  Code's own; a review's agent is started on those defaults too, and the review loop's own agents
  keep what their workflow gives them. `--mode` is auto when left out; `default` or `plan` is taken,
  and each call that would ask a person is refused instead (workers-decision-12).
  `bypassPermissions` is refused: no start hands a worker a mode looser than auto. An effort or mode
  outside the set is refused, naming the ones there are; a model's name is passed on as typed. A
  queued start keeps them until it starts, and a worker resumed after a restart, in a terminal or on
  a screen, starts on them again (the session index keeps them by conversation, the records
  by screen). A conversation resumed from the drawer does too; one opened by hand keeps its own
  mode. A pane closed for good forgets its model, so a shell later opened there names none.
- Given `dashboard workers --every-model fable` (settings `workers.everyModel`), when main starts a
  worker, ships a card, a review round starts or a worker is resumed, then it runs on fable, a
  typed `--model` too, and `pane list` says `running on fable`; each subagent it starts runs on
  fable as well, built-in Explore and Plan, an Agent call's `model` and an agent's own `model:`
  included. The next start takes the change with no restart; one already running keeps its model.
  `--every-model none` clears it, and each stage starts on its own default again: a review loop's
  agents on what its workflow pins. A worker started under it resumes on it; `pane model` switches
  one. A Claude you open by hand keeps Claude Code's own model. A
  typed skill or command whose frontmatter names a model still runs that turn on it. The override
  costs more by design: Fable is about twice Opus on input, output and cache writes, so a week of
  review-loop agents all on Fable costs about twice as much (workers-decision-22).
- Given Dashboard on Windows, which has no screen host, when main runs a plain
  `pane run`, then the worker is Claude Code in the terminal, so an app quit
  does not end its turn; `--screen` asks for a screen there, and main's dispatch
  usage says so (workers-decision-5).
- Given a worker on a Claude screen, when its turn ends, then its own Stop hook,
  called in the app rather than through `session notify`, reports done with what
  it still waits on, and main is told exactly as for a terminal worker; a turn
  you interrupt, or a session that ends, counts as over for the review sweep
  without telling main, unless it ended with an error while at work (a refused
  or failed start among them, and a worker blocked on a question or paused on
  background work), when main is told within the report settle that
  it stopped, with the error, which names the kernel's out-of-memory kill when
  that was it (docs/processes, Out of memory); a terminal worker whose Claude
  dies at work of anything (a crash, a signal, `/exit`, its pane host lost) is
  told the same way, the notice naming the kernel's kill, its exit code or
  the signal that killed it, `pane host lost: <why>` or `could not start:
  <why>`, then the last lines its pane printed, capped so the cause always
  fits the notice (`dead-agent.ts`); a question it asks (only on a Claude Code before
  2.1.319, workers-decision-12) marks the pane blocked until answered, and
  arriving in the screen clears the pane's bell.
- Given a worker on a Claude screen, when a ship, the review sweep, the command
  screen or a project close picks or checks a pane, then that pane reads as
  running an agent, and the drawer and main's /resume refuse its conversation as
  running in that pane.
- Given main's worker on a Claude screen, when /clear, /resume, /branch or
  /rewind is typed in it, then each is refused with a notice that the worker
  stays on the conversation it was started on; /rename and Ctrl+R act on the
  worker's own conversation, not main's.
- Given a worker on a Claude screen, when `pane send` names its pane, then the
  text goes in as its next prompt rather than into the hidden shell;
  `pane release` closes the pane and ends the session.
- Given a worker on a Claude screen, when it runs a command, then it is decided
  as a terminal worker's: allow rules first, then auto mode, and a call it
  blocks is refused (workers-decision-5).
- Given a worker, on a screen or in a terminal, when a call would wait on a
  permission prompt, then it is denied at once, the worker is told and its turn
  goes on, so the refusal is in its report rather than the pane sitting on a
  prompt holding a slot; main's own calls still ask (workers-decision-12).
- Given a worker with a question for you, when it asks, then the question is
  denied the same way and the worker reports it to main (workers-decision-12).
- Given a worker paused an hour on CI with a long conversation, when it wakes,
  then it has its whole conversation, never an idle compaction's summary; main
  keeps Claude Code's default (workers-decision-12).
- Given a TypeScript project, when main dispatches a worker, then the worker
  runs no tsserver of its own, and finds its type errors through the typecheck
  job; main and a claude you start by hand keep theirs, and
  `workers.languageServers` gives workers theirs back (workers-decision-17).
- Given main dispatches a worker, when it starts, then it has no claude.ai
  connector (Figma, Claude Docs), no skill synced from claude.ai but
  `chrome-browser`, which goes with Claude in Chrome, and neither the
  Playwright nor the product-tracking plugin, while its own skills,
  codegraph, the dashboard server and Claude in Chrome on a screen stay; main
  and a claude you start by hand keep them all, and `workers.extras` gives
  workers them back (workers-decision-20).
- Given a machine whose `~/.claude/settings.json` names no rule for the app's
  commands, when main or a worker runs `node "$DASHBOARD_COMMAND" pane …`,
  `session …` or `node "$DASHBOARD_BOARD" …`, then it runs without a question:
  the app starts every session with those rules allowed (workers-decision-9).
- Given a worker on a Claude screen, when the app restarts, then its pane comes
  back as a Claude screen on the same conversation once its project opens (the
  manager's once the pane host is back), as main's worker and, for a card's
  worker, named on the card's record again.
- Given a worker on a Claude screen in the middle of a turn, when the app quits
  or restarts, then its Claude keeps working in the screen host, as a terminal
  worker's does in the pane host; once its project opens again the screen takes
  the session back up, counted working while the turn goes on, any question it
  asked meanwhile is shown, and a turn that ended while the app was away reports
  done to main then (workers-decision-6).
- Given a project's terminals view, when you press the New Claude key or choose
  New Claude under the + button, then a new worker pane opens as a Claude screen
  in the project's folder, empty, starting no session until you send the first
  prompt, and the keyboard goes to its box (workers-decision-7).
- Given a Claude screen opened by hand, when its turn ends, then its pane goes
  green and main is told nothing; `pane release` and a `pane run` into it are
  refused as for any pane running an agent that is not main's worker, until a
  main sends it work.
- Given a Claude screen opened by hand, when /clear, /resume, /branch or /rewind
  is typed in it, then each acts on its own conversation as on main's, never
  touching main's; a /resume of the conversation main is on is refused as still
  running in main, and a /rewind of the conversation goes on in a copy cut at
  the prompt.
- Given Dashboard off Windows, when a card is shipped or its review loop starts,
  then its agent is a Claude screen in the pane, as a plain `pane run`'s is; on
  Windows it is Claude Code in the terminal (`dispatch.test.ts`).
- Given a card's agent or main's worker in a terminal, when the app restarts,
  then it comes back in the terminal on its conversation; one on a Claude screen
  comes back as a screen.
- Given a Claude of yours in a terminal, when the app restarts, then it comes
  back as the pane's process on its conversation, started by pane.dispatch like
  every other agent; exiting it leaves an exited pane, and Enter gives a shell
  (actions-decision-5).
- Given a Claude screen opened by hand, when the app restarts, then it comes
  back as a Claude screen on the conversation it was last on, in the screen host
  off Windows as a worker screen is, and still not main's worker.
- Given the screen host is not running (Windows, a machine restart, a socket
  that would not open), when the app restarts, then the worker screen's turn
  ended with the app; its conversation carries on from the next prompt, or
  starts fresh under its id if the session never wrote it.
- Given the screen host was killed (earlyoom, the OOM killer) while its workers
  were mid-turn, when a worker's pane starts its session again, then the
  sessions the dead host left running are killed first and the worker carries on
  in one session, never two (workers-decision-6).
- Given a screen host that answers but will not take the app (another Dashboard
  holding it, or too slow to say what it kept), when a worker screen starts,
  then it is refused on the screen rather than run a second time in the app,
  main is told the worker stopped, and the next prompt tries again
  (workers-decision-6).
- Given a worker screen that already sent main its report, when the screen host
  dies under it, then main is told nothing more about that worker.
- Given a pane already running a worker screen, when pane.dispatch starts
  another screen there, then the first one's session is stopped before the new
  one starts.
- Given a worker or a main whose turn ends on a dropped connection, a timeout
  or an API at capacity, when its StopFailure hook runs `session failed`,
  then the app sends it `continue` after 1, 2, 5 and 10 minutes, a main's
  worker on main's turn as `pane send` would, main into its queue and any other
  pane the bare text, logging each try; one more failure tells the pane's main
  the app gave up, and main stays given up until a failure comes more than 30
  minutes after the last. A prompt in between, or a stop of main's session you
  asked for, calls the wait off, and an auth, billing or request error is
  logged, never resumed (workers-decision-14).
- Given a worker on the app's own question about the tabs it holds, when that
  turn ends on a dropped connection, then the app logs it and sends nothing:
  the worker's report stays the one from its turn before (workers-decision-14).
- Given a Claude screen opened by hand, or a turn you typed into a main's
  worker, when its turn ends on a dropped connection, then the app's
  `continue` carries no report line and hands the pane to no main
  (workers-decision-14).
- Given a shell kept through a restart that moved its project's page, when its
  Stop or StopFailure hook sends the id it was spawned with, then the app marks
  or resumes the pane that id is now, read off the project the pane was spawned
  in (workers-decision-14).
- Given a worker, a Claude screen or a main mid-turn, when no hook of its has
  run for 15 minutes and no tool call of its is running, and it is not paused
  on a background agent, a Monitor or a workflow, which the CLI holds mid-turn
  (workers-decision-1), then the app
  interrupts the turn as Escape would (an agent of the runner's by its cancel)
  and resumes it as a turn that ended on an API error: `continue` a minute
  later, the tries and the notice to main as above, the error logged as `unanswered`. What an agent
  of the runner's still says before the stopped turn ends does not call that off, but a turn that
  ends by itself after all does, and main gets its report. An interrupt
  that does not take is not sent again; the stall's notice tells main at 20 minutes. A turn you
  stopped with Escape, which its pane's status or the screen's result says is over, is neither
  interrupted nor called stalled until its next hook (workers-decision-16).
- Given a worker or a main paused on background shell or monitor tasks, when two sweeps a
  minute apart find no shell of its session left, then it is sent, once per
  pause, that their process is gone and to read their output. A main's pause
  goes when its session stops (workers-decision-16).
- Given a worker or a main paused for an hour on a workflow task, when the workflow run
  its session wrote last has written nothing for 60 minutes, then it is sent,
  once per pause, to stop it with TaskStop and run it again with
  `resumeFromRunId` and the run's id (workers-decision-16).

- Given main on the runner and a card with no worktree, when it runs
  `pane start --card <id> "<task>"`, then a worktree is made, nothing is installed in it, the card
  is in Doing, and the agent works in the sandbox.
- Given that worker, when it writes in the project's own folder, then it is refused by the system.
- Given that card's pull request open and `review.autoLoop` on, then the card goes to Review, no
  review starts, and main and the card are told once why and how to start it
  (`review-flow-sandboxed.test.ts`).
- Given that card, when the person moves it into Review or runs `dashboard board review <id>`, then
  its review starts as any other's; when an agent of the runner runs that, or its main `board move
  <id> Review`, then it is refused (`ship.test.ts`, `agent-rights.test.ts`). A worker's own `board
  move` writes only its worktree's board, and starts nothing.

## Open questions

- Worker numbers stay put while others close and a new one takes the lowest
  number free, so it can appear mid-list (workers-decision-1).
- A plain shell worker does not come back after a restart.
