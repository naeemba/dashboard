---
id: 96e54f61-27f3-4c58-92e4-136f82a78f2e
title: "[Bug] Resetting one colour of an edited theme gives Default's colour, not that theme's"
column: Done
order: 870
priority: high
parent: null
branch: bug-resetting-one-colour-of-an-edited-theme
pullRequest: 892
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2027-01-01T11:10:09.001Z
updatedAt: 2027-01-01T13:59:39.656Z
finishedAt: 2027-01-01T13:58:49.829Z
---

- What happens: with Near Black, the shipped theme, change red to #123456. All 22 colour rows then show a default beside them, though one was changed. Press r on red and it becomes #cc6666 (Default's red), and the theme stays Custom.
- What should happen: only red is marked as changed, and r gives back Near Black's #eb5757, so the theme is Near Black again. Today the way back is the Theme row.
- How to see it: on a fresh install, Settings, Appearance, change red to #123456, then press r on it. Any other built-in theme but Default (Catppuccin Mocha, say) does the same after one colour is edited, and did before #889. #889 makes Near Black the shipped theme, so everyone who never picked a theme now gets it.
- Watch for: using the shipped theme's colours in both places is not enough. Someone whose own map was laid over Default would then get Near Black's colour on a reset. The map does not say which theme it started from.
- Where: `resetRow` in `src/renderer/settings/settings-rows.ts` and `shippedValues` in `src/renderer/settings/settings-sections.ts`, both read `THEME`
- Found in: the review of https://github.com/naeemba/dashboard/pull/889 (card d9a14654)

<!-- comment 2027-01-01T13:18:37.573Z -->

Spec check, by reading the card against the code (nothing run in the app, no file changed). The bug is as described: resetRow and shippedValues both read THEME (Default) for every colour under a Custom theme. No question for the person. Three gaps, each with a way to build it:

1. The card says the map does not name its starting theme, but not how to find it. Work it out from the colours: docs/settings/README.md and the top of src/shared/settings/theme-choice.ts already say the theme is worked back out of them and never kept beside them, and a stored name would not help maps already saved. Suggested rule: the built-in that more than half of the colours (12 of 22) still match, ignoring upper and lower case as builtInThemeOf does, else Default. Two built-ins share at most one colour (compared all of them), so no map can match two. A small map laid over Default still resolves to Default.
2. The limit of that rule, to accept and not solve: change 11 or more of Near Black's 22 colours and r gives Default's again, as today. With a bare "most matches wins" instead, a wholly own map that happens to share one #ffffff with a theme would get that theme's colours, the case the card warns about.
3. Put the rule in one function in theme-choice.ts that resetRow and shippedValues both call, or the default shown and the one r gives can differ. Comments and docs that go stale: "laid over Default" above canReset and in resetRow, and the README's "Colours have one only in a map of your own". The file format does not change: a stored map is still laid over Default (themeFrom, withoutShipped), so leave those.

Tests to have: Near Black and Catppuccin Mocha with red edited (only red changed, reset gives the built-in back), two colours edited and one reset (the other stays), the same after a save and a reopen, and { red, blue } over Default still giving Default's red (already in settings-rows.test.ts).

<!-- comment 2027-01-01T13:18:44.742Z -->

Ship passed: The card matches the code and can be built with no answer from the person. The one gap, how to tell which theme an edited map started from, has a rule on the card: the built-in that more than half of the colours still match, else Default, in one function both places call.

<!-- comment 2027-01-01T13:41:35.908Z -->

Built in commit 022e7e092, pull request https://github.com/naeemba/dashboard/pull/892.

Cause: resetRow and shippedValues used Default's colours for every edited theme. Both now call startingColours in src/shared/settings/theme-choice.ts: the built-in that more than half of the colours still match, else Default (the rule of comment 1). File format unchanged; stale comments and docs/settings/README.md updated.

Seen in a demo instance: Near Black with red #123456 marks only red; r gives #eb5757 and the Theme row says Near Black again. Before and after pictures are in the pull request.

Tests added: Near Black and Catppuccin Mocha with red edited; two colours edited and one reset (Near Black), also after a save and a reopen. { red, blue } over Default was covered already.

Checks: pnpm check had typecheck and lint pass, 9646 tests passed and 1 failed: sandbox-switches.test.ts could not create its sandbox sockets on a loaded machine; the file passes alone (15 of 15). The README check wants a README change; the pull request has the readme-ok label instead.

Accepted limit: with 11 or more of the 22 colours changed, r gives Default's again.

<!-- comment 2027-01-01T13:41:39.967Z -->

Doing passed: Fixed in https://github.com/naeemba/dashboard/pull/892: only the edited colour is marked, and r gives back the starting theme's own colour. Tests, typecheck and lint pass, except one sandbox test that failed under load and passes alone; README check is answered with the readme-ok label.

<!-- comment 2027-01-01T13:41:51.250Z -->

Pull request #892 opened: [Fix] Reset a colour of an edited theme to that theme's own https://github.com/naeemba/dashboard/pull/892

<!-- comment 2027-01-01T13:58:15.745Z -->

Review loop on https://github.com/naeemba/dashboard/pull/892: ready to merge.

The review found the code correct and matching the card, with one Must fix: no test held the rule in startingColours ("more than half of the colours match, else Default"). Fixed in eb44bc164, tests only, with two checks in src/shared/settings/theme-choice.test.ts: an own map that only shares #ffffff with Near Black gives Default, and Near Black with 10 of 22 colours changed still gives Near Black. Each was seen to fail when the threshold is changed.

Nothing turned down, no new cards, no open comments. All CI checks pass on eb44bc164 and there is no conflict with main. pnpm check passed locally too (9649 tests), including the sandbox test that failed under load before.

Not done: the settings screen was not tried by hand again in this review; the evidence for it is the pictures in the pull request.

<!-- comment 2027-01-01T13:58:20.042Z -->

Review passed: PR #892 is ready to merge: the one problem found, a missing test for the rule that picks the starting theme, is fixed in eb44bc164, and all checks pass with no open comments.

<!-- comment 2027-01-01T13:59:39.656Z -->

Pull request #892 merged: [Fix] Reset a colour of an edited theme to that theme's own https://github.com/naeemba/dashboard/pull/892
