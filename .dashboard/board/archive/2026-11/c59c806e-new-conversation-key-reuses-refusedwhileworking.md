---
id: c59c806e-0d9d-4a70-9129-ae78bcab7ff7
title: New-conversation key reuses refusedWhileWorking
column: Done
order: 404
priority: medium
parent: null
branch: new-conversation-key-reuses-refusedwhilewor
pullRequest: 464
createdAt: 2026-11-28T21:35:37.601Z
updatedAt: 2026-11-29T08:25:32.123Z
finishedAt: 2026-11-29T08:25:32.123Z
---

Whole-app review 2026-11-29.
Problem: chat-screen-dispatch.ts:68-73 has `refusedWhileWorking(screen, then)`: `working(screen.transcript(), screen.askCount())` plus the notice `Claude is still working. Escape stops it; then ${then}.`, used by /resume, /branch and /rewind. chat-view.ts:727-730 types the same condition and sentence again for the `new` key. Main's session.reset (src/main/actions/session/reset.ts:10-20) has no busy check, so these two renderer copies are the only places the refusal lives. errors-rule-1 forbids a second copy.
What happens: widen the busy test, for example to count a background task, and /resume refuses mid-turn while the new-conversation key goes ahead and closes the session. Reword the sentence and the key keeps the old wording.
Root fix: export refusedWhileWorking from chat-screen-dispatch.ts. In chat-view.ts make the branch `if (command === 'new' && !refusedWhileWorking(commandScreen, 'start the new conversation')) { ... }`, using the CommandScreen already built as `commandScreen` (chat-view.ts:621).
Deleted: the inline working() check and its sentence at chat-view.ts:728-729.
Guard: if chat-screen-dispatch has a test, add a case that refusedWhileWorking refuses while a turn runs and gives the notice with the `then` text; the key itself is checked by hand.
Files: src/renderer/chat/chat-view.ts, src/renderer/chat/chat-screen-dispatch.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:09:20.793Z -->

Overlap: PR #457 (Move single-process modules out of src/shared) also edits src/renderer/chat/chat-view.ts and src/renderer/chat/chat-screen-dispatch.ts, but only their foot-choices import lines (chat-view.ts:19, chat-screen-dispatch.ts:10). This card changes the chat-screen-dispatch import beside it in chat-view.ts (line 18) and the refusal at chat-view.ts:728-731, so at worst a one-line import conflict for whichever lands second.

<!-- comment 2026-11-29T01:17:07.466Z -->

Pull request #464 opened: Refuse the new-conversation key through refusedWhileWorking https://github.com/naeemba/dashboard/pull/464

<!-- comment 2026-11-29T01:29:34.898Z -->

Main's note for the review: the mid-turn bookkeeping added in registerChatSessions (marked on prompt send and on session_state_changed, cleared on idle/end) has no test. Under workflow-rule-2 that branch belongs in a small decision module beside a .test.ts, with the closure only wiring it. Known gap, accepted: a hosted session taken back after a restart reads as idle until its next state event.

<!-- comment 2026-11-29T02:26:00.330Z -->

Review loop: converged, ready to merge (floor-addressed after 2 rounds). Round 1 fixed 3 findings (ff71606b). Round 2's 2 low/nit findings were fixed too (5d0ae69c: the chat-sessions:read and chat-prompts:read mid-turn refusals now share the guard from resume.ts/rewind.ts, with a test; 3980bc23: mid-turns.ts added to the docs/chat README Files list). The final check accepted both. Merged main in (d951fdf5) to fix an import conflict in chat-screen-dispatch.ts. CI passed on the head commit. Locally src/main/testing/source-files.test.ts fails, but it fails the same way on origin/main (READS_RAW_TEXT is missing input.test.ts and read-once.test.ts), so it needs a fix on main. Scope: the PR goes past the card's renderer-only fix and also refuses resume/rewind/reset mid-turn in main's session actions (mid-turns.ts).

<!-- comment 2026-11-29T08:25:32.089Z -->

Pull request #464 merged: Refuse a change of conversation mid-turn in main's session actions https://github.com/naeemba/dashboard/pull/464
