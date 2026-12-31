---
id: 9017016c-ff7c-4fb2-85cf-47b87d302aa3
title: "Main pane: a pinned 'Needs you' strip at the top of the Claude screen"
column: Done
order: 851
priority: medium
parent: null
branch: main-pane-a-pinned-needs-you-strip-at-the-t
pullRequest: 872
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T11:21:11.511Z
updatedAt: 2026-12-31T10:54:02.241Z
finishedAt: 2026-12-31T10:54:02.241Z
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

<!-- comment 2026-12-31T10:31:17.672Z -->

Review loop on #872 finished after 5 rounds: 15 findings fixed, none rejected, no review thread left open, no conflict with main. Head is 1563887c7. The last commit got a final check, not a full re-review. The pull request is still a draft, so there was no CI to wait on; mark it ready, let CI pass, then merge.
Design change to decide on: in a pane up to 1200px tall the whole Needs you strip is hidden while main has an open question, though this card asked for that question to be listed in it. The question's own box is still on screen; the other items are out of sight until it is answered. In a pane up to 520px tall the strip also gives way to the task strip.

<!-- comment 2026-12-31T10:34:04.858Z -->

The person accepted on 2026-12-31 that the strip hides while a question is open in a pane up to 1200px tall.

<!-- comment 2026-12-31T10:54:02.241Z -->

Pull request #872 merged: [Feature] List what needs you in a strip over main's conversation https://github.com/naeemba/dashboard/pull/872
