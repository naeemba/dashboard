---
id: 0cade6c9-e3b5-409c-920f-1962e03e4d25
title: Folded and scrolled-out worker screens still repaint while you type
column: Done
order: 791
priority: medium
parent: null
branch: folded-and-scrolled-out-worker-screens-stil
pullRequest: 795
assignee: Naeem Baghi
agent: terminal 9
createdAt: 2026-12-22T22:26:45.056Z
updatedAt: 2026-12-25T23:04:42.620Z
finishedAt: 2026-12-25T23:04:42.620Z
---

The paint gate from #725 holds a Claude screen's paint only while it is under [hidden]. A folded worker (.pane.folded > .chat is display: none) and a worker scrolled out of the .workers column still run paint every 80 ms and reveal every frame, with markdown and innerHTML each time. Fold a worker mid turn and type in main on the same page: the renderer does its markdown work under every key you type. Fix: the IntersectionObserver chat-view.ts already has on the log becomes the gate's onScreen port (true until the first callback); closest('[hidden]') stays for seen() only. Issue: https://github.com/naeemba/dashboard/issues/726 Review: https://github.com/naeemba/dashboard/pull/725#discussion_r5024786561

<!-- comment 2026-12-25T22:08:03.344Z -->

Overlap with #790 (e0dd55f1, worker cards with a state dot): no shared functions, but the two meet in behaviour. #790 redraws the header's state dot from onTurn, which it calls only in drawFoot, and drawFoot runs in the gated paint. With this card's fix a folded worker paints nothing until it is unfolded, so its dot, still visible on the folded bar, would stay on "working" after the turn ended. Whichever merges second should call onTurn where the turn changes (chat-view.ts receive, agent-view.ts update), not from the paint.
Not covered here: a worker behind a zoomed pane still paints, since an IntersectionObserver does not see that it is covered.

<!-- comment 2026-12-25T22:14:34.540Z -->

Pull request #795 opened: Hold a folded or scrolled-out worker screen's paint until it is back in view https://github.com/naeemba/dashboard/pull/795

<!-- comment 2026-12-25T22:56:22.048Z -->

Converged, ready to merge: #795 after 4 review rounds, CI green on b75437ef2. The loop added two things to the card's fix: a sheet opened from an out-of-view worker keeps updating, and a key pressed on an out-of-view worker paints it first. None of it was tried by hand in the app. Workers covered by a zoomed pane still paint: https://github.com/naeemba/dashboard/issues/798. #790 is still open: whichever of the two merges second must redraw the state dot where the turn changes, not from the paint.

<!-- comment 2026-12-25T23:03:31.289Z -->

Tried #795 (b75437ef2) in a separate packaged copy with a stand-in agent. Sheets keep updating over a scrolled-out worker; the task key, select-up and messages popup reach the newest entry on scrolled-out and just-unfolded workers; a finished reply is whole within about 0.1 s of coming back with the scroll kept; folded, scrolled-out and hidden-page workers paint nothing while streaming. No code change. Still ready to merge.

<!-- comment 2026-12-25T23:04:42.389Z -->

Pull request #795 merged: Hold a folded or scrolled-out worker screen's paint until it is back in view https://github.com/naeemba/dashboard/pull/795
