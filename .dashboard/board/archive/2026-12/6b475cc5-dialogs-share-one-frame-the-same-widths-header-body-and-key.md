---
id: 6b475cc5-cea1-46ca-a32d-b9920ff1054c
title: "Dialogs share one frame: the same widths, header, body and key-hint footer"
column: Done
order: 731
priority: high
parent: null
branch: dialogs-share-one-frame-the-same-widths-hea
pullRequest: 729
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T21:49:35.592Z
updatedAt: 2026-12-23T00:22:47.565Z
finishedAt: 2026-12-23T00:22:47.565Z
---

User, 2026-12-23, with screenshots of the board's card search (/) and an opened card: "the dialogs are not unified and do not have clean sizes, each one is doing its own thing and no wrapper around them, we need to clean up the UI for dialogs and improve them."

Want:
1. One dialog frame every overlay uses (card search, card, filter, help, settings dialogs, prompts, the manager's): a title row, a scrolling body, a footer for the key hints, and a few fixed widths (small, medium, large) with a max height. Find every dialog first (src/renderer/app/overlay.ts and its callers) and list them in the PR.
2. Move each dialog onto it; no dialog keeps its own size or padding rules.
3. Layering stays as browser-rule-1 says (a child of the body).
4. Before/after screenshots of each dialog via scripts/performance/screenshot.mjs.
Docs: the app README, a decision entry for the frame and its sizes.

<!-- comment 2026-12-23T00:07:21.043Z -->

PR #729 opened without the before/after screenshots: screenshot.mjs refused every run, because an electron instance from the main checkout (--user-data-dir=/tmp/dp) held ports 9433/9434 the whole session. The key sequences are in the PR body.

<!-- comment 2026-12-23T00:07:23.231Z -->

Pull request #729 opened: Every dialog shares one frame: title row, scrolling body, key hints, four widths https://github.com/naeemba/dashboard/pull/729

<!-- comment 2026-12-23T00:21:36.672Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 5 threads: 2 medium (a click beside the image closes the viewer again; the usage popup no longer runs off the right edge at medium width) and 3 nits (CSS size reasons, first h2 margin in help, README small row). Round 2 re-review found nothing. CI is green on the head commit. Still open: the before/after screenshots, which screenshot.mjs refused because of a port clash (comment #1).

<!-- comment 2026-12-23T00:22:47.428Z -->

Pull request #729 merged: Every dialog shares one frame: title row, scrolling body, key hints, four widths https://github.com/naeemba/dashboard/pull/729
