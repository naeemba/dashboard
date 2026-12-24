---
id: 4b19fc41-b73e-4307-a1c8-3e75b4b37a58
title: "v3 stage 1.5: turn the browser off in settings, the first feature with a switch"
column: Done
order: 758
priority: high
milestone: v3
parent: null
branch: v3-stage-1-5-turn-the-browser-off-in-settin
pullRequest: 758
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-10T16:13:09.212Z
updatedAt: 2026-12-24T23:18:52.994Z
finishedAt: 2026-12-24T23:17:51.745Z
---

Goal: the browser can be turned off, as the first feature with a switch. It proves the pattern for the others, which follow in stage 6. Builds on the feature list of the card before this one.

- Setting: on or off for the person, and a project may differ. The browser is on for new users.
- Off: its view, keys, help rows, status items, popups and tools are gone, not greyed out; its timers do not run; the text given to agents does not name it.
- A command of a feature that is off refuses with one line, 'the browser is turned off for this project', and so does a tool call from a session that started earlier. The predicate lives in one place and the message asks it (errors-rule-1).
- Data stays, sign-ins included, and is back when it is turned on again.
- A change counts at once, as the workers' settings do. Where that is not cheap, say what needs a new session.
- Where to switch: a row in the settings screen, reached and changed by keyboard (conventions-rule-1). Use the app's existing setting rows; the new look comes last.
- If another feature needs the one turned off, the screen says so first. Build this only as far as the list has such a case today.

Tests for the decisions; the screen is checked by hand in a separate copy of the app, with screenshots in the pull request.

Read first: docs/research/v3-plan.md, then parts 2, 3, 6 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Keep the change to this card; a second problem becomes a line in your report. Update the feature docs in the same pull request. Never test against the real userData or the real ~/.dashboard: use a copy of the app with its own folders.

<!-- comment 2026-12-24T22:14:04.084Z -->

From stage 1.4 (#756): a `dashboard-browser` skill written to the person's skills folder by an earlier launch stays on disk, so an agent still reads about the browser with it off. Some agent text also still names the browser, including the warning main gets when a brief names another browser. Both belong to this card. The app may remove only a skill it wrote itself and that is unchanged.

<!-- comment 2026-12-24T22:58:54.217Z -->

Pull request #758 opened: The browser can be turned off, for you or for one project https://github.com/naeemba/dashboard/pull/758

<!-- comment 2026-12-24T23:17:03.558Z -->

Converged, ready to merge. Two review rounds: 7 findings, all fixed, none open. The windows CI failure was a test writing a home path with forward slashes, fixed in aea02be8d; CI passed on that commit.

<!-- comment 2026-12-24T23:17:51.310Z -->

Pull request #758 merged: The browser can be turned off, for you or for one project https://github.com/naeemba/dashboard/pull/758

<!-- comment 2026-12-24T23:01:44.597Z -->

Pull request #758 opened: The browser can be turned off, for you or for one project https://github.com/naeemba/dashboard/pull/758

<!-- comment 2026-12-24T23:18:52.933Z -->

Pull request #758 merged: The browser can be turned off, for you or for one project https://github.com/naeemba/dashboard/pull/758
