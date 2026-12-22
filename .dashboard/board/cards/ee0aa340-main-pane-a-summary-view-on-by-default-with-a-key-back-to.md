---
id: ee0aa340-bc3a-4fd1-a01e-6cfbf94a5604
title: "Main pane: a summary view, on by default, with a key back to the full transcript"
column: Review
order: 5.5
priority: medium
parent: null
branch: main-pane-a-summary-view-on-by-default-with
pullRequest: 718
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T11:20:56.151Z
updatedAt: 2026-12-22T12:50:26.040Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 2, builds on the turns module. One row per turn: what you asked, a folded 'worked 6m · 23 tools' row (expandable in place), then main's last message in full. Anything waiting on you is never folded. Default on; a key toggles summary/full (pick a free key from src/shared/keys/actions.ts, Alt+V suggested; keys-rule-2, help blurb), remembered per screen across a restart. Switching keeps the same message in view (the research notes Claude Code users objected when detail went missing). Keyboard first (conventions-rule-1). Screenshots via scripts/performance/screenshot.mjs. Docs: docs/chat/README.md and a decision entry.

<!-- comment 2026-12-22T12:50:25.938Z -->

Pull request #718 opened: Open the Claude screen on a summary view, with Alt+V back to the full transcript https://github.com/naeemba/dashboard/pull/718
