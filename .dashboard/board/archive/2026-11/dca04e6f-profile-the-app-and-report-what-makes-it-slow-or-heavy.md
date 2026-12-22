---
id: dca04e6f-2ae4-4117-9e55-d37c0ae00e52
title: Profile the app and report what makes it slow or heavy
column: Done
order: 16.139303482587064
priority: high
parent: null
pullRequest: 166
createdAt: 2026-11-01T20:00:00.251Z
updatedAt: 2026-11-01T22:26:46.244Z
finishedAt: 2026-11-01T22:26:46.244Z
---

Measure where the app spends CPU, memory and time, find the problems, and report them. No fixes in this card: each finding becomes its own card the user picks from.

Why: the app feels like it could be faster. Replacing Electron was ruled out (2026-11-01): every alternative loses features in use (Chromium's PDF viewer, Chromium's canvas and WebGL speed on Linux, the Node-only Agent SDK). Find out what is slow in the app itself first.

Run it on a demo instance, never the user's running app (workflow-rule-1): a build in out/ or .vite/ with its own user data, on a headless output, the way earlier hand checks were done. Load it the way the user uses it: 4-5 projects open, the manager tab, a main Claude screen with a long conversation, 4+ worker panes streaming output, the board, the drawer open.

What to measure, with numbers before any claim
- Memory per process (main, each renderer, GPU, utility): private memory, not summed RSS, which counts shared pages once per process. What grows over 30 minutes of use, and what never comes back after a project is closed (a leak).
- Renderer CPU while idle and while panes stream: Chrome DevTools Performance traces of the renderer. Long tasks over 50 ms, layout thrash, work done for hidden tabs and hidden panes.
- Terminal rendering: xterm renders through the DOM today (no @xterm/addon-webgl). Frame time and input-to-paint latency while typing and while a pane floods output. Measure it, propose nothing yet.
- Main process: `--inspect` CPU profile. Synchronous fs or child_process calls on the main thread, polling timers, file watchers (count them, check they are closed), IPC message rate and payload size per channel.
- Startup: time from launch to a usable first project, split into main boot, window, first paint, projects restored.
- Tab switch and project open or close: time and what gets rebuilt.
- Claude screen: render cost of a long conversation (markdown re-rendered per message or per stream chunk?), memory held by old messages.
- Bundle: size of the renderer bundle and what is in it.

Also read the code for the usual suspects, each confirmed or ruled out by a measurement: listeners never removed, intervals never cleared, per-keystroke full rebuilds, unbounded arrays or maps (scrollback, logs, session index), JSON.parse and stringify of large files on hot paths.

Deliverable
- docs/performance/README.md: how to reproduce the measurements (commands, flags, load setup), so it can be rerun after fixes.
- A findings report in the PR body and in docs/performance/history.md: each finding has the measured number, where in the code, what the user notices ("typing in a pane lags 80 ms while another pane prints a build log"), and a suggested fix sized small, medium or large. Ranked by user-visible impact.
- One Backlog card per finding worth fixing, with that measurement in its notes. No code changes beyond tooling a measurement needs, e.g. a debug-only timing flag; any such flag is off by default.
- Version bump: patch if tooling was added, none if only docs (the board rule still bumps for a merged card, so patch).
