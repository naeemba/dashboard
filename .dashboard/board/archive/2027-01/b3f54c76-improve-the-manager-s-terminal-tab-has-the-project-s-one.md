---
id: b3f54c76-6cd3-4182-8b4c-4606953f46bb
title: "[Improve] The manager's Terminal tab has the project's one + button and empty hint"
column: Done
order: 886
priority: low
milestone: v3
parent: null
branch: improve-the-manager-s-terminal-tab-has-the
pullRequest: 907
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2027-01-01T17:24:53.412Z
updatedAt: 2027-01-01T18:02:36.346Z
finishedAt: 2027-01-01T18:02:02.181Z
---

- Now: the manager's Terminal tab shows three buttons, New Terminal, New Claude and New Agent. With no worker open it has no line that names a + button.
- Better: the same as a project's Terminals view: one + button that opens the list of three, and with no worker open, the line that says so and names the + button.
- If we leave it: the same action looks different on the manager and on a project.
- Where: `newPaneControl` in `src/renderer/app/chrome-bars.ts` answers 'buttons' for the manager, and its test is `chrome-bars.test.ts`. The `no-workers` line is added in `src/renderer/app/page.ts`, for projects only. With 'buttons' gone, its branch and the `.add-pane` styles may have no use left.
- This changes an earlier decision: item 27 of `docs/app/main-on-the-left-spec.md` kept the manager's three buttons, and card 3cc2d13a (#832) built it that way. Update the comments and docs that say so.
- Related: card 3cc2d13a, https://github.com/naeemba/dashboard/pull/832

<!-- comment 2027-01-01T17:26:07.763Z -->

Asked for on 2027-01-01, before alpha 6: this replaces item 27 of the main-on-the-left spec for the manager's three buttons. Everything else on the manager page stays as it is.

<!-- comment 2027-01-01T17:27:00.915Z -->

Spec check: read the card against the code and docs; nothing was changed or run. No question for the person, and the card's claims about the code are right. Three things it leaves out, all safe for the builder to settle:

1. The help dialog is not in its list. The terminals blurb in src/renderer/keys/help.ts (line 27) says "+ (New on the manager) opens yours". Left alone, help tells you to look for a New button the manager no longer has. Drop the bracket (keys-rule-2).
2. Where the no-workers line goes matters. The manager's terminals are built by addTerminals in page.ts, and built again on a host change; buildPage, where the line is added now, is not its path. Move the line into fillTerminals, which both call, after the workers list (the stylesheet hides it with .workers:not(:empty) + .no-workers, so it must be the next sibling). Added anywhere else, it can be missing after switching host, or stay on screen beside an open worker.
3. Places that still describe the three buttons: docs/panes/README.md lines 47-60 (two sentences) and the criterion near line 292 ("a project's terminals with no worker"), docs/app/main-on-the-left-spec.md item 27, and comments in chrome-bars.ts, chrome.css (line 82) and page.ts (line 749). docs/panes/history.md gets a new line; its 2026-12-29 line stays.

Clean-up confirmed: .add-pane is used only by the three buttons (chrome.css, including its [hidden] line, and frame-v3.css), so it can go. newPaneControl then needs no isManager argument and has one answer besides nothing. The + button's list already works on whichever page is in front, so the manager needs no new wiring. How it looks is a check by hand or screenshot: there is no DOM test environment.

<!-- comment 2027-01-01T17:27:08.148Z -->

Ship passed: The card can be built as written and needs no answer from the person. The builder should also fix the help dialog's '(New on the manager)' in help.ts and add the no-workers line in fillTerminals, which the manager's terminals and a host change both go through; the comment lists the docs to update.

<!-- comment 2027-01-01T17:48:25.429Z -->

Built in 70407d809, https://github.com/naeemba/dashboard/pull/907. The manager's Terminal tab has one + button (showsNewPaneControl in chrome-bars.ts), and the no-workers line is added in fillTerminals in page.ts, so a host change keeps it. The three buttons and .add-pane styles are gone; help.ts, the panes README and history, and spec item 27 are updated. pnpm check: tests, typecheck and lint pass; its README step fails only because help.ts changed, README.md is still right, so the PR has the readme-ok label. Seen in the demo app in both themes: button and line with no worker, line gone with one open. Not checked by hand: clicking + on the manager to open its list, and switching the manager's host.

<!-- comment 2027-01-01T17:48:29.353Z -->

Doing passed: The manager's Terminal tab has the project's + button and no-worker line, in PR #907. Tests, typecheck and lint pass and the demo app shows it; clicking + on the manager and switching its host still need a check by hand.

<!-- comment 2027-01-01T17:48:50.403Z -->

Pull request #907 opened: [Feature] Give the manager's Terminal tab the one + button https://github.com/naeemba/dashboard/pull/907

<!-- comment 2027-01-01T18:01:30.168Z -->

Review loop on #907 at 70407d809: four reviewers and a judge found nothing to fix, so no code changed and no cards were made. All CI checks pass, it has no conflicts with main, and it is marked ready. The code for clicking + on the manager and for switching its host was read and looks right, but nobody has tried either in the app: both still need a check by hand.

<!-- comment 2027-01-01T18:01:34.519Z -->

Review passed: PR #907 is ready to merge: the review found nothing to fix, all CI checks pass and there are no conflicts. Still to check by hand: clicking + on the manager's Terminal tab, and switching the manager's host.

<!-- comment 2027-01-01T18:02:36.346Z -->

Pull request #907 merged: [Feature] Give the manager's Terminal tab the one + button https://github.com/naeemba/dashboard/pull/907
