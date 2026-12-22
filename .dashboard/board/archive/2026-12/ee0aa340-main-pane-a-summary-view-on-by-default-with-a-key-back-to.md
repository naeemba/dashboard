---
id: ee0aa340-bc3a-4fd1-a01e-6cfbf94a5604
title: "Main pane: a summary view, on by default, with a key back to the full transcript"
column: Done
order: 724
priority: medium
parent: null
branch: main-pane-a-summary-view-on-by-default-with
pullRequest: 718
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T11:20:56.151Z
updatedAt: 2026-12-22T13:17:47.680Z
finishedAt: 2026-12-22T13:17:26.158Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 2, builds on the turns module. One row per turn: what you asked, a folded 'worked 6m · 23 tools' row (expandable in place), then main's last message in full. Anything waiting on you is never folded. Default on; a key toggles summary/full (pick a free key from src/shared/keys/actions.ts, Alt+V suggested; keys-rule-2, help blurb), remembered per screen across a restart. Switching keeps the same message in view (the research notes Claude Code users objected when detail went missing). Keyboard first (conventions-rule-1). Screenshots via scripts/performance/screenshot.mjs. Docs: docs/chat/README.md and a decision entry.

<!-- comment 2026-12-22T12:50:25.938Z -->

Pull request #718 opened: Open the Claude screen on a summary view, with Alt+V back to the full transcript https://github.com/naeemba/dashboard/pull/718

<!-- comment 2026-12-22T13:16:08.851Z -->

Review loop converged, ready to merge. 2 rounds: round 1 fixed 6 threads in c8379889a (end-of-turn notices no longer folded, hidden selection moves to its stand-in, tests for walk/stand-in, stable key for opening-less turn, image/copy keys on a worked row, unused param); round 2 fixed 2 comment/field nits (4c1d7b92b, 99bbc0a56). Nothing rejected, no conflicts, CI green on the head commit. Design unchanged from the card.

<!-- comment 2026-12-22T13:17:25.988Z -->

Pull request #718 merged: Open the Claude screen on a summary view, with Alt+V back to the full transcript https://github.com/naeemba/dashboard/pull/718

<!-- comment 2026-12-22T13:17:47.491Z -->

Pull request #718 merged: Open the Claude screen on a summary view, with Alt+V back to the full transcript https://github.com/naeemba/dashboard/pull/718
