---
id: 670358ca-051b-4b97-8d6f-101e04f0d030
title: "Browser: a tab an agent holds scrolls, loads and answers when it is not the visible one"
column: Done
order: 16.796019900497512
priority: high
parent: null
branch: browser-a-tab-an-agent-holds-scrolls-loads
pullRequest: 584
createdAt: 2026-12-07T13:43:26.524Z
updatedAt: 2026-12-07T14:14:40.247Z
finishedAt: 2026-12-07T14:14:40.247Z
---

- new-crm worker: `window.scrollTo(0,700)` in a held tab moved the page but fired 0 scroll events over several seconds (visibilityState visible), so a scroll-driven header never updated and 4 screenshots showed stale state. The worker suspected a bug in the pull request, and the check ended "tested with simulated scrolling".
- accounting main: six tabs opened in one message; `browser_eval --until` failed in 5 of 6 ("was not true in tab 2 in 20 seconds", "tab 5 did not answer Runtime.evaluate in 15 seconds") and the same pages answered two minutes later; browser_read straight after go returned "~10 tokens" twice.

browser-decision-9 records frames for the one-pixel view but not scroll events or loading. Reproduce both in a held, non-visible tab first. Wanted: a held tab fires scroll events and finishes loading as a visible one does (whatever throttling causes it is turned off, or the app drives it); if one cannot be fixed, the verb's answer says so and the dashboard-browser skill names the workaround. Record what was measured in docs/browser.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:00:42.263Z -->

Pull request #584 opened: Browser: each held tab gets a pixel of its own, and eval says when a tab draws no frame https://github.com/naeemba/dashboard/pull/584

<!-- comment 2026-12-07T14:12:25.225Z -->

Review loop on #584: converged, ready to merge. 2 rounds, no conflict with main. Round 1 found one thing: the frame check after browser eval waited the protocol's 15 seconds on a page with an alert open or a fake clock; commit 6447e9a9 races it against two seconds and counts a page that has not said as drawing (tests and browser-decision-9 updated). Round 2 re-review left 0 threads open. CI passed on the head commit. Nothing changed in what the card asked for or its design.

<!-- comment 2026-12-07T14:14:40.211Z -->

Pull request #584 merged: Browser: each held tab gets a pixel of its own, and eval says when a tab draws no frame https://github.com/naeemba/dashboard/pull/584
