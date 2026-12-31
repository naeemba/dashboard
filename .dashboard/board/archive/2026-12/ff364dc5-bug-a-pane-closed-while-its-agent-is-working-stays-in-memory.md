---
id: ff364dc5-38b6-496b-b73a-3108085299f2
title: "[Bug] A pane closed while its agent is working stays in memory until the window reloads"
column: Done
order: 862
priority: high
parent: null
branch: bug-a-pane-closed-while-its-agent-is-workin
pullRequest: 882
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T12:12:57.950Z
updatedAt: 2026-12-31T14:40:23.335Z
finishedAt: 2026-12-31T14:40:05.079Z
---

- What happens: you close a worker pane in the middle of a turn, or while a job or task it waits on still runs. Its whole conversation stays in memory until the window reloads. The same happens when you see a worker working, go to another project, it finishes there, and its pane closes before you look at it again. What should happen: a closed pane's conversation is let go.
- How to see it: read from the code, not measured. Close a pane mid-turn in a demo app (never the running one), take a heap snapshot, and look for its screen.
- Cause: a one-second setInterval that only a later draw stops. A closed or out-of-view screen's paints are held back (src/renderer/chat/chat-paint-gate.ts), so that draw never comes. The task strip's timer draws itself and keeps finding the task running.
- Where: src/renderer/chat/chat-live-line-view.ts:58 (every agent's screen) and src/renderer/chat/chat-task-strip.ts:114 (the Claude Code screen only).
- Likely fix: each timer's tick clears its own interval when its element is no longer in the page (!element.isConnected).
- Order: a different cause from the one being fixed in #880 (the workers watcher in chat-workers-view.ts). Both are needed before every closed pane is let go. It was there before #880.
- Found in: https://github.com/naeemba/dashboard/pull/880

<!-- comment 2026-12-31T14:07:40.027Z -->

Spec checked against the code by reading; nothing run or measured, no files changed. No problem that blocks building.
Confirmed: both timers (chat-live-line-view.ts:58, chat-task-strip.ts:114) are stopped only by a later draw. The live line's tick goes through the paint gate, which owes the paint once the screen is out of view, so it never stops. The strip's tick redraws itself and stops only when it has no rows. Closing a pane (discardPane in app/page.ts) removes the element and tells the screen nothing. #880 is already in this branch.
The isConnected fix is safe: hiding, folding, zooming and reordering keep a pane on the page, and a new screen is put on it well before the first one-second tick. It also covers a closed project's main and a main redrawn for another agent.
For the builder:
- Check in the interval's callback, clear the interval and set ticking back to 0. Do not stop merely because the screen is out of view: it must still tick when it comes back.
- Both branches need a test. chat-workers-view.test.ts shows the way with a stubbed element, as there is no DOM in tests.
- Heap snapshot: the cache clock (chat-cache-clock.ts) can hold a closed Claude screen up to a minute more, and the workers watcher until the next worker change. Wait over a minute after the close and cause a worker change first, or the fix looks as if it failed.
- The plain demo never calls a model, so it has no turn to close in the middle of. Use the stand-in model or sent chat events (scripts/performance).

<!-- comment 2026-12-31T14:07:44.453Z -->

Ship passed: The card's cause, places and likely fix all hold in the code, and nothing needs the person's answer. Notes on testing it and on taking the heap snapshot are in the comment.

<!-- comment 2026-12-31T14:12:59.991Z -->

Fixed in c1735efe4, pull request https://github.com/naeemba/dashboard/pull/882.
- Cause as on the card: two one-second timers that only a later draw could stop.
- Change: the live line and the task strip now share src/renderer/chat/chat-second-clock.ts, which stops itself at the first tick after its element has left the page. It keeps ticking for an open pane that is out of view.
- Tests: chat-closed-screen.test.ts, one per view, both failing before the fix. No separate test for a pane that finished out of view and was then closed; it goes through the same check.
- pnpm check passes in full (9595 tests).
- Not done: no heap snapshot, so the memory itself is not measured. chat-cache-clock.ts can still hold a closed pane briefly, but ends by itself, so it was left alone.

<!-- comment 2026-12-31T14:13:03.807Z -->

Doing passed: The live line's and task strip's timers now stop within a second of their pane closing, so they no longer hold its conversation; tests cover both and pnpm check passes. Not measured with a heap snapshot. https://github.com/naeemba/dashboard/pull/882

<!-- comment 2026-12-31T14:13:11.751Z -->

Pull request #882 opened: [Fix] Let go of a conversation closed while its agent works https://github.com/naeemba/dashboard/pull/882

<!-- comment 2026-12-31T14:39:21.164Z -->

Review loop on #882 finished at ef2a09674: ready to merge.
- Review: no bug found and nothing that must be fixed. Two suggestions, both fixed and resolved.
- 65483c5e5: the live line's test now counts the ticks (it stayed green with a clock that never ticked). The file is now src/renderer/chat/chat-second-clock.test.ts, beside its module.
- ef2a09674: docs/chat/history.md says "An agent's screen", as the live line is on every agent's screen.
- Turned down: nothing. New cards: none.
- pnpm check passes (9595 tests) and all 7 CI checks pass. No conflict with main.
- Still not measured: no heap snapshot, so the memory being let go is shown by the timers ending in the tests, not seen in the app.

<!-- comment 2026-12-31T14:39:25.590Z -->

Review passed: Ready to merge: the review found no bugs, its two suggestions (a stronger test, a docs line) are fixed, and all CI checks pass on ef2a09674. The memory itself was not measured with a heap snapshot. https://github.com/naeemba/dashboard/pull/882

<!-- comment 2026-12-31T14:39:54.398Z -->

Pull request #882 merged: [Fix] Let go of a conversation closed while its agent works https://github.com/naeemba/dashboard/pull/882

<!-- comment 2026-12-31T14:40:23.335Z -->

Pull request #882 merged: [Fix] Let go of a conversation closed while its agent works https://github.com/naeemba/dashboard/pull/882
