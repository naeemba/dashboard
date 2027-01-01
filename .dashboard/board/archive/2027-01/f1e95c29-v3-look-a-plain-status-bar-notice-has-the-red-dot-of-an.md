---
id: f1e95c29-952f-45e1-ad35-e9698d38319e
title: "v3 look: a plain status bar notice has the red dot of an error"
column: Done
order: 882
priority: low
milestone: v3
parent: null
branch: v3-look-a-plain-status-bar-notice-has-the-r
pullRequest: 903
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-26T23:46:05.651Z
updatedAt: 2027-01-01T17:00:36.436Z
finishedAt: 2027-01-01T17:00:14.252Z
---

Found in the review of #819. In the v3 look a harmless notice in the status bar gets the same red dot as a failure. Give a plain notice a muted dot: src/renderer/errors/status-error.ts and src/renderer/app/chrome.css.

<!-- comment 2026-12-31T15:22:58.124Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). So this fix is made for the one look, with nothing to keep for a switch that is off. Start this card after d9a14654 is merged.

<!-- comment 2027-01-01T16:43:14.539Z -->

Spec check: clear enough to build, nothing for the person to answer. I read the code only; no file changed and the app was not run.

- The claim is true. In src/renderer/app/chrome.css the ::before rule on .error:not(:empty) is always var(--red), and status-error.ts gives its one span the class "error" for notices and errors alike. d9a14654 is merged (#889) and is in this branch, so the card can start.
- Trap: a line on the bar has three kinds, not two. notice() with stays or held passes kind null ("Dashboard vX is out", a download in progress), so a test for kind === "notice" leaves those red. Red is only for bar.shown.kind === "error"; everything else gets the muted dot (var(--muted)).
- Set it in draw() from bar.shown, not from the kind passed in: an error can stay shown over a newer standing line, and a held line comes back after an error clears.
- The .needs-notice pill in the title row shares the CSS rule and must stay red (green when finished).
- The comment above that rule in chrome.css says any status bar line is red; it has to change with it. docs/errors/README.md "On screen" does not mention the dot and needs a line.
- Side effect, not part of this card: connect-flow.ts line 72 sends a real failure (failureText) through showNotice, so a failed host connection will get the muted dot. Its fix is its own follow-up, since moving it to showError also changes its log level, lifetime and banner.

<!-- comment 2027-01-01T16:43:18.269Z -->

Ship passed: The spec matches the code and its dependency d9a14654 is merged. Build it so only a line of kind 'error' is red: standing and held notices have kind null and must be muted too.

<!-- comment 2027-01-01T16:52:05.048Z -->

Built in 8f7686fcc, PR https://github.com/naeemba/dashboard/pull/903 into main.

- status-error.ts: draw() puts the class 'plain' on the bar's span whenever the shown line is not kind 'error', so standing and held lines (kind null) are muted too, and an error keeps its red dot over a standing line behind it.
- chrome.css: .error.plain::before is var(--muted), and the comment above the shared rule is corrected. The .needs-notice pill is unchanged.
- docs/errors/README.md 'On screen' names the two dots.
- New test scripts/status-bar-dot.test.mjs (in scripts/ because a renderer test may not read a stylesheet): 6 tests, 5 fail without the fix.
- pnpm check passed on the final commit (9709 tests). Seen in the demo app with Ctrl+0 (Zoom 100%): red before, muted after, in the default theme and Mocha; pictures are in the PR. An error's red dot was not looked at in the app, only tested.

Left out, no card made yet: connect-flow.ts sends a failed host connection through showNotice, so it now has the muted dot.

<!-- comment 2027-01-01T16:52:08.865Z -->

Doing passed: Only an error has the red dot on the status bar now; every other line has a muted one. PR #903 is open and pnpm check passes.

<!-- comment 2027-01-01T16:52:16.251Z -->

Pull request #903 opened: [Fix] Mute the status bar's dot for a line that is not an error https://github.com/naeemba/dashboard/pull/903

<!-- comment 2027-01-01T16:59:43.967Z -->

Review loop on PR #903 at 8f7686fcc: ready to merge, no code changed.

- Four checks (right change, fits, simple, works) and a judge found nothing that has to change in this PR, so no review comments were posted.
- All 7 CI checks pass, no conflict with main, the PR is out of draft.
- Card made: b1b460cb-6ec3-4dbd-8c1a-6d6be01bf36e (Backlog, low). Three real failures are sent as plain notices, so they lose the red dot once this merges: a failed host connection (connect-flow.ts:72), a failed withdraw of a queued worker (chat-workers-view.ts:179), a refused reconnect (remote-client.ts:122 through renderer.ts:535).
- Turned down: moving five tests beside status-error.ts (taste); a test on the order of the two CSS rules (the order is right today, but moving the muted rule above the red one would turn every dot red with the tests still passing).
- Not looked at: an error's red dot in the running app. It is covered by tests only.

<!-- comment 2027-01-01T16:59:47.853Z -->

Review passed: PR #903 is ready to merge: the review found nothing to fix and all 7 checks pass. Three real failures sent as plain notices lose their red dot until card b1b460cb is done.

<!-- comment 2027-01-01T17:00:36.436Z -->

Pull request #903 merged: [Fix] Mute the status bar's dot for a line that is not an error https://github.com/naeemba/dashboard/pull/903
