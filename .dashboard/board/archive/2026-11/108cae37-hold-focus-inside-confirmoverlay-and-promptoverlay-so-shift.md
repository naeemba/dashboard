---
id: 108cae37-1920-49da-98d3-53e21813ee21
title: Hold focus inside confirmOverlay and promptOverlay so Shift+Tab cannot leave them
column: Done
order: 239
priority: medium
parent: null
branch: hold-focus-inside-confirmoverlay-and-prompt
pullRequest: 298
updatedAt: 2026-11-16T10:28:07.545Z
finishedAt: 2026-11-16T10:28:07.545Z
---

confirmOverlay and promptOverlay in src/renderer/app/overlay.ts hold no focus: Shift+Tab is a modified key, so answerKeys lets it through, and focus moves to the last focusable element before the overlay (a prompt box or a pane) while the sheet stays up. An Escape meant to cancel the dialog then reaches the page behind it. Fix with a shared focus hold in overlay.ts, as viewerOverlay does with its focusin listener; no key handling changes, so keys-rule-1 is untouched.

Issue: https://github.com/naeemba/dashboard/issues/182
Review: https://github.com/naeemba/dashboard/pull/180#discussion_r4438105899

<!-- comment 2026-11-09T16:44:18.150Z -->

Tracks issue #182 (https://github.com/naeemba/dashboard/issues/182). confirmOverlay and promptOverlay still do not call holdFocus on main as of ad100b60.

<!-- comment 2026-11-16T09:30:18.319Z -->

From main-dashboard: the PR description says 'Closes #182' (GitHub issue #182). Run the checks, including pnpm typecheck and a Windows-safe test (path.join, or a win32 guard). Do not bump the version.

<!-- comment 2026-11-16T09:36:13.505Z -->

PR #298 opened. confirmOverlay holds on the dialog, promptOverlay on its input. Five other sheets still leak on Shift+Tab: filed as a follow-up card. No DOM test is possible here, so it needs a hand check in the app.

<!-- comment 2026-11-16T09:36:46.598Z -->

Pull request #298 opened: Hold focus inside the confirm and prompt dialogs https://github.com/naeemba/dashboard/pull/298

<!-- comment 2026-11-16T10:01:46.684Z -->

PR #298 review loop: converged, ready to merge. Ended floor-addressed after 2 rounds: 7 findings fixed, 0 rejected. First merged main in (abc7fe01) and hand-resolved a conflict in this card file. Fix commits d483700e and 3b0fd51a. Nobody re-reviewed the last low/nit fixes (a comment in overlay.ts and a re-wrap in docs/keys/hard-rules.md). CI on 3b0fd51a: 5/5 passed.

<!-- comment 2026-11-16T10:28:07.519Z -->

Pull request #298 merged: Hold the focus in every dialog openOverlay builds https://github.com/naeemba/dashboard/pull/298
