---
id: b151ba14-5d98-4df6-99bf-ac1548ecaaa7
title: Project tabs in the title bar are reordered by dragging them
column: Done
order: 544
priority: medium
parent: null
branch: project-tabs-in-the-title-bar-are-reordered
pullRequest: 641
createdAt: 2026-12-15T12:32:38.599Z
updatedAt: 2026-12-15T19:34:28.785Z
finishedAt: 2026-12-15T19:34:28.785Z
---

Benyamin asked: the project tabs in the title bar (manager, dashboard, insta-experiences, charge-keeper) can be dragged with the mouse into a new order.

- Drag a project tab left or right to move it; a drop line shows where it lands. Decide whether manager stays first.
- The order is saved and survives a restart (wherever the project list order already lives).
- Keyboard first (conventions-rule-1): if no key moves a project tab yet, add one (a row in src/shared/keys/actions.ts, help.ts).
- A click without a drag still switches project as today.
- The drop-position math goes in a small decision module with a test (workflow-rule-2); dragging is checked by hand.
- Cards 060a588b (#637, pane drag) and 17ecf56c (#638, pane names/frames) are open; this is the title bar, so keep out of the terminals page.
- Docs in the same PR. Push to the fork remote and open the PR with gh pr create -R naeemba/dashboard.

<!-- comment 2026-12-15T12:34:11.881Z -->

Overlap check before code. Plan: drag on the title-bar tab strip (src/renderer/app/chrome-bars.ts, chrome.css), a drop-position module beside a test (reusing board-drag.ts's dropRow, manager.ts's projectPosition so the manager stays tab 1), a one-line generalisation of moveProject in src/renderer/renderer.ts, docs/projects (README + history) and a line in README.md (~line 307, which already says "the way dragging a tab works"). The keyboard key already exists (project-move-1..9, Ctrl+Shift+N), and the order already persists through the session file, so no actions.ts/help.ts row needed beyond the projects blurb if it names the keys.
Shared files with open PRs: src/renderer/renderer.ts (#637 panes drag, #638 worker names — their hunks are at saveSession/addPane/apply/restore, none near tabStrip (l.104) or moveProject (l.522)); README.md (#637, #638, #634 — different paragraphs). Same files, different areas; expect clean merges.

<!-- comment 2026-12-15T12:39:27.381Z -->

Pull request #641 opened: Reorder project tabs by dragging them along the title bar https://github.com/naeemba/dashboard/pull/641

<!-- comment 2026-12-15T16:06:44.125Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 5 threads in 6c2a4237: the drop line clears when the pointer leaves the strip, setData on dragstart so Chromium keeps the drag, the drag state resets when the strip rebuilds, plus 2 docs nits. Round 2 re-review resolved all of them. Nothing rejected and nothing open. PR marked ready; CI passed on head 6c2a4237.

<!-- comment 2026-12-15T19:34:14.173Z -->

Pull request #641 merged: Reorder project tabs by dragging them along the title bar https://github.com/naeemba/dashboard/pull/641

<!-- comment 2026-12-15T19:34:28.714Z -->

Pull request #641 merged: Reorder project tabs by dragging them along the title bar https://github.com/naeemba/dashboard/pull/641
