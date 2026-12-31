# Performance

How to measure where the app spends CPU, memory and time, on a demo instance
that never touches the installed app, so a profiling run can be repeated after
a fix and the numbers compared. What each run found is in
[history.md](history.md), newest first.

## Files

Folder: `scripts/performance/`.

- `stage-demo.sh`: makes the demo folder. It holds its own HOME with six git
  projects (alpha to zeta), each carrying this repository's `board.json` so the
  board is real-sized. It adds a `projects.yaml` naming zeta, a `session-5.json`
  that restores alpha to epsilon, two long conversations for alpha's and beta's
  Claude screens, and `answer.md`, the reply the chat measurement streams.
- `launch-demo.sh`: starts this checkout's build against that folder. It sets
  `HOME`, `--user-data-dir` and the Wayland socket (`$DEMO_WAYLAND_DISPLAY`, else
  `wl-perf`), and drops every `CLAUDE_*`, `DASHBOARD_*` and `ANTHROPIC_*` variable.
  DevTools listen on ports the system picks, printed on stderr: `DevTools
  listening on` names the renderer's, `Debugger listening on` main's. It writes
  a `whats-new.json` that reads What's new as already shown, unless the folder
  has one, so the popup opens over no picture and takes no measurement's keys.
- `demo-instance.mjs`: what the measurements are built from. It covers the
  DevTools protocol client, key presses, CPU and private memory per process from
  `/proc` (the pane host's too, found by its socket folder), keystroke-echo
  latency, and input-to-paint from the Event Timing API. `withInstance` reads
  the demo's DevTools ports off its stderr, so runs in several worktrees at once
  never probe each other's demo or the installed app. It uses a weston already
  on `wl-perf`; when none listens there it starts one on `wl-perf-<pid>`, its
  own, and stops only that one, so another run's ending never takes its display.
  `launcher` names the script that runs the demo, `launch-demo.sh` unless given. Afterwards it kills
  the whole demo, Ctrl+C included. That covers the process group, anything carrying the demo's
  `--user-data-dir`, and every pane process with the demo's HOME, since panes run in sessions of
  their own.
- `measure.mjs`: one command per measurement, each printing a JSON line per step.
- `day-measurements.mjs`: the ones that need a day's worth of projects and agents, `switch` to
  `boards` below; `measure.mjs` runs them.
- `stage-day.mjs`: makes the demo for them. It has ten projects with a remote, two of them with this
  repository's whole board and three worktrees each, a long conversation for each transcript given,
  and a `gh` and an `ssh` that never reach the network.
- `stand-in-model.mjs`: the model's side of the Messages API, scripted, on this machine only. The
  staged Claude sessions talk to it, so agents work with no sign-in and no call to anyone: a prompt
  holding "work on" gets a paragraph and a file read, over and over, until it is stopped. A
  measurement that cannot start it, as when its port is taken, fails at once: stage each demo with a
  port of its own.
- `calculations.mjs`: the parts that decide something (which process is the
  demo's, what a chord sends, quantiles, the source-map split, what programs and calls add up to,
  what a key press cost, what the stand-in model answers), pinned by
  `calculations.test.mjs` in `pnpm test`.
- `build-log-stream.sh`: a pane's fake build log at a given number of lines a
  second.
- `stage-screenshots.sh`: stages and runs the demo the top README's
  screenshots are taken from, below.
- `screenshot.mjs`: a pull request's pictures in one command, below. Its
  decisions (arguments, file names, the pushed tree, the link) are in
  `screenshot-plan.mjs`, pinned by `screenshot-plan.test.mjs`.

## Never the installed app

The installed app is not quit, restarted or probed (workflow-rule-1). The demo
gets its own HOME, user data, compositor and ports.

Every `CLAUDE_*` and `DASHBOARD_*` variable is unset so that a demo pane cannot
reach the session that started it. Every `ANTHROPIC_*` variable is unset too
(`ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL`). With no
credentials in the environment or the demo's HOME, its Agent SDK sessions
start and resume but never call a model.

## Reproduce

Build once into `.vite/`. The `out/` package is not needed, and its fuses turn
off `--inspect`. `pnpm run package` rather than `electron-forge package`, so
`prepackage` refuses while a demo instance still runs out of `.vite/`. In a
session the app started it is a job (by hand, plain `pnpm run package`):

    pnpm install --frozen-lockfile
    node "$DASHBOARD_COMMAND" job run -- 'pnpm run package'

`withInstance` starts a headless compositor of its own when none listens on
`wl-perf`, once per process, and the process's death stops it, however it dies.
A launcher that exits before the window opens fails the run at once, with its
exit code and the end of its stderr. To keep a compositor across runs, start it
by hand; nothing appears on your screen:

    weston --backend=headless --renderer=gl --width=1920 --height=1080 --socket=wl-perf --idle-time=0 &

Add `--fake-seat` to measure anything about focus: without a seat the window
never has it, and Chromium hands no tab the keyboard.

Stage the demo. The two transcripts are any long Claude Code conversations;
the first run used this repository's longest, 8,084 lines (31 MB) and 1,955
lines (8 MB). Keep `$D` short: the pane host's socket is
`$D/userdata/pane-host/panes-1.sock`, and a unix socket's path past about a
hundred bytes cannot be listened on, so a long folder quietly runs every
measurement without the pane host:

    D=/tmp/dashboard-performance
    scripts/performance/stage-demo.sh $D ~/.claude/projects/<slug>/<long>.jsonl ~/.claude/projects/<slug>/<second>.jsonl

Each measurement launches a fresh instance, does its steps and kills only that
instance:

| Command | What it does |
|---|---|
| `measure.mjs startup $D [runs] [chat-sessions-long.json]` | Launch to app ready, first paint, every restored project, and alpha's long chat drawn |
| `measure.mjs boot $D` | Main-process CPU profile of the first 3 s, into `$D/boot-main.cpuprofile` |
| `measure.mjs lag $D [seconds]` | Every time main's event loop is more than 50 ms late after launch, with typing in a worker throughout |
| `measure.mjs streams $D [lines/s]` | Four workers on alpha streaming: CPU with alpha shown, then hidden behind gamma, typing beside them, the last line each worker on screen drew before leaving alpha and after coming back, a main profile, memory |
| `measure.mjs flood $D [shown\|hidden] [host\|no-host]` | One worker runs `seq 1 inf` flat out. CPU of Electron's processes and the pane host, main and renderer profiles, then Ctrl+C, how long the pane keeps printing, and whether it stopped. `no-host` puts a file where the pane host's socket folder goes, so the app runs the pty itself |
| `measure.mjs chat $D [characters] [per delta] [ms]` | A long answer streamed into alpha's Claude screen as SDK `text_delta` events sent from main; no model call |
| `measure.mjs keys $D` | Input to next paint for board arrows and tab switches, then idle CPU with a terminal focused |
| `measure.mjs ipc $D [seconds]` | Messages and bytes per IPC channel with four streams running: `send` and `invoke` to main, `invoke` replies, and everything main sends |
| `measure.mjs cycles $D [count]` | Opens and closes zeta from a pane. Renderer heap, DOM nodes, listeners, main handles and CLI count after each batch |
| `measure.mjs soak $D [minutes]` | Five streaming workers and a tab-and-board round every minute, with memory after a GC each minute |
| `measure.mjs memory $D` | Private memory of every Electron process and every child of main |
| `measure.mjs scrollback $D [lines]` | Four workers on alpha each print `lines` (12000) lines. The renderer before and after, then a heap snapshot's biggest kinds |
| `measure.mjs switch $L [rounds] [chat-sessions-long.json]` | Each project opened for the first time, then rounds over all of them on their terminals, on their boards, and each to the manager and back. A line a press: the frame, when the page stopped changing, long tasks. The last round is profiled into `$L/switch-renderer.cpuprofile` |
| `measure.mjs stale $L [rounds]` | Arriving on the manager after 6 s away, when it reads its boards again, beside every time main was held meanwhile. Main's profile goes into `$L/stale-main.cpuprofile` |
| `measure.mjs work $L [agents] [seconds]` | What main does, counted from inside: processes started and how long each start held it, synchronous file calls (not those of `fs/promises`), holds over 40 ms. On a project, on the manager for a first window that also measures every worktree's folder, on it for a second, then with agents at work. A scan of the manager can be half a minute apart, so give 60 seconds or more to count them |
| `measure.mjs starts $L [each] [seconds] [ballast MB]` | The programs main starts with cards in flight and the manager on screen, the helper's among them, and how long each start held main. Main is first made `ballast` (300) MB bigger, as a start takes longer the bigger main is. Remove `$L/userdata/worktrees.json` before a run to compare with others |
| `measure.mjs cards $L [each] [seconds]` | The same with cards in flight whose agents have stopped, and after one comment on a card. A press whose `paint` is null is waited on for 3 s more, so the `switch-after-comment` presses below it are no longer right after the comment. It leaves the cards in flight: remove `$L/userdata/worktrees.json` before a run to compare with others |
| `measure.mjs day $L [agents] [claude\|opencode]` | Agents at work: CPU with their page shown, then hidden, memory and CPU per program, main's profile, and switches meanwhile. `opencode` runs them on the runner, each in its sandbox |
| `measure.mjs updates $L [agents] [seconds]` | Agents, 4 unless given, writing beside a main that gets a long reply and the progress of six agents. How long each delayed paint of a chat held the window, the whole window's layout and style time and count, the strip rows put on the page, how far each chat stands from its end (0 when it followed), and the window's profile into `$L/updates-renderer.cpuprofile` |
| `measure.mjs pages $L [charts]` | A manager page with charts: its first draw, coming back to it, idle CPU, memory |
| `measure.mjs boards <folder> [count]...` | No instance. The app's own `peekBoard` on this repository's board from that many folders, once each, with nothing changed since the last look: what reading that many projects' boards costs. The folder holds the links it makes, and only while it runs |
| `measure.mjs usage-sweep ~/.claude/projects` | No instance. The app's own `sweepUsage`, loaded through vite, on a real log folder, read-only: the first sweep, a later one, and the longest the thread was held. Then a launch's first sweep from the counts the first one handed back (`usage-counts.ts`), with its token total beside the full read's. Then the first sweep again on the built `usage-worker.js` thread, as the app runs it, with how long main was held and its token total beside the in-process one |
| `measure.mjs bundle $D` | Minified renderer bytes per package, from a source-mapped build into `$D` |
| `measure.mjs profile <file.cpuprofile> [n]` | Self time per function of a profile written by the others |

`node scripts/performance/checkout-sync.mjs [cards] [runs]` needs no demo: it times bringing a
checkout up to date with its remote, in a temporary repository with that many cards (860).

All commands are run as `node scripts/performance/measure.mjs …` from the
repository root.

`$L` is the bigger demo. The port is any free one, another for each demo, and there are at most ten
transcripts:

    L=/tmp/dashboard-day
    node scripts/performance/stage-day.mjs $L 48123 ~/.claude/projects/<slug>/<long>.jsonl ...

- **Its size counts against you.** Where `/tmp` is held in memory, eight long conversations take
  about 1 GB, and it counts towards the memory limit of the pane that staged it.
- **`day $L 3 opencode` needs a demo outside `/tmp`**: a sandbox that is only asked for its models
  hides `/tmp`, and the demo's home with it, so the agent finds no model.
- **Take timings on a quiet machine**, below a load of about 4 on 16 cores, and compare two builds
  in turns: old, new, old, new.

To see the usage sweep inside the app, copy some large `.jsonl` files into
`$D/home/.claude/projects/<any folder>/` before `lag`.

### The README's screenshots

Build first and start weston as above. `stage-screenshots.sh` then stages
three made-up projects (acme-shop, weather-api, docs-site) with seeded boards
and notes, the demo's `session.json` restoring all three, and a worker cap of
2, so a third start queues, in a new private folder (`mktemp -d`, or a new
folder named as its argument, made mode 700). It runs the demo in the
foreground. It copies your Claude login into the demo's HOME, so the demo's
main and workers answer for real, and deletes the whole folder, login
included, when it exits, on Ctrl+C or SIGTERM. Give acme-shop's main a short
read-only task that starts three workers, then take each picture with DevTools
`Page.captureScreenshot` on the renderer's DevTools port, pressing keys with `keys()` from
`demo-instance.mjs`. `killDemo` from the same file ends the demo.

### A pull request's screenshots

    node scripts/performance/screenshot.mjs shots/board.png Ctrl+B [--theme default|mocha|light|both|dark-and-light] [--look today|v3] [--settle 10] [--push <name>]
    node scripts/performance/screenshot.mjs shots/task.png --type "run the tests" Enter --wait 20 --width 900

After a `pnpm run package` build, it runs `stage-screenshots.sh` through
`withInstance`, in `/tmp/dashboard-shot-<pid>`, on DevTools ports of its own,
so workers in several worktrees can each take theirs at once; weston needs no
starting. It waits `--settle`
seconds (10), then runs the steps in the order given: a key is pressed as `keys()` does,
`--type <text>` inserts the text into what has focus as `run()` does, without Enter, and
`--wait <seconds>` waits, so a shot can catch the demo's main mid-answer. `--width <px>` lays the
page out that wide (DevTools' device metrics; weston's window stays 1920x1080, its height kept)
before the first step, and `--look v3` turns `appearance.v3` on in the demo's settings before it, so
`default` is then Near Black. Then it shoots the window. Both themes (the default) write
`shots/default-board.png`, then put Catppuccin Mocha in the demo's settings file, which the app
watches, wait for the window to take it, and write `shots/mocha-board.png` from the same window; one
theme writes the file named. `--theme dark-and-light` does the same with GitHub Light in Mocha's
place, into `shots/light-board.png`. It then kills the demo, stops only a weston it started, and
deletes the demo folder, Ctrl+C included. `--push <name>` adds the pictures to the orphan branch
`screenshots/<name>` on origin through git's plumbing, leaving the worktree and its index alone, and
prints a markdown image line per picture for the pull request's body. A run takes about 20 seconds;
a different state is another run.

## How to read the numbers

- **Memory** is private memory (`Private_Clean + Private_Dirty` from
  `/proc/<pid>/smaps_rollup`), not RSS. Summed RSS counts every shared page once
  per process.
- **CPU %** is utime plus stime from `/proc/<pid>/stat` over the window: 100 is
  one core. The renderer's `taskPercent`, `layoutPercent` and so on come from
  DevTools `Performance.getMetrics`.
- **Typing latency** is keydown to the first frame after the focused pane's rows
  change. It includes the whole echo trip through main, the pty and the shell.
- **Input to paint** comes from Event Timing entries for `keydown`: the handler
  and the render up to the frame that shows it. The browser reports only
  presses over 16 ms. In `switch`, `stale`, `cards`, `day` and `pages` a press it reported nothing
  of has `paint: null`: leave it out of a median.

## Scenarios

- Given a fix to a finding in history.md, when its measurement is rerun on the
  same machine, then the new number goes in a new dated section beside the old
  one.
- Given the installed app is running, when any measurement runs, then the
  installed app's windows, ports and user data are untouched.

## Open questions

- Every number so far is from one Linux machine (i7-11800H, 16 threads) under
  headless weston. None has been taken on macOS or on a slower machine.
- The packaged build (asar, fuses) was not timed. Its fuses refuse `--inspect`,
  so main can only be profiled from `.vite/`.
