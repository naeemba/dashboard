# Performance: history

One section per profiling run, newest first. Each finding gives the measured
number, where in the code, what you notice, and a fix sized small, medium or
large. Findings are ranked by what you notice. Commands are in
[README.md](README.md).

## 2026-12-31: a chat's update no longer lays the window out by itself

In an hour's recording of the installed app, three quarters of the window's script time was a chat's
delayed paint, which wrote and then read the log's size. `measure.mjs updates`: four agents writing
beside a main that gets a long reply and task progress, 30 s, the two builds in turns, three runs of
each, on 16 threads at a load of 1 to 8. Median, with the range:

| | Before | After |
|---|---|---|
| A delayed paint, mean | 1.1 ms (1.0-1.2) | 0.16 ms (0.16-0.16) |
| The slowest 1 in 10 | 3.5 ms (2.2-3.6) | 0.4 ms (0.4-0.4) |
| Layouts, whole window | 6,317 (6,313-6,329) | 1,965 (1,960-1,975) |
| Time in layout, whole window | 16.7% (14.5-17.1) | 7.0% (6.5-7.1) |
| Time in style, whole window | 10.0% (8.8-10.2) | 12.8% (11.6-13.0) |
| The window's thread, all work | 52.4% (46.0-53.4) | 43.0% (40.4-43.8) |
| Strip rows put on the page | 300 | 0 |

A delayed paint is its 80 ms timer and the frame it asks for, as the old build painted in the
timer itself. Measured that way again on 2027-01-01, three runs of each on the same demo: mean
0.94 ms (0.76-0.95) before and 0.14 ms (0.11-0.20) after, the slowest 1 in 10 at 2.3 ms (1.9-2.4)
before and 0.3 ms (0.2-0.4) after.

- **Read once a frame.** A log's size is read after the frame's layout, or in a scroll event, and
  whatever grows it writes in an animation frame (`chat-log-view.ts`). This took two thirds of the
  layouts away, but only about an eighth of the layout time: what is left is laid out once a frame.
- **The log's size does not follow its entries** (`contain: size` in `chat.css`). The browser
  measured every entry of a conversation again at each streamed line. This halved the layout time
  that was left, and style time rose with it.
- **The browser's page was placed again at each paint**: the chats write `hidden` on what is hidden
  already, and each such write had the window lay itself out (`hasShownOrHidden`).
- **A strip's row is written to, not replaced** (`chat-strip-rows.ts`).

## 2026-12-31: bringing the checkout up holds nothing for long

`updateCheckout` was one blocking step (board-decision-40). `checkout-sync.mjs`, 860 cards, 40 of
them changed on the remote and one in the checkout, the two builds in turns, six updates a run, on
16 threads with other work running:

| Longest hold | Before | After |
|---|---|---|
| Quietest run of each (load 6 to 28) | 84-130 ms | 29-39 ms |
| Busiest run of each (load about 50 to 70) | 419-679 ms | 91-203 ms |

- The whole update takes longer, about 0.19 s against 0.11 s in the quietest runs, with the app
  answering in between.
- **On a machine with more work than threads a step still passes 50 ms**, as the thread waits its
  turn.

## 2026-12-30: sending one changed card parses one card

A 50-minute recording of the installed app had main held for 0.3 to 0.4 s on each board sync, as
every card was parsed again in the sync's scratch folder. A card known from any folder is now reused
(board-decision-37). Measured with `syncBoard` in a test process, a comment on one card of this
repository's board (863 cards), against a bare repository on the same disk: four runs of each build
in turns, nine syncs a run, at a load of 18 to 27 on 16 threads. Median, with the range:

| Every sync but a run's first | Before | After |
|---|---|---|
| Card files parsed | 864 | 1 |
| Cards turned into pages | 863 | 1 |
| Longest hold | 138 ms (113-228) | 99 ms (63-173) |
| All holds over 20 ms, added up | 388 ms (300-631) | 216 ms (121-366) |
| The whole sync | 545 ms (446-827) | 372 ms (271-558) |

- **The first sync after a launch gains less**: it parses 1 card but still makes all 863 pages. Its
  holds came to 353 ms against 459, and its longest was no shorter (185 ms against 161, four runs).
- What is left was not profiled. Each sync still reads every card file of the scratch folder.
## 2026-12-30: main starts fewer programs, and none holds the window

A 20-minute recording of the installed app had 12% of main's work in starting programs, with single
starts of 0.25 to 0.4 s. It did not say who asked. `measure.mjs starts` does: the day demo, four
cards moved to Ship on each of two projects, the manager on screen, main made 300 MB bigger, 120 s.
Same machine, the two builds in turns, at a load of 27 to 39 from other work, so read the times as
rough and the counts as exact.

| | Before | After |
|---|---|---|
| Programs started | 564, 564 | 232, 232 |
| Longest one start held main | 33, 58 ms | 3, 3 ms |
| Median | 13.6, 5.8 ms | 0.1, 0.1 ms |
| Main held by starts, together | 7.8, 5.9 s | 0.05, 0.05 s |
| Main's longest hold, whatever the cause | 995, 1,036 ms | 186, 145 ms |

- **Who asked, before.** 370 of the 564 were the same five git calls, asking which forge a project
  is on: 340 for the pull request sweep, once for every followed card every minute, and 30 for the
  leftover sweep. 60 listed worktrees, 40 of them for the manager's scan. 70 were the sweep's
  `gh pr list`, one a card, and 20 its git name.
- **Dropped.** The sweep keeps a project's forge and git name for ten minutes. The scan asks nothing
  about a repository that has no worktrees.
- **Moved.** With only that, 232 starts still held main for a median of 10.6 ms, 35 ms at most and
  2.5 s together, so they now start from a helper process (app-decision-6). It is one more process,
  about 115 MB RSS, most of it shared with the app's others.
- **Not covered.** The 0.25 to 0.4 s were not reproduced: the demo's worst was 58 ms. The installed
  app has to be recorded again to see them gone. What still starts in main is in app-decision-6; the
  board sync's fast-forward is the one that recurs. Its git calls block main and were not in this
  window.
## 2026-12-30: the review sweep, part of finding 3 of the second review, fixed

The sweep reads one card's file in a worktree, and a project's board only when its folder changed
(board-decision-36). Counted from inside the app's own `reviewSweep`, with no instance: four cards
standing still in two projects, six copies of this repository's board (861 cards), 40 sweeps after
the first. Five runs of each build in turns, at a load of 17 to 27 on 16 threads, so read the times
as rough; the counts do not depend on it.

| One sweep with nothing changed | Before | After |
|---|---|---|
| Files and folders asked for their stamp | 5,166 | 18 |
| Files read | 18 | 4 |
| Folders listed | 36 | 26 |
| Time, median of the five runs (each run) | 37 ms (29, 36, 37, 41, 42) | 3 ms (2, 2, 3, 4, 7) |

- What is left is mostly listing the worktrees' card folders to find the one file.
- The installed app was not measured again: it needs a rebuild and a restart.

## 2026-12-30: finding 4 of the second review, fixed

A conversation is read when its screen is first shown, and only its end (chat-decision-25). Same
machine, the day demo with eight conversations of 60 to 330 MB, eight launches of each build in
turns, at a load of 5 to 50 from other work: the memory held through that, the times did not, so
read them as rough.

| | Before | After |
|---|---|---|
| Main, private, 17 s after launch | 686–780 MB, once 320 | 168–242 MB |
| Main's highest | 686–780 MB | 168–243 MB |
| Main, 37 s after launch | 93–94 MB | 93–96 MB |
| Renderer, after visiting five projects | 171–176 MB | 116–163 MB |
| Launch to the long conversation on screen, median (best) | 3.3 s (2.2) | 2.7 s (1.5) |
| First visit to another project, to its conversation drawn, median (worst) | 24 ms (198) | 101 ms (256) |

- The last row is what it costs: the conversation used to be drawn before you came to it, and is now
  read as you arrive.
- **The memory in finding 4 was not all conversations.** The demo starts with no saved token counts,
  so the usage sweep reads every staged log from nothing, on a thread of main's: with no
  conversation at all main then reached 1.2 GB. These runs had it off,
  `{"features":{"usage":false}}` in the demo's `home/.config/dashboard/settings.json`. The installed
  app keeps its counts and reads only what is new.
- The SDK already read a conversation only back to its last compaction. What was heavy was a long
  stretch since: 12 to 26 MB of messages, and up to 270 MB of memory to read one.
- The pages put together were the SDK's own whole read, message for message, on all 1,899
  conversations over 300 KB on this machine whose folder could be told.

## 2026-12-30: second review (v3, commit 512ed60db)

Linux, i7-11800H (16 threads), headless weston, `.vite/` build, a model scripted on the same
machine. Every timing here started at a load below 4 on a machine in use, with no process killed for
memory during it; two builds were taken in turns. Counts and profiles marked "busy" were taken under
a higher load. Two demos: the five projects of the first review, all with this repository's board of
852 cards, and a "day" of ten projects, two with that board and eight with 40 cards, eight of them
on a real conversation of over 20 MB. The commands are in [README.md](README.md#reproduce).

### What a person notices, in order

1. **Main re-reads whole boards, and the window waits for it.**
   - Measured, the day demo: arriving on the manager 6 s after leaving it takes 88–528 ms to the
     next frame over eight presses, and each time main was held for that long less 10–20 ms: 507 ms
     held, 528 ms to the frame. Where main is not held the same key takes 24–40 ms. The renderer's
     own work is 4–6 ms.
   - The cliff: a parsed board is kept for the 8 folders used last (`FOLDERS_KEPT`). With 8 folders
     of this board one round of reads takes 95 ms. With 9 it takes **809 ms**, as each read then
     throws out the one needed next, and with 16 it takes 1,454 ms.
   - Two things read them in rounds. The manager asks for every open project's board when its last
     read is over 5 s old. The review sweep reads, every 5 s, the board of each project with a card
     in flight and the board in each such card's worktree. So ten projects, or two projects with
     seven cards waiting, are past the limit.
   - You notice: a switch that is instant one time and hangs for half a second or more the next,
     whenever it falls in a round. Under load it was up to 2.2 s (busy).
   - This is the likeliest reason main uses about 14% of a core in the running app, against 2.2% in
     [November](../research/rust-or-tauri-rewrite.md): a round of 9 such folders every 5 s is 16%.
     Both are the running app's processor time over about 21 hours up, the first read with `ps`, the
     second from `/proc`, which count the same. It is not proven, as no measurement here touches the
     running app.
   - Where: `src/main/board/board-files.ts:105`, `src/main/ship/review-flow.ts` (`run`,
     `finishedIn`), `src/renderer/manager/manager-reads.ts` (`BOARD_STALE_MS`).
   - Fix (small): keep every folder in use, an open project's or a recorded worktree's, not a
     number.
2. **The same reads slow the launch.**
   - Measured, five projects: all open at 1.36–1.39 s after launch, against 0.64–0.66 s in v2.41.1.
     The first long conversation is drawn at 1.74–1.76 s, against 0.91–0.97 s.
   - Of the 715 ms main spends opening the five, 693 ms is reading and parsing their boards (busy).
   - Where: `src/main/app/project-files-ipc.ts` (`watchProjectBoard`), so that a card moved before
     the board is first opened gets into the log.
   - Fix (medium): open the project first and read its board after, one at a time. Or keep the
     parsed cards on disk by file time, which makes the first read of any board cheap.
3. **Even within the limit, a sweep reads every card file again.**
   - Measured: with four cards standing still in two projects, main reads 10,362 files in 11 s and
     is held for up to 136 ms every 5 s, with nothing on screen changing. One comment on a card sets
     off 7,767 file reads in 5 s (busy).
   - You notice: a key now and then a tenth of a second late.
   - Where: `readBoardFolder` in `board-files.ts` compares by text, so it must read all of it.
   - Fix (medium): in the sweep, read a worktree's one card and not its board. Then have the folder
     watch say when a board has to be read at all.
4. **At launch main reads the whole conversation of every open project.**
   - Measured, the day demo with eight conversations of 48–210 MB, four launches (busy): main holds
     504–804 MB private about 17 s after launch, and 102–207 MB some 20 s later. The small demo has
     main at 336 MB private, against 201 MB in v2.41.1.
   - A big main also makes each start of a program slower, as main is held while it starts: a median
     of 3.5 ms with main at 239 MB, 15 ms at 946 MB and 30 ms at 1,015 MB. These three sizes are
     RSS, which reads higher: one launch above had 713 MB RSS and 504 MB private. The first 11 s on
     the manager start 32 programs, which held main for 0.5–1.2 s in all.
   - Where: `chat.open()` in `src/renderer/app/page.ts`, through `chat:read` in
     `src/main/chat/chat-channels.ts`. Only the Claude process waits until its screen is shown.
   - Fix (medium): read a conversation when its screen is first shown, and only its end.
5. **The manager starts a program for each project and each worktree on every scan.**
   - Measured, ten projects and seven worktrees, 90 s on the manager: 17 programs a scan, a `git
     worktree list` for each project and a `git status` for each worktree. A scan came every 32–33 s
     with nothing happening, and can come every 15 s when the list is drawn more often.
   - The first visit starts more, 32 in 11 s with ten worktrees: it also runs a `du` for each, which
     is not run again for five minutes (`SIZE_STALE_MS`).
   - Where: `DIRTY_STALE_MS` in `manager-reads.ts`, `worktree:scan` in `worktree-channels.ts`.
   - Fix: none of its own. Each start is cheap once finding 4 is fixed.
6. **Records of a sandboxed agent are saved with a disk sync each time.**
   - Measured: with three OpenCode agents at work, main spends 503 ms of 8 s in SQLite's `COMMIT`.
   - Where: `src/main/records/open-records.ts:98` sets write-ahead logging and leaves `synchronous`
     at its full level; the runner's copies come every 50 ms (`COPY_PAUSE_MS`, `runner-client.ts`).
   - You notice: nothing on this disk. On a slow one each sync holds the window as in finding 1.
   - Fix (small): `synchronous = NORMAL`, which can lose the last records at a power cut and damages
     nothing.

### Against v2.41.1

| | v2.41.1 | Now |
|---|---|---|
| Launch to all five projects open | 0.64–0.66 s | 1.36–1.39 s |
| First long conversation drawn | 0.91–0.97 s | 1.74–1.76 s |
| Board arrow, median of 15 presses | 88, 96 ms | 24, 32 ms |
| Opening the board | 144, 32 ms | 112, 48 ms |
| Between projects, median | 32, 32 ms | 32, 40 ms |
| First arrival on the manager | 104, 72 ms | 256, 352 ms |
| Renderer with a terminal focused, idle | 4.7, 6.2% | 1.2, 1.2% |
| Claude processes, five projects | 6, 600 MB | 1, 149 MB |
| Electron's processes | 423 MB | 583 MB |
| Together with the pane host and the runner | 1,024 MB | 772 MB |

Two figures are two runs. Memory is one run each, about 20 s after launch (busy), when main still
holds what it read. So the fixes of November held, and what got slower is main's part.

### Switching between projects

The person's complaint. Ten projects, two runs of each build, median and worst of eight presses in
ms:

| | v3.0.0-alpha.1 | Main on the left |
|---|---|---|
| First visit, next frame | 64, 64 (112) | 56, 64 (72) |
| First visit, page stops changing | 326, 315 (508) | 337, 328 (1,420) |
| Again, on terminals | 56, 48 (72) | 40, 32 (48) |
| Again, on boards | 48, 40 (128) | 64, 48 (136) |
| To the manager and back, any press | 24–40 (136) | 32–56 (120) |

- Main on the left (#828 to #834) made it neither slower nor faster.
- Drawing is not the slow part: about 50 ms of layout and style on a first visit, about 20 ms after.
- A first visit shows its conversation about a third of a second after the frame. The rest of what
  is felt is finding 1, which these presses, half a second apart, mostly miss.

### New since the first review

- **Three Claude workers at work** (screens): the renderer takes 23.5% of a core with them shown and
  2.8% hidden, main 3.3%. Switching away and back meanwhile takes 32–104 ms.
- **Three OpenCode agents, on the runner and each in its sandbox**: the renderer takes 17.1% shown
  and 2.5% hidden, main 5.1%, the runner 1.6% and 126 MB. The sandbox's own processes hold 3 MB. The
  agents themselves take 346 MB each and 14% of a core each, which is OpenCode's own. Switching
  takes 32–200 ms.
- **A manager page with six charts**: 280 ms to its first draw (busy), then 32–120 ms to come back
  to it. The charts and what draws them take 45 MB of the renderer, and nothing measurable while it
  stands.
- **This repository's board**: the arrows and the switch above are on it. Reading it from nothing
  takes about 90 ms, and 12 ms once parsed.

### Rust or Bun

Neither, now. No heavy job was found that cannot be avoided: findings 1 to 4 are the same files and
conversations read again. The pane host, with its copy of each terminal's screen, was at 0% and
16–19 MB with agents at work. It was not measured again under a flood of output.

### Ruled out

- **Main, idle on a project**, with no card in flight: no program started, no synchronous file call
  and no hold in 11 s.
- **Main while Claude workers work**, with no card in flight: no program started, no synchronous
  file call and no hold in 11 s.

An 11 s window mostly misses what main does once a minute: it asks git and `gh` about the pull
requests of the cards that have a branch. Asynchronous reads (`fs/promises`) are not counted.

### Not measured

- The running app itself, so that finding 1 explains its 14% is a conclusion and not a reading.
- The packaged app, macOS and a slower computer.
- Typing delay, and four streaming workers, against v2.41.1: left out for time.
- A soak of 30 minutes, and a flood of output.
- Memory of the Claude workers: the machine's swap was full, so what they hold alone reads too low.

## 2026-12-26: board cards off screen are not laid out

Five projects with this repository's board, each board opened once, then the
manager's, then alpha's panes and the drawer key. Two boards: every card shown
(a text filter that matches them all, 790 cards) and the default one, whose
Done and Cancelled stop at 14 days (216 cards). An unsaved script; long tasks
are the browser's own, over 50 ms, one run each on a machine under other load.

| | Before | After |
|---|---|---|
| Arriving on a board, 790 cards | 450–526 ms | 62 ms at most |
| Arriving on a board, 216 cards | 140–228 ms | none |
| A drawer toggle, 790 cards a board | 10.7 s, then stopped | none |
| A drawer toggle, 216 cards a board | 607–1,549 ms | 60 ms at most |
| Renderer after the toggles, 790 cards | 2,916 MB after one | 207 MB |
| Renderer after the toggles, 216 cards | 1,304 MB | 138 MB |

`fitAllPages` reads each pane's computed size, which laid out every card of
every board, hidden or not. The cards now carry `content-visibility: auto` and
a hidden board is `display: none` (board-decision-18). The guessed height is
220px, not the 64px first tried: a card averages that, and a closer guess
leaves less to move when the real heights come in.

## 2026-12-23: another project's worker took the caret and the renderer

Alpha's main Claude screen focused, `a` typed every 80 ms for 20 s, beta's
panes busy. Weston ran with `--fake-seat`, so the window really has focus.

| Beta doing | Renderer busy before | After |
|---|---|---|
| nothing | 6.4 % | 4.5 % |
| one hidden worker screen streaming | 18.1 % | 4.9 % |
| three hidden screens streaming | 36.6 % | 5.3 % |
| agent `open`, `click` in its tab (14 s) | 4 blurs of the prompt | 0 |

The time went to markdown and `innerHTML` in `chat-view.ts`'s `paint` and
`reveal`, run every frame for a screen under a hidden page. Each blur was
Chromium handing an agent's tab the keyboard on a load, given back 2 ms later.
Both fixes were small: a hidden screen defers its paint until it is back in
the window, and a browser tab is made with `focusOnNavigation` off.

## 2026-11-26: keeping the hidden manager painted does not speed up Ctrl+1 (finding 8)

The question was whether Ctrl+1 gets faster if the hidden manager page stays
painted under the page in front, rather than moved off screen
(`.page-manager[hidden] { visibility: visible; translate: none }`). This was
the experiment #314 left open. #314 was closed without merging, so its
`measure.mjs manager-switch` step and its row-keeping change are not on
`main`; the numbers below quoted from it come from its description. Same
machine and headless compositor, both builds of `main` from the same day.
Two counts:

- the `keys` step's tab-switch line, 5 runs each, one Ctrl+1 per run;
- an unsaved script running 15 trips of Ctrl+1 then Ctrl+2, each press
  timed alone, 3 runs each. One variant run is left out: machine load
  pushed every press, both ways, to 0.1–13 s.

| | moved off screen (now) | left painted |
|---|---|---|
| `keys`: Ctrl+1 to the manager | 120, 128, 144, 160, 160 ms | 112, 136, 144, 160, 272 ms |
| `keys`: project tabs, median per run | 32–40 ms | 32–64 ms |
| 15 trips: Ctrl+1, median per run | 32, 40, 48 ms | 56, 64 ms |
| 15 trips: Ctrl+2 to alpha, median per run | 32 ms | 24, 32 ms |

- No gain, so the change is not made and pages still hide by moving off
  screen. The `keys` rows alone carry that: Ctrl+1 has the same 144 ms
  median both ways. The trips, which cannot be rerun, only add that the
  painted manager is the slower one.
- The gap the experiment was for, finding 8, has mostly closed on `main`.
  In #314's description, Ctrl+1 took 88 ms against 48 ms for alpha. It
  now takes 32–48 ms against 32 ms. What is left is the `keys` step's
  single Ctrl+1 at 120–160 ms. It is the manager's first arrival in that
  run, and it pays the board re-read (`BOARD_STALE_MS`) that #314's
  description puts at 64–128 ms. Neither way of hiding the page moves it.
## 2026-11-26: a worker keeps 5000 lines of scrollback

The window's renderer held 569 MB private after 21 hours of real use, and every
pane kept 10000 lines. Same machine, compositor and tooling as the first
profile, `measure.mjs scrollback <demo> 12000`: four workers on alpha each print
12000 lines, so every worker's scrollback is full. "Before" is this branch
built with workers at 10000, "after" at 5000, two runs each; the runs agreed to
within a megabyte. Workers are 78 columns wide in the demo.

| | Before | After |
|---|---|---|
| Renderer private, workers empty | 61 MB | 62 MB |
| Renderer private, four workers full | 131 MB | 99 MB |
| Renderer heap snapshot, total | 64.4 MB | 40.7 MB |
| Of it, xterm buffer lines | 46.9 MB | 24.0 MB |

The buffer lines are `system / JSArrayBufferData` (the cells) plus their
`Uint32Array`, `ArrayBuffer` and `Object` wrappers, the four biggest kinds that
grow with the fill. Full worker scrollback was 73% of the heap and the largest
thing in it; nothing else grows with the lines printed. xterm keeps each line
at the full width, 12 bytes a cell whatever was printed, so a full worker cost
about 17 MB of renderer private memory before and 9 MB after. A wider pane costs
more in proportion: at 200 columns it is about 24 MB of cells before.

- **Fixed: a worker's scrollback is 5000 lines** (`WORKER_SCROLLBACK`,
  `src/renderer/panes/pane.ts`). The editor keeps 10000; the scrollback key
  hands a worker's last 5000 lines to nvim. Small.
- **Not measured: the 569 MB itself.** The installed app is never probed
  (workflow-rule-1), so how many of its panes were full is not known; the demo
  shows each full one is the cost above.
## 2026-11-26: a launch reads only the logs written since the last run

Fixes the "Not done" of the 2026-11-02 usage sweep below. The sweep's thread
saves each log's counts in userData (`src/main/usage/usage-counts.ts`), keyed
by path, counted size and mtime, and a launch's first sweep takes a saved count
for every log whose mtime has not moved; one whose mtime moved is read whole.

`measure.mjs usage-sweep ~/.claude/projects`, 8,674 files, 6.26 GB, two runs.
The logs have grown since the run below, so the full read costs more than it
did then.

| | before (every log read) | after (from saved counts) |
|---|---|---|
| A launch's first sweep | 28.3–35.8 s | 0.2–0.3 s |
| Its CPU | 36.5–40.3 CPU-s | 0.2–0.3 CPU-s |

Both runs' all-time totals from the saved counts equal the full read's to the
token.

## 2026-11-16: a shown terminal skips the selection redraw when nothing is selected

Same machine, compositor and tooling as the first profile, `measure.mjs
streams <demo> 200`: four workers at 200 lines/s each, alpha shown. "Before"
is `main` built the same day, three runs; "after" is this branch, three runs.
Another worktree was running its own demo measurements on the same machine
between these runs, never during one (`withInstance` refuses while the ports
answer).

| | before | after |
|---|---|---|
| Renderer CPU, alpha shown | 22.9%, 26.1%, 26.5% | 20.2%, 21.9%, 23.8% |
| Renderer task time, alpha shown | 15.9–18.3% | 14.6–16.9% |
| Layouts per 10 s, alpha shown | 199, 370, 382 | 195, 199, 229 |
| Typing beside four streams, median | 24–29 ms | 25–27 ms |
| Renderer CPU, alpha hidden | 8.6–10.7% | 5.7–12.2% |

- Every scroll asks xterm's selection to redraw, and the DOM renderer answers
  by rebuilding every row on top of the rows the scroll itself redrew.
  `paused-selection.ts` now only stores the selection when there was none
  before and is none after; a selection made, moved or cleared draws as
  before.
- The spreads overlap: the first before run sat with the after runs, on the
  layout count too. Medians fall from 26.1% to 21.9%. Hidden did not change,
  as expected: the hidden path was already held.

## 2026-11-16: a terminal's cursor no longer blinks (finding 6)

Same machine and compositor as the first profile. One worker opened on alpha
and focused (`Ctrl+T`, `Ctrl+Shift+T`, `Alt+2`), then 30 s of `cpuWindow` with
nothing typed. "Before" is `cursorBlink: true`, "after" `false`; two runs each.

| | before | after |
|---|---|---|
| Renderer CPU | 4.2–4.3% | 0.4% |
| GPU process CPU | 1.1–1.3% | 0.2–0.4% |
| Style recalculations in 30 s | 2,068–2,112 | 3–6 |
| Running animations | `blink_block_6` | none |

- The cursor is a steady block: the focused pane still draws `.xterm-cursor`,
  filled with the theme's cursor colour.
- `measure.mjs keys` read 0.1% on the renderer before the change too, with one
  style recalculation, so its last step does not catch the blink as it stands;
  these numbers come from opening the worker straight after launch instead.

## 2026-11-02: a streaming reply redraws only its tail (finding 5)

Same machine, compositor and tooling as the first profile, `measure.mjs chat
<demo> <characters>` at 600 chars/s (12 characters every 20 ms). "Before" is
`origin/main`'s `chat-view.ts` built the same day, "after" this branch; two
runs each, alternated.

| | before | after |
|---|---|---|
| Renderer CPU, 2k reply | 42.0–43.5% | 43.0–47.3% |
| Renderer CPU, 8k reply | 54.5–63.3% | 44.9–49.4% |
| Renderer CPU, 16k reply | 65.7–66.2% | 50.6–50.7% |
| Script time, 16k | 7.9–8.1% | 2.2% |
| Layout time, 16k | 28.3–28.4% | 20.0–20.1% |
| Style time, 16k | 3.1% | 0.8% |
| DOM nodes at the end, 16k | 28,179–31,434 | 8,575–8,598 |

- The text before the last paragraph break outside a code fence is drawn once
  as it settles (`chat-live-view.ts`, `chat-live-cut.ts`); each frame redraws
  only what follows. The finished reply is still drawn whole as an entry.
- The 2k reply did not move: most of it is one tail until the first breaks
  arrive, and what is left is the cost of the frame itself.
- The same day's before runs put 16k at 66%, not the first profile's 100%: the
  demo's `answer.md` differs from the one first used. The after column is
  measured against the same day's before.
- What is left is layout, about 60 a second, and it is near the same at 2k as
  at 16k, so it is the long conversation above the block being laid out each
  frame, not the reply. Not done here: finding out what each frame dirties
  there.
- Still redrawn every frame: an open code fence, highlighted whole until it
  closes, and a list whose items are blank-separated. A reply with a link
  definition or an HTML comment or `<pre>` block is drawn whole, as before.
## 2026-11-02: a page's Claude CLI starts when its screen is shown (finding 3)

Same machine, compositor and tooling as the first profile, `measure.mjs
memory <demo>` (five projects restored, four workers opened on the page in
front) and `measure.mjs boot <demo>`. "Before" is this branch without the fix,
rebuilt and measured the same day.

| | before (2 runs) | after (3 runs) |
|---|---|---|
| Agent SDK CLIs running | 6 | 1 |
| CLI private memory | 621–622 MB | 188–194 MB |
| Main private memory | 290–295 MB | 210–308 MB |
| Main busy in the first 3 s (1 run) | 242 ms | 182 ms |
| Agent SDK frames in the boot profile | 15+3+3 ms | none |

- The one CLI left is the page in front, whose Claude screen the measurement
  shows; it is alpha, resuming the 31 MB conversation, so it is larger than
  the 97–112 MB of an idle one.
- Main's private memory moves with the transient peak of reading the long
  conversations (finding "Startup" below), not with this change.
- Not measured: a restored worker of main's, which starts its page's session
  at open, and the SendMessage it makes to an SDK session at all; the demo has
  no credentials to run a turn.
## 2026-11-02: a flooding pane reads no faster than it draws (finding 7)

Same machine and compositor as the first profile, on top of the pane host
(panes-decision-1). `measure.mjs flood $D <shown|hidden> <host|no-host>`, one
run each; "before" is this branch without the change, built the same day.

| | before | after |
|---|---|---|
| Main CPU, pane host | 106% shown, 115% hidden | 38%, 35% |
| Main CPU, no pane host | 102%, 112% | 51%, 46% |
| Pane host CPU | 91%, 105% | 65%, 71% |
| Renderer CPU | 114–131% | 112–117% |
| Renderer heap while flooding | 96–186 MB | 21–38 MB |
| Kept printing after Ctrl+C, pane host | 3.3 s shown, 4.4 s hidden | 0.11 s, 0.11 s |
| Kept printing after Ctrl+C, no pane host | 2.7 s, 2.6 s | 0.11 s, 0.11 s |

Main's profile, no pane host, hidden: busy 851 ms of 5.1 s, most of it the
IPC `send` to the renderer (500 ms). The headless copy is gone from it; before,
main was busy 3.9 s of 5 s with 2.3 s in the copy.

- What changed: main's headless copy of a pane (`pane-screen-copy.ts`) is fed
  only while `host.port` is set or the window shows another host
  (`screenCopyWhile`). The renderer counts what each terminal has queued and,
  past 100,000 characters, asks main to stop reading that pane's pty until it
  is under 10,000 (`write-flow.ts`, `output-pauses.ts`). The pane host pauses
  its pty the same way. A pause lapses after a second unless the renderer
  renews it (every half second while still behind), so a window that reloads
  or leaves cannot leave a shell blocked, and the pane host resumes every
  shell when the app disconnects.
- With the pane host, the host process now does the copying main used to: it
  still keeps its own copy of every shell so a restart can redraw it, at 68%
  of a core during a flood. The renderer, drawing, is what limits the rate.
- Not measured: a remote screen joined, where main keeps the copy as before and
  a remote screen's pauses are ignored. With `host.port` set and the pane host
  running, the same output is parsed twice, once in each process.

## 2026-11-02: hidden projects stop drawing their terminals (finding 4)

Same machine, compositor and tooling as the first profile, `measure.mjs
streams <demo> 200`: four workers at 200 lines/s each. "Before" is this branch
without the fix, rebuilt and measured the same day, 2 runs; "after" is 5 runs.

| | before | after |
|---|---|---|
| Renderer CPU, alpha hidden | 15.5–19.0% | 7.2–10.9% |
| Layouts per 10 s, alpha hidden | 192–356 | 1 |
| Renderer task time, alpha hidden | 12.2–18.1% | 4.9–7.0% |
| Renderer CPU, alpha shown | 19.8–23.6% | 24.2–27.9% |
| Typing in another project, median | 25–28 ms | 23–27 ms |

- Two causes, both needed. Hidden pages were only `visibility: hidden`, which
  still intersects the viewport, so xterm never paused them; `.page[hidden]`
  and `.view[hidden]` now also translate off screen (`index.css`). And every
  scroll, which is every new line at the bottom, asks xterm's selection to
  redraw, which rebuilds every row without asking whether the terminal is
  paused. `paused-selection.ts` holds that redraw until the terminal is back.
- On return each worker on screen showed the line it was printing then: after
  20 s hidden, about 3,700 lines on from where it left. A worker scrolled out
  of the list is off screen as well and catches up when scrolled into view.
- The shown number did not fall. The after runs sit 1–4 points above the
  same day's before runs, inside the first profile's own spread (23.8–26.9%)
  but for one run; nothing in the change runs on a shown terminal beyond one
  check of the pause. What is left hidden is xterm parsing the bytes into the
  buffer, which it must do to keep the scrollback.

The same selection redraw on a shown terminal was left for later; done
2026-11-16, above.

## 2026-11-02: usage sweep on its own thread

Same machine, logs and tooling as the first profile below. Fixes its finding 1:
the sweep now runs on a worker thread (`src/main/usage/usage-worker.ts`).

`measure.mjs usage-sweep ~/.claude/projects`, 4,648 files, 4.57 GB, two runs:

| | before (main's thread) | after (own thread) |
|---|---|---|
| First sweep | 17.5–19.1 s | 13.9–17.4 s |
| First sweep CPU | 21.5–22.3 CPU-s | 16.2–18.7 CPU-s |
| Longest hold of main's event loop | 148–160 ms | 1–2 ms |

The thread's all-time total came within 0.001% of the in-process one; the gap
is what running sessions appended between the two sweeps.

`measure.mjs lag <demo> 30`, 560 MB of logs in the demo's `~/.claude/projects`, three runs
each. Every run also has 2–3 stalls in the first 0.5 s of launch, worst
125–157 ms, with or without the change; those are left out below.

| | before | after |
|---|---|---|
| Main late over 50 ms, 3–5 s after launch | 6–8 times | 0 |
| Worst of those | 141–146 ms | none |
| Worst keystroke echo in that window | 35–74 ms | 32–35 ms |

One run before the change also had a 188 ms stall at 28.6 s; no run after had
one past 0.5 s.

Not done: the counts are still kept only in memory, so every launch reads
every log again, now on the thread. Saving them in userData would cut the
CPU too.

## 2026-11-02: board arrows move the highlight only (finding 2)

Same machine, compositor and tooling as the first profile, `measure.mjs keys`.
The demo board is this repository's board when staged: 179 cards, not 153.
"Before" is this branch without the fix, rebuilt and measured the same day.

| Step | Before (2 runs) | After (5 runs) |
|---|---|---|
| ↓ input to paint, median | 96 ms, 96 ms | 32, 24, 32, 32, 96 ms |
| ↓ input to paint, worst | 112 ms | 48 ms (152 ms in the slow run) |
| ↓ key handler | 51–78 ms | 1–13 ms |
| ← → input to paint, median | 88 ms, 96 ms | 24–56 ms (88 ms in the slow run) |

- What changed: `board-select` moves the `selected` class between two cards
  and scrolls, when `movesHighlightOnly` (`board-filter.ts`) says the drawn
  rows stay the same. Anything else still rebuilds the board.
- The slow run was the first launch after the rebuild. Its handler times
  (52–106 ms) match a full rebuild on every press; the four later launches did
  not repeat it, and why it happened is not known.
- One sideways press in every run still paints at 104–120 ms with a handler of
  6 ms. That is the browser's layout or scroll, not the key handler.

## 2026-11-02: first profile (v2.41.1)

Linux, i7-11800H (16 threads), headless weston, `.vite/` build. The load was 5
projects restored, the manager, and alpha's Claude screen on this repository's
longest conversation (8,084 lines, 31 MB) with beta's on an 8 MB one. Alpha had
4–5 worker panes streaming a coloured build log, plus the 153-card board. The
installed app was never touched.

### Findings

1. **The first usage sweep reads every Claude Code log on main's thread.**
   - Measured: the app's own `sweepUsage` on this machine's logs reads 4,608
     files and 4.55 GB in 17.9 s, using 22.6 CPU-s. It holds the event loop
     for up to 182 ms at a time. A later sweep, which only stats the files,
     takes 103 ms. A first hand-written copy of the sweep read 56 s and 477 ms
     and overstated it; those numbers are retired.
   - In the app, with 0.5 GB of those logs copied in, main's event loop was
     more than 50 ms late 22 times between 3.5 s and 7.1 s after launch, worst
     411 ms. One keystroke echo took 356 ms. A launch without the logs had
     none of those.
   - Where: `src/main/usage/usage-sweep.ts` (`FIRST_SWEEP_MS`, 3 s after
     launch) and `usage-store.ts` `sweepUsage` / `countInto`. The first pass
     reads every file whole and parses every line that holds `"usage"`.
   - You notice: for about the first minute after every launch, panes freeze
     for up to half a second at a time and typing stutters.
   - Fix (medium): save each file's size and counts in userData, so a launch
     reads only bytes appended since the last run. Do the parsing off main's
     thread (a worker thread).
2. **Every board arrow key rebuilds the whole board.**
   - Measured: on 153 cards, input to next paint is 88–128 ms median over two
     runs, worst 152 ms. The key handler alone takes 44–114 ms. Opening the
     board takes 32–160 ms.
   - Where: `src/renderer/board/board-view.ts:884` (`board-select`) calls
     `render()`, which rebuilds every column and card (`replaceChildren`,
     line 688) and then `renderStatus`.
   - You notice: holding ↓ moves about eight cards a second, and the highlight
     trails the key.
   - Fix (small): a selection move changes the selected class on two cards and
     scrolls. Only a change to the board rebuilds it.
3. **Each page's Claude screen keeps its own `claude` CLI running from
   launch.**
   - Measured: 6 processes (5 projects and the manager), 97–112 MB private
     each, 600 MB together. All of Electron's own processes come to 320 MB.
     Each CLI burns 1.0–1.24 CPU-s starting up.
   - The Agent SDK's own code holds main for 420 ms of the first 3 s, and main
     has about 0.8 s of stalls over 50 ms between 0.67 s and 1.2 s after
     launch.
   - Where: `src/main/main.ts:456` (`chats.open` on project open) and `:640`
     (the manager), which reach `src/main/chat/chat-sessions.ts` `start()`.
   - You notice: five projects take about 0.9 GB, two thirds of it idle CLIs
     for Claude screens you may not open that day. Typing in the first second
     after the window appears lags.
   - Lazy start fixed 2026-11-02 (section above); idle stop not done, see
     "A started session is not stopped when idle" in `docs/chat/decisions.md`.
     Fix proposed (medium): start a page's session the first time its Claude
     screen is shown or a worker reports to it, and stop one that has been
     idle for a while. Workers reporting to main is the constraint to design
     around.
4. **Hidden projects keep laying out and painting their terminals.**
   - Measured: four workers at 200 lines/s each. With their project shown, the
     renderer runs at 23.8–26.9% CPU and 230–275 layouts per 10 s. With it
     hidden behind another project, 12.6–14.5% CPU and 195–200 layouts per
     10 s. Idle is 0%.
   - Where: hidden pages use `visibility: hidden`
     (`src/renderer/app/index.css:72`). xterm pauses rendering only when its
     IntersectionObserver says the element is off screen, and a
     `visibility: hidden` element still intersects. `bridge.onData` writes into
     every pane (`src/renderer/renderer.ts:763`).
   - You notice: a build running in a project you are not looking at costs
     half the CPU of watching it.
   - Fix (medium): take hidden pages out of the viewport so xterm's observer
     pauses them, keeping their size so nothing refits on return. Then check
     that a pane shows its latest output when the page comes back.
5. **A streaming reply re-renders its whole text every frame.**
   - Measured: a 2k, 8k and 16k-character answer streamed at 600 chars/s put
     the renderer at 39%, 69% and 100% CPU. Layout grows from 9.5% to 31.5%,
     about 60 layouts a second. Typing in a pane meanwhile stayed at 23 ms
     median.
   - Where: `src/renderer/chat/chat-view.ts:216-225`. Its own `ponytail:` note
     says markdown runs over the whole streaming block each frame.
   - You notice: a long answer pins a core and spins the fans. On this machine
     it does not slow typing.
   - Fix (medium): render the finished part once and re-render only the tail
     after the last paragraph break outside a code fence.
6. **A focused terminal's blinking cursor costs CPU while nothing happens.**
   - Measured: renderer at 3.7–5% CPU with about 70 style recalculations a
     second, plus about 1% main and 1% GPU. With the chat input focused it is
     0%, and with xterm's animation turned off it is 0.1%.
   - Where: `cursorBlink: true` in `src/renderer/app/page.ts:318`. xterm's DOM
     renderer blinks with a CSS `@keyframes` on `background-color`, which
     restyles every frame.
   - You notice: an idle Dashboard with a terminal focused keeps a few percent
     of a core busy, which drains battery.
   - Fix (small): turn `cursorBlink` off, or make it a setting with off as the
     default.
7. **A pane printing flat out takes a whole main core, and Ctrl+C does not stop
   it for 3 s.**
   - Measured: `seq` in one worker puts main at 109–112% CPU and the renderer
     at 110–119%, with the renderer heap at 124–208 MB. 59% of main's busy
     time (2.3 s of 3.9 s) goes to the pane's headless xterm copy parsing every
     byte, with no remote screen joined.
   - After Ctrl+C the pane keeps printing for 2.6 s when shown and 2.5 s when
     hidden: about 9 million more lines. Typing in the pane beside it stayed at
     24–27 ms median.
   - Confirmed with `seq 1 inf`, which never finishes on its own: the pane
     stopped, but only 3.2 s after Ctrl+C. The first runs used
     `seq 1 30000017` and could have been `seq` finishing.
   - Where: `src/main/main.ts:429` (`copy.push(data)` on every chunk) and
     `src/main/panes/pane-screen-copy.ts`. The renderer's xterm write queue
     has no flow control back to the pty.
   - You notice: a runaway log cannot be stopped at once. While it runs, main
     answers everything else (board writes, chat events) late.
   - Fix (medium): feed the headless copy only while a host port is set or
     this window is away on another host. Pause the pty when xterm's write
     queue passes a high-water mark (xterm's documented flow-control pattern).
8. **Switching to the manager tab is the slowest tab switch.**
   - Measured: 88–184 ms input to paint, against 24–72 ms for a project tab.
     Its handler alone takes 27–37 ms.
   - Where: `src/renderer/manager/manager-view.ts:492` (`list.replaceChildren`
     on every render, each row reading the live xterm buffer). Each render
     also fires `board:peek` and `worktree:scan` when stale.
   - You notice: Ctrl+1 hesitates, where every other tab key is instant.
   - Fix (small): build the rows once and update the ones whose data changed.
   - Now: mostly closed on `main` without that fix; see the 2026-11-26 entry.

### Ruled out, by measurement

- **Growth over 30 minutes of use.** Five workers streamed 50 lines/s each,
  with a tab-and-board round every minute, and every value below was read after
  a GC.
  - Renderer private memory went from 57 to 155 MB in the first two minutes,
    while scrollback filled. From minute 2 to 30 it went from 155 to 165 MB.
  - The renderer heap stayed at 19–20 MB from minute 2 on. DOM nodes held at
    about 9,670 and listeners at 1,425.
  - Main stayed at 67–69 MB private and 15.2–15.8 MB heap. The GPU process went
    from 82 to 90 MB.
  - The CLIs went from 615 to 497 MB as the OS reclaimed their pages.
- **A leak on project close.** Over 11 open/close cycles the renderer heap stayed
  at 9.5 MB and event listeners at 573. DOM nodes went from 5,098 to 5,148.
  `FSWatcher` handles stayed at 5 and CLI processes at 6. Main's heap went from
  13.7 to 14.1 MB.
- **Startup.** Launch to all 5 projects restored took 0.59–0.68 s, with first
  paint at 0.54–0.66 s. The 31 MB conversation was drawn at 0.90–0.95 s.
  - Main does peak while it reads the two long conversations. At 16 s after
    launch it holds 290 MB private (51 MB heap, 113 MB external), then 78 MB
    by 56 s. Without them it holds 116 MB at 16 s and 80 MB at 56 s. This is
    transient, but a `memory` sample taken in the first 20 s reads high.
- **Typing under load.** Keystroke-echo latency was 23–30 ms median, p90 at
  most 39 ms, with four streams shown or hidden, a flood beside it, or a 16k
  reply streaming.
- **IPC.** Idle traffic is about one message every 5 s. Four streams at 200
  lines/s each make 81 `pty:data` messages and 120 kB a second, already
  batched per pty chunk. A rerun that also counted `ipcRenderer.invoke`
  calls and replies gave 78 `pty:data` messages and 123 kB a second, with no
  invoke traffic at all over the 10 s, on a project page. The manager's
  `board:peek` and `worktree:scan` were not on screen to fire.
- **Main at ordinary output.** With four streams at 200 lines/s, main spends
  58 ms of each 10 s in JavaScript.
- **Renderer timers when idle.** With the chat input focused, renderer CPU is
  0.0% over 10 s windows, the 5 s and 30 s intervals included.
- **The bundle.** It is 772 KB minified (233 KB gzip): xterm 42%,
  highlight.js common 20%, marked 6%. That split credited bytes no source
  maps to to the package before them; `bundle` now counts those as
  `(unmapped)`, so the shares may drop slightly on a rerun. It loads from disk, and startup is
  within 0.6 s, so splitting it buys nothing measurable.

### Not measured

- The chat view's 1 s working timer that reading the code flags as left running when
  a project closes mid-turn. That needs a real turn, which the demo cannot
  make without credentials.
- A remote screen joined, the packaged (asar) build, macOS, and any machine
  slower than this one.
