---
id: c3dcd4c0-39b3-40e6-9c84-c26294216d9f
title: "[Bug] The worker count is missing when main is an agent other than Claude Code"
column: Done
order: 859
priority: medium
milestone: v3
parent: null
branch: bug-the-worker-count-is-missing-when-main-i
pullRequest: 880
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T11:31:22.428Z
updatedAt: 2026-12-31T12:28:02.360Z
finishedAt: 2026-12-31T12:28:02.360Z
---

- What happens: the line at the foot of main has no worker count when main is an agent other than Claude Code. The Running row in the strip over main takes its count from there, so it does not show either. Example: with Gemini as main and three workers running, the person sees To check but never "3 running".
- What should happen: the same count at the foot and in the Running row whichever agent is main, from one shared source. v3 must work fully without Claude. The row's other rules from #878 stay: never shown alone, and Enter opens the workers popup.
- How to see it: choose another agent for main, start workers, and look at the foot of main. Reported by the builder of #878; not checked by hand in the app.
- Where: `src/renderer/agents/agent-view.ts`. Likely cause, from reading the code only: this view never calls `followWorkers` or `showWorkers` (`src/renderer/chat/chat-workers-view.ts`); only `src/renderer/chat/chat-view.ts` does. So the other agents' screen has no workers popup either, and Enter on the row needs one. Confirm the cause first.
- Docs: `docs/chat/README.md` in #878 says such a main has no Running row; change that too.
- Order: build after card a8722abf (#878) has merged, since it changes the same code.
- Found in: https://github.com/naeemba/dashboard/pull/878

<!-- comment 2026-12-31T11:54:22.075Z -->

Spec check: ready to build, no question for the person. Read against the code on this branch, which has #878. Nothing was run in the app and no file was changed.

Cause confirmed from the code: agent-view.ts never calls followWorkers or showWorkers, never draws the count in its own drawFoot, and passes no `workers` to createNeedsStrip. The roster and queue behind the count do not look at which agent main is.

What the card leaves out or has wrong:
1. The workers key. agent-offers.ts has `workers: false, 'workers-withdraw': false`, so on an agent main Alt+W is not heard and the help lists it under "This agent does not offer". If that stays, the count shows but only a mouse, or the Running row when it happens to be there, opens the popup, against conventions-rule-1. Turn both on, answer 'workers' in agent-view's runCommand, and cover it in agent-offers.test.ts.
2. "One shared source" exists already: chat-workers-view.ts, with workerCount in worker-roster.ts. Do not build another. What would be copied is chat-view.ts's own wiring: openWorkers, footAnchor and the isWorkersOn check. Share that; without the check, a click on the count still opens the popup with the workers feature off.
3. agent-view's drawFoot skips a redraw when its key is unchanged, so the count must be in that key. Otherwise a worker finishes and the foot still says "2 working".
4. The same view draws worker panes. No main-only check is needed: their `slot` is a screen key that no worker has as dispatcher, so their count is empty, as on a Claude worker's screen.
5. "Gemini" cannot be picked: the recipes are Antigravity, Claude and OpenCode. Check with OpenCode or Antigravity.
6. Docs: besides docs/chat/README.md (the paragraph on the strip, "a main that is not Claude Code ... has no such row"), docs/agents/README.md "The screen" says what is on this foot. The comment on `workers?` in chat-needs-strip.ts goes stale too, and the field need not be optional any more.

There is no DOM test environment, so the foot, the popup and Enter on the row need a look by hand or through scripts/performance/screenshot.mjs, never the running app.

<!-- comment 2026-12-31T11:54:25.789Z -->

Ship passed: Ready to build: the cause is confirmed in the code and nothing needs the person's answer. The card misses that the workers key (Alt+W) is also turned off for other agents in agent-offers.ts; that and five smaller notes are in the comment.

<!-- comment 2026-12-31T12:06:11.169Z -->

Built in ee396be2c, open as https://github.com/naeemba/dashboard/pull/880 (human review needed).
Cause, as the spec check said: the count, popup, click and Alt+W were wired only in chat-view.ts, and agent-offers.ts turned the workers keys off. The wiring is now one createFootWorkers in src/renderer/chat/chat-workers-view.ts that both screens use; the count is in the agent foot's redraw key; both keys are on; docs/chat and docs/agents READMEs updated. All six notes of comment #1 are done.
Checked: pnpm check passes on the branch as it stood, 12 commits behind main; it merges with main without conflicts, but the checks were not run on that merge. The new test failed before the fix and covers the two keys only. Demo app with OpenCode as main and a made-up worker list: foot and Running row both say '3 workers: 3 working', Alt+W and Enter on the row open the popup, the count follows a worker finishing and goes with none left.
Not checked: a real agent or real workers (OpenCode could not start in the demo), and pressing the withdraw key.
Known limit: a closed screen's listener is never removed, so its conversation stays in memory until the window reloads. The Claude Code screen already did this; other agents' panes now do too. Worth a look in review.

<!-- comment 2026-12-31T12:06:14.985Z -->

Doing passed: Pull request #880 is open: the foot and the Running row count main's workers whichever agent is main, with the popup and Alt+W, from one shared createFootWorkers. pnpm check passes; seen in a demo with OpenCode as main and made-up workers, not with a real agent.

<!-- comment 2026-12-31T12:06:25.014Z -->

Pull request #880 opened: [Fix] Count main's workers whichever agent main is https://github.com/naeemba/dashboard/pull/880

<!-- comment 2026-12-31T12:26:42.738Z -->

Review of #880: ready to merge at 41caf4455. All CI checks pass, no comment is open, no conflicts with main.

Fixed:
1. Must fix (b1bd0d7b2): a closed pane's conversation stayed in memory until the window reloaded. Confirmed by reading the code. One shared cause: createFootWorkers in src/renderer/chat/chat-workers-view.ts never dropped its subscription. The Claude Code screen already leaked through the same call before #880. The callback now removes itself at the first worker, queue or usage change after its screen left the page, so both screens let go. New chat-workers-view.test.ts failed before the fix and passes now.
2. Suggestion (41caf4455): the missing line in docs/agents/history.md.

Second leak, different and older cause, not fixed here: a one-second timer (chat-live-line-view.ts on both screens, chat-task-strip.ts on the Claude Code screen) keeps a pane that was closed while its agent was working. Card ff364dc5-38b6-496b-b73a-3108085299f2, Backlog, high. Until it is done, not every closed pane is let go.

Left as it was: with the workers feature turned off while workers are open, the foot still shows the count, and a click on it does nothing. The Claude Code screen already did this.

Not checked: memory in the real app (no heap snapshot), a real agent as main with real workers, and pressing the withdraw key.

<!-- comment 2026-12-31T12:26:46.726Z -->

Review passed: #880 is ready to merge: the closed-pane leak had one shared cause in createFootWorkers and is fixed for both screens, and all checks pass. Panes closed while their agent is working still stay in memory through an older timer, card ff364dc5; memory was not measured in the app.

<!-- comment 2026-12-31T12:28:02.360Z -->

Pull request #880 merged: [Fix] Count main's workers whichever agent main is https://github.com/naeemba/dashboard/pull/880
