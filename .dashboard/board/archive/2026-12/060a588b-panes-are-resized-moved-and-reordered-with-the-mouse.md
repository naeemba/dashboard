---
id: 060a588b-7410-4cec-8d36-5fad5b5250ae
title: Panes are resized, moved and reordered with the mouse
column: Done
order: 541
priority: medium
parent: null
branch: panes-are-resized-moved-and-reordered-with
pullRequest: 637
createdAt: 2026-12-15T11:29:34.166Z
updatedAt: 2026-12-15T18:56:29.796Z
finishedAt: 2026-12-15T18:56:29.796Z
---

Benyamin asked: make the panes (tabs) draggable, movable and resizable by mouse.

- Drag the divider between main and the workers to resize; drag the dividers between workers to resize them.
- Drag a pane by its title bar to move it to another slot (reorder).
- Sizes persist across an app restart.
- Keyboard first (conventions-rule-1): every mouse gesture has a key too; new keys are rows in src/shared/keys/actions.ts and in help.ts (keys-rule-2).
- A mouse gesture on a board makes that board active first.
- Size and drop-target math goes in small decision modules with tests (workflow-rule-2); DOM behaviour is checked by hand.
- Update the panes/layout feature docs in the same PR.
- Push to the fork remote and open the PR on naeemba/dashboard (gh pr create -R naeemba/dashboard).

<!-- comment 2026-12-15T11:34:03.170Z -->

Overlap check before coding: #634 (A pane host from an older build is replaced on launch, in Review) changes files this card must also change: docs/panes/README.md, docs/panes/decisions.md, docs/panes/history.md, src/renderer/keys/help.ts, src/shared/app/bridge.ts and README.md. The overlap is textual (panes docs, help rows, one bridge type), not the same feature: #634 is the pane host process, this card is the terminals view's layout (src/renderer/app/page.ts, index.css, session.ts, actions.ts). No other open PR touches the pane layout.

<!-- comment 2026-12-15T11:58:27.381Z -->

Pull request #637 opened: Panes are resized, moved and reordered with the mouse and by key https://github.com/naeemba/dashboard/pull/637

<!-- comment 2026-12-15T12:37:56.009Z -->

Vertical resize (Benyamin, build 2.75.1+f284f09d): hit area. The worker edge was a 5px strip inside the upper worker, visible only on hover, next to a 2px gap between workers that did nothing, so the line you aim for was dead. Synthetic drags on the strip itself worked: with the PR's real module in Chromium, the weights and heights followed. The real mouse failure is not reproduced here (no trusted drag input on macOS). Ruled out: z-index or covering layers, pointer capture, flex weights, competing listeners. ab416460: no gap; the edge draws the 4px line between workers and is the drag handle (8px hit area); workers are border-box so three fill the list; a close-only sync redraws so the new last worker loses its edge. Needs a rebuild and retest by hand. The review loop is still running.

<!-- comment 2026-12-15T15:49:15.947Z -->

Review loop ended agent-error. Round 1 review left 24 threads open (1 high, 2 medium, 11 low, 10 nit). The round 1 fix and both retries hit the usage limit (resets 16:40 Tehran): no loop commits, no threads answered. Still open: all 24 threads. ab416460 (vertical resize) covers two. The stopped fix left 22 files of edits, uncommitted and unverified; they are saved at refs/wip/pr637-fix-r1 and left in the worktree. CI not waited on, since the loop stopped short. The PR is already marked ready.

<!-- comment 2026-12-15T18:56:15.881Z -->

Pull request #637 merged: Panes are resized, moved and reordered with the mouse and by key https://github.com/naeemba/dashboard/pull/637

<!-- comment 2026-12-15T18:56:29.763Z -->

Pull request #637 merged: Panes are resized, moved and reordered with the mouse and by key https://github.com/naeemba/dashboard/pull/637
