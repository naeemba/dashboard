---
id: 566a2de5-7b26-4cb2-bc5b-cde3b4b73ad4
title: Enter on a Tab-focused section strip button does the section's Enter action instead
column: Done
order: 16.17910447761194
priority: high
parent: null
branch: work-board-card-566a2de5-7b26-4cb2-bc5b-cde
pullRequest: 202
updatedAt: 2026-11-04T09:39:09.608Z
finishedAt: 2026-11-04T09:39:09.608Z
---

section-strip.ts: the window's capture-phase lookup in renderer.ts claims a bare Enter for the current section even when focus is on a strip button. Tab to Board on the strip, press Enter, and the selected worktree opens instead of the board. In the command section, the typed command runs in every marked project. Fix: make the strip buttons pointer-only (tabIndex -1 plus a mousedown preventDefault, like createAddPaneButton in chrome-bars.ts); Alt+H and Alt+L already walk the strip. Issue: https://github.com/naeemba/dashboard/issues/170 Review: https://github.com/naeemba/dashboard/pull/169#discussion_r4437837755

<!-- comment 2026-11-04T09:39:09.608Z -->

Shipped in #202: section strip names take no keyboard focus (tabIndex -1, one mousedown preventDefault on the strip). pressesWalkedToButton from #169 already let Enter press a Tab-focused strip button; this removes the strip from that question.
