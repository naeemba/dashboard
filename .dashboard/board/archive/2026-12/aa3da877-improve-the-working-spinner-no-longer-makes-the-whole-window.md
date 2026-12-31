---
id: aa3da877-e962-4057-8b6c-246f9d501883
title: "[Improve] The working spinner no longer makes the whole window redraw"
column: Cancelled
order: 52
priority: medium
milestone: v3
parent: null
branch: improve-the-working-spinner-no-longer-makes
pullRequest: 887
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T15:08:31.925Z
updatedAt: 2026-12-31T17:08:40.830Z
finishedAt: 2026-12-31T17:08:40.830Z
---

- **Now:** with agents working, about half of all the frames the window drew had no other cause than a `chat-spinner` turning: about 150 style recalculations a second over all spinners. Measured on 2026-12-31 in an hour of normal work with 3 to 5 workers on 3.0.0-alpha.4.
- **Better:** a turning spinner on its own causes no style recalculation or frame on the window's main thread, or far fewer. It still looks like it is working, and stays still when the system asks for reduced motion.
- **If we leave it:** it costs battery and heat, more than speed.
- **Where:** `.chat-spinner` and `@keyframes chat-spin` in `src/renderer/chat/chat.css`, used in the live line, the working line and job cards.
- **Find first:** why the browser does this on the main thread was not found out. Do not guess.
- **Done when:** a before and after recording in a demo app (never the running app), with several panes working, shows the drop in frames caused only by the spinner, and the numbers are in the pull request.

<!-- comment 2026-12-31T15:45:04.093Z -->

Spec check. Read the card, every use of the spinner, scripts/performance, and the 12 recordings of 2026-12-31 the card's numbers come from (~/.cache/dashboard-profile-window). No file changed, nothing run in a demo. No question for the person; the builder needs these:

1. The "150 style recalculations a second" are not recalculations. They are invalidations, one per spinner per frame (53,196 in 360 s of recording = 148/s). Real recalculations (UpdateLayoutTree) averaged about 28/s, over everything. Comparing the demo's RecalcStyleCount with 150 would show a big "drop" with nothing fixed. Compare before with after from the same demo, never with the card's number. "About half the frames" holds: about 60% of commits.
2. The browser already recorded a reason, so start there. In the 14:08:53 trace a chat-spin animation on SPAN.chat-spinner has compositeFailed: 131072 (bit 17), also seen in 14:03:52. Decode it against the Chromium source of Electron 45.5.0 (CompositorAnimations failure reasons), not from memory. Not decoded here, and not shown to cover every spinner: most animations started before their trace did. The demo trace must start before the spinners do, with category blink.animations.
3. The stand-in model hides the effect. stand-in-model.mjs sends text every 40 ms to each working agent, so nearly every frame also has text as a cause, and a spinner-only count could be near zero before the fix. Record a quiet stretch: several panes with a turn or job going that writes nothing. The one-second clock still draws once a second.
4. No script in the repository counts spinner-only frames. cpuWindow in demo-instance.mjs gives total recalculations only. read-causes.mjs and record-window.mjs in the cache folder above do it. Use them on the demo's own port, never the running app's.
5. The card's list of places is short. The class is also on the agent screen's working line (agent-view.ts) and the running marks of the manager's queues (queues-view.ts), and chat-foot-refresh.busy uses the same keyframes on an svg (chat-foot.css). Changing @keyframes chat-spin changes that button too. Check all of them, and reduced motion on each.
6. "Or far fewer" has no number. Suggested: in the quiet recording, spinner-only frames go to about zero, or, if the cause cannot be removed, to the few steps a second the new look needs, with the reason in the pull request.

Related: 9972f449 (chat log layout) is separate work in chat-log-view.ts; leave it out. docs/performance/history.md takes a dated before/after section, as its cursor-blink entry of 2026-11-16 does.

<!-- comment 2026-12-31T15:45:08.295Z -->

Ship passed: Buildable, with no question for the person. The builder must read the comment first: the 150 a second are invalidations, not recalculations; the recordings already hold a failure code (131072) for the spinner; and the demo's stand-in model streams text all the time, so the before and after need a quiet stretch.

<!-- comment 2026-12-31T16:13:47.543Z -->

Built in commit 2de80d3bb, PR #887.

Cause: the spinners do not ask for frames; they already turn on the compositor. Mouse moves and timers ask for frames, and each frame restyled every spinner because its progress had changed. Failure code 131072 is Chromium's kAnimationHasNoVisibleChange (an animation nobody can see), not the cause.

Change: every spinner, and the refresh button, turns in 16 steps from one shared start: src/renderer/chat/spinner-steps.ts, called by one animationstart listener in renderer.ts. With reduced motion none runs.

Demo, four quiet agents, six spinners, 20 s a part, two runs each. Mouse moving: spinner-only frames 1151/1150 to 200/200; recalculations that restyled anything 1246/1258 to 244/245; main thread busy 93/90 to 45/39 ms a second. Left alone: spinner-only frames 33/34 to 32/26, no real change.

To know: total frames did not drop, also not with the animation off; the work in each did. The turn is 10 steps a second and was seen only in still pictures, so look at it in motion. The listener line in renderer.ts has no test. The waiting tab's waiting-pulse dot was not changed or measured, and has no card. pnpm check passed (exit 0). Measuring scripts and pictures: ~/.cache/dashboard-spinner/.

<!-- comment 2026-12-31T16:13:52.133Z -->

Doing passed: PR #887: spinners turn in 16 shared steps, so spinner-only frames with the mouse moving fell from about 1,150 to 200 in 20 s in the demo. Total frames did not drop, only the work in each, and the stepped motion still needs a look by eye.

<!-- comment 2026-12-31T16:14:01.539Z -->

Pull request #887 opened: [Improve] Turn the working spinners in steps so most frames restyle nothing https://github.com/naeemba/dashboard/pull/887

<!-- comment 2026-12-31T16:23:18.531Z -->

Review of PR #887 at 2de80d3bb: no problem found in the code, no commit added. All 7 CI checks pass, no conflict with main, marked ready for review.

One suggestion was posted and is resolved, by editing the description only: it now names the follow-up card for the waiting tab's dot (d5fa4e96-2ac8-4309-8f24-892f9cfbd1b4, Backlog, low). The same edit corrects the step rates: spinners 10 steps a second, the refresh button 16.

Seen in review: a small page in Electron 45.5.0 showed that CSS steps(16) alone saves nothing (240 recalculations in 4 s, same as linear), and this change gives 40, so the script is needed. The demo measurements were not run again.

Left for the person: look at a spinner in motion once. The mark has six spokes, so 16 steps may look like a jitter. If it does, set STEPS = 32 in src/renderer/chat/spinner-steps.ts and its test; by arithmetic, not measured, that is about 400 spinner-only frames in the 20 s mouse test, against 200 now and 1,150 before. The animationstart line in renderer.ts has no automated test, since the project has no DOM test environment.

<!-- comment 2026-12-31T16:23:23.067Z -->

Review passed: PR #887 is ready to merge once you have looked at a spinner in motion: the review found nothing to fix in the code and all 7 checks pass. If 16 steps look like a jitter, try STEPS = 32 in spinner-steps.ts.

<!-- comment 2026-12-31T17:08:32.709Z -->

Cancelled, #887 closed without merging. The smooth spinner already turns on the compositor and asks for no frames of its own. The cost was about 50 ms of each second, only while the mouse moves with six spinners on screen, which nobody would feel, and the stepped turn looked worse. The smooth spinner stays.
