---
id: 17ecf56c-c289-4a9b-9f4e-3bd04cbe3b0b
title: A worker pane is named for the task main gave it
column: Done
order: 542
priority: medium
parent: null
branch: a-worker-pane-is-named-for-the-task-main-ga
pullRequest: 638
createdAt: 2026-12-15T11:37:37.868Z
updatedAt: 2026-12-15T19:15:18.060Z
finishedAt: 2026-12-15T19:15:18.060Z
---

Benyamin asked: every pane or tab that main starts should show a name for what it is working on, so he can tell at a glance which pane does what. Today they show 'terminal 2', 'terminal 3'.

- A shipped card's pane is named for the card's title; a pane start --worktree/--in/plain pane start gets a short name from its prompt (or an optional --name on pane start / the pane_start tool).
- Show the name wherever the pane is identified: its tab or fold bar, pane list/status, the which-key or switcher rows.
- Keep it short (truncate); a name is a label only, never an instruction.
- Card 060a588b (pane drag/resize, pane 0:2) is changing the pane layout at the same time: keep to the labels and merge origin/main after it lands.
- Docs and help.ts in the same PR. Push to the fork remote and open the PR with gh pr create -R naeemba/dashboard.

<!-- comment 2026-12-15T11:42:53.986Z -->

Overlap check before coding: #634 (card 5a19b44a, pane host replaced on launch) also changes src/main/main.ts, src/shared/app/bridge.ts, src/preload/preload.ts, src/renderer/keys/help.ts, README.md and docs/panes/{README,decisions,history}.md. Different area (pane host build vs pane labels): this card adds an optional names field to OpenProjects (bridge.ts, main.ts openProjects), a name in paneName/paneLabel, --name on pane start/run, and a panes docs entry; expected conflicts are small (history.md lines, help.ts rows). 060a588b has no commits yet; labels only, no layout/fold geometry.

<!-- comment 2026-12-15T11:58:38.369Z -->

Pull request #638 opened: Name a worker pane for the task main gave it https://github.com/naeemba/dashboard/pull/638

<!-- comment 2026-12-15T12:43:13.963Z -->

Review loop: 1 round, no-progress (4 findings posted, its fix round committed nothing). Fixed by hand in b0731836: pane start --name now reaches the pane (high); a card's pane kept through a restart is named from its card; the workers popup uses the task name; review nits. From Benyamin's build test: the task name leads every label, and each pane and main is a framed box with its name in the top line, the focused one in accent. CI passed on b0731836. Still open: low/nit refactors (one noun for the name, startName beside terminals.ts, starting() args, tests for entryTitle/attach-pane). No screenshots: screenshot.mjs needs weston, not on this Mac. Converged apart from those, ready to merge.

<!-- comment 2026-12-15T16:25:38.799Z -->

Review addressed: all 16 threads (12 naeemba, 4 beny1993) replied to and resolved; 15 fixed (b0731836, f23927d5), one partly declined: the clashing function is renamed but the name keeps its per-layer spellings (reason given on the thread). f23927d5 moves startName/cardPaneName/workerAbout into terminals.ts, gives starting() an object with name string|null, and adds tests for entryTitle, attach-pane, restore and dispatch names. Frames were already pushed in b0731836. CI passed on f23927d5. Ready to merge.

<!-- comment 2026-12-15T19:14:29.672Z -->

Pull request #638 merged: Name a worker pane for the task main gave it https://github.com/naeemba/dashboard/pull/638

<!-- comment 2026-12-15T19:15:18.018Z -->

Pull request #638 merged: Name a worker pane for the task main gave it https://github.com/naeemba/dashboard/pull/638
