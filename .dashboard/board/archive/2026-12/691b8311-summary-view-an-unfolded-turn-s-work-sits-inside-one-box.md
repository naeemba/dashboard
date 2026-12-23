---
id: 691b8311-db79-4272-a5a8-a437f135139f
title: "Summary view: an unfolded turn's work sits inside one box under its \"worked\" row"
column: Done
order: 738
priority: medium
parent: null
branch: summary-view-an-unfolded-turn-s-work-sits-i
pullRequest: 735
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T00:21:17.467Z
updatedAt: 2026-12-23T01:20:48.670Z
finishedAt: 2026-12-23T01:20:48.670Z
---

User, 2026-12-23, with a screenshot of a main Claude screen in the summary view: after unfolding "worked 31s · 4 tools", the thinking and tool rows show at the same level as the row they came from, "there is no way to indicate these are the children of worked... an expand button that contains the area wouldn't be better?"

Want:
1. An unfolded turn's work (thinking, tool calls, their results) is drawn inside one contained block under its "worked" row: indented, with a left rule or a background that sets it apart, and the block ends visibly before the turn's reply.
2. The "worked" row is the block's header and its toggle; a fold control at the block's end too, so a long block folds without scrolling back up.
3. Nested work (a subagent's tools, a thinking block's text) stays inside the parent block, one level deeper.
4. Keyboard: the unfold key and Enter act on the header as now.
Docs: the chat feature README's summary-view section; screenshots via scripts/performance/screenshot.mjs.

<!-- comment 2026-12-23T00:54:47.426Z -->

Pull request #735 opened: Draw an unfolded turn's work in one box under its worked row https://github.com/naeemba/dashboard/pull/735

<!-- comment 2026-12-23T01:06:06.744Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed: the fold-the-work row leaking into the full view (51023ed7b), plus a redundant heading.open and a docs clarification (2c3aaf1d6). Re-review left nothing open. CI is green on the head commit.

<!-- comment 2026-12-23T01:20:48.600Z -->

Pull request #735 merged: Draw an unfolded turn's work in one box under its worked row https://github.com/naeemba/dashboard/pull/735
