---
id: 9017016c-ff7c-4fb2-85cf-47b87d302aa3
title: "Main pane: a pinned 'Needs you' strip at the top of the Claude screen"
column: Review
order: 3
priority: medium
parent: null
branch: main-pane-a-pinned-needs-you-strip-at-the-t
pullRequest: 872
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T11:21:11.511Z
updatedAt: 2026-12-31T09:25:37.879Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 4. A strip above the conversation listing this project's needs-you items (src/shared/manager/needs-you.ts) plus main's open question, each walkable and Enter going to it. If main's last reply ends with a 'Decision:' block, show it too, but the strip must work without one (only this user's own setup makes main write it). Leaves when empty. Keyboard first, help (keys-rule-2), rule in a module with a test. Docs: docs/chat/README.md.

<!-- comment 2026-12-31T09:24:30.739Z -->

Built and opened as https://github.com/naeemba/dashboard/pull/872 (commit 46c9b9e66), not reviewed or merged. The strip over main's conversation lists main's open question, a Decision: from its last reply, then the project's needs-you items. Alt+Shift+Y enters and steps, arrows walk, Enter or click goes there, Escape returns to the box. Rule: src/renderer/chat/chat-needs.ts with a test; strip: chat-needs-strip.ts.
Seen: pnpm check passes. In a demo app the key, down arrow, Enter on a card and Enter on a decision worked. Not tried by hand: a click, Escape, an open question, the strip emptying while it holds the keyboard.
Known limits: a leftover-worktree row stays after you commit its files until the manager is next opened; a line starting Decision: counts anywhere in the last reply, not only at its end; shrinking main very short while the keyboard is in the strip leaves typing going nowhere until the box is clicked. Follow-up without a card: share the task panel's keyboard code (about 45 lines repeated).

<!-- comment 2026-12-31T09:24:34.608Z -->

Ship passed: The Needs you strip is built and open as PR #872 with pnpm check passing; it needs a human review, and a click, Escape, an open question and the strip emptying while focused were not tried by hand.

<!-- comment 2026-12-31T09:25:37.838Z -->

Pull request #872 opened: [Feature] List what needs you in a strip over main's conversation https://github.com/naeemba/dashboard/pull/872
