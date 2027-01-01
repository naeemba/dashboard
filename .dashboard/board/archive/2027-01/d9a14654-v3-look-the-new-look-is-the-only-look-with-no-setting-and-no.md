---
id: d9a14654-ce8a-458f-a829-1f59828a350c
title: "v3 look: the new look is the only look, with no setting and no old look"
column: Done
order: 866
priority: high
milestone: v3
parent: null
branch: v3-look-the-new-look-is-the-only-look-with
pullRequest: 889
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T15:22:19.574Z
updatedAt: 2027-01-01T11:26:37.445Z
finishedAt: 2027-01-01T11:26:01.726Z
---

Decided by the person on 2026-12-31: "it should be on and there is no setting, the old look should be dropped". This replaces conventions-decision-1 (the switch, off as shipped, with every moved screen keeping its old drawing beside the new one).

## Now

`appearance.v3` is off as shipped. The New look row under Settings, Appearance turns it on, and every screen that has moved is drawn twice, once per look.

## Better

- The app is always drawn in the v3 look.
- The New look row and the `appearance.v3` setting go.
- For every screen that already has both drawings, the old one is deleted: its code, styles and tests.
- A screen that has not moved yet keeps the one drawing it has, until its own card moves it.
- No key or behaviour changes.

## If we leave it

Every v3 look card still to come builds and compares the old look too.

## Order

After #886 (card 8ca3c296) is merged, and before every other v3 look card: c165cec3, 949dc491, 0100da78, f45ec24a, f1e95c29. They then no longer build or compare the old look.

## Done when

- A new install, and an install with `appearance.v3` set to false, to true or not at all, all open in the new look. The leftover setting in the file causes no error or warning.
- No code, style or test asks which look is on.
- A theme picked under the old look still works.
- The docs, the help and the settings docs no longer mention the switch, and a new decision says why it went.
- The parts demo page that opened from the settings row is either reachable another way or removed, and the pull request says which.
- Screenshots of the main screens, dark and light, show nothing broken where a moved screen meets one that has not.

## Not included

2.x is not touched.

## Where (main on 2026-12-31, before #886)

- Setting: `src/shared/settings/settings.ts`, `src/main/settings/settings-schema.ts`, `src/main/settings/settings-store.ts`
- Settings rows, the parts demo's row too: `src/renderer/settings/settings-sections.ts`, `settings-rows.ts`
- `isNewLook` and the `html.v3` class: `src/renderer/app/appearance.ts`. It is asked in `settings-view.ts`, `board-detail.ts`, `column-form-view.ts` and `card-pick-popup.ts`; the styles ask through `.v3`.
- Old drawings with a file of their own: `src/renderer/settings/settings-classic.ts`, and the classic look of the card's window (board/decisions.md)
- Screenshots: `--look` in `scripts/performance/screenshot.mjs` and `screenshot-plan.mjs`
- Docs: conventions-decision-1, settings-decision-3, and the README of conventions, settings, chat and performance

## Watch for

`storedTheme` in `src/shared/settings/theme-choice.ts` writes no name for a look's own theme. So someone who picked Default with the look off has the same file as someone who never picked a theme, and both would open in Near Black. The pull request says what happens to them.

<!-- comment 2027-01-01T09:45:24.936Z -->

Spec check. I read the card, the cards it blocks, the settings code, every place that asks for the look, the moved screens' styles and the docs. #886 is merged and is on this branch. No files changed, nothing run in the app. Nothing needs an answer from the person.

**Two lines of the card read against each other**

1. "A theme picked under the old look still works" and Watch for. A named theme and a custom colour map both survive. Someone who picked Default with the look off has no theme in the file, the same as someone who never picked one, so no code can tell them apart. Take Watch for as the exception: both open in Near Black, and picking Default once more writes "default" and stays. The pull request says so. Do not build a migration for it.
2. "No code asks which look is on" and "the leftover setting causes no error or warning". `settings.schema.json` refuses a name it does not know, so with the line simply removed, an editor underlines `"appearance": { "v3": true }` in the person's file. Keep `appearance` in the schema as "No longer used", as `review` is, and add it to `RETIRED_SECTIONS` in `settings-schema.test.ts`. That one line is no question about the look. The app itself passes over an unknown section already (`parseSettings`), and its next save drops it.

**Easy to break**

3. Taking `html.v3` off the front of a rule makes the rule weaker, and it can then lose to the old one. Example: `html.v3 body` in `tokens.css` sets Inter and `html, body` in `app.css` sets the system font; at equal weight the import order decides, and the app can fall back to the system font. `dialogs-v3.css` is also imported before `index.css`, `card-window-v3.css` before it too. So delete the old declaration a v3 rule replaces, and compare screenshots before and after with the look on: they should be the same.
4. See-through: `html.v3:not(.see-through)` in `frame-v3.css` must keep its `:not(.see-through)` half, or the desktop no longer shows through.
5. `html:not(.v3) .chat-send` in `chat-v3.css` hides the send button in the old look. Delete the whole rule. Stripped of its class it would hide the button for everyone.
6. The chat and the frame have one markup and two layers of styles, not two drawings. For them "the old one is deleted" means the declarations the v3 rules override; rules both use stay. Stylesheets stop at 600 lines of code, so `chat-v3.css` (450) cannot simply be poured into `chat.css` (784 with comments). Keeping the files apart is fine.
7. Some old-looking styles are still used: `.card-detail-chip` by the card search (`card-search.ts`, `dialogs.css`), `.card-detail-children` by the v3 card window, `.settings-swatch` and `.settings-edit-actions` by the v3 settings. Search each class before deleting it.

**Not in the card's Where list**

8. `toggled` in `settings-rows.ts` works the theme out again at every toggle, for the v3 row alone; the drawer and the welcome screen call it too. `shippedValues`, `resetRow` and `themeFrom` also take the look. The launch tidy's rule that writes "default" for a map holding only Default's colours has to stay.
9. Styles that ask outside the -v3 files: `tokens.css`, `app.css`, `chrome.css`, `which-key.css`. Tests: `settings-rows`, `settings-sections`, `settings-place`, `settings-store`, `theme-choice`, `screenshot-plan`.
10. Docs: also the root `README.md` (the New look row), board-decision-19 and `docs/board/README.md`, and the first scenario in `docs/conventions/README.md`. `help.ts` does not mention the switch. Mark the old decisions as superseded by the new one, as board/decisions.md does, and leave history, changelog and docs/research as they are: a decision saying why the switch went has to name it.
11. In `screenshot.mjs`, `--look` goes and the `default` theme is then Near Black.
12. #888 is open and changes `chat.css`, `chat-view.ts` and `agent-view.ts`. Whichever lands second has to merge the other.

The parts demo is the builder's choice, as the card says. Its settings row without the condition is the smallest change.

<!-- comment 2027-01-01T09:45:32.096Z -->

Ship passed: The spec is ready to build and nothing needs the person. Build from the card plus the spec check comment: people who had Default with the look off open in Near Black (no migration), 'appearance' stays in the settings schema as no longer used, and html.v3 rules get weaker without their prefix, so the old declarations they replace go with it.

<!-- comment 2027-01-01T10:47:34.922Z -->

Built and opened as pull request #889 (commit ed35aed00, pushed). Marked as needing a human review.

**Done:** the v3 look is the only look. The setting, the New look row, the old drawings and every check for the look are gone. 'appearance' stays in the settings schema as no longer used. conventions-decision-3 says why the switch went.

**Worth knowing**
- Someone who had Default with the look off opens in Near Black. Picking Default again sticks.
- The parts demo stays: the Base parts row under Settings, Appearance, now always shown.
- Reset everything now goes to Near Black.
- One visible fix came along: dragging a tab over the active tab shows the landing line again.

**Checked:** pnpm check passes on the commit (9631 tests passed, 3 skipped). Main screens looked at in dark and light, nothing broken; a worker and the column form in dark only. Pictures are in the pull request.

**Not tried:** the see-through window (opacity below 1) and macOS.

**Left:** #888 also changes chat.css, so whichever lands second merges the other. Changing one colour on Near Black makes the theme Custom, and resetting a colour then gives Default's value; no card for it yet.

<!-- comment 2027-01-01T10:47:40.102Z -->

Doing passed: The v3 look is the only look, with no setting and no old drawings left; pull request #889 is open and pnpm check passes. It needs a human review: 67 files, and anyone who had Default with the look off now opens in Near Black. The see-through window was not tried.

<!-- comment 2027-01-01T10:47:51.296Z -->

Pull request #889 opened: [Feature] Make the v3 look the only look, with no setting https://github.com/naeemba/dashboard/pull/889

<!-- comment 2027-01-01T11:25:19.990Z -->

Review loop on #889: ready to merge after a human review. CI passes on f4dd0d7a5 and the branch merges cleanly with main.

**Found:** nothing broken on screen. The styles of about 90 page states were compared before and after the change, on Near Black. 1 must fix and 2 suggestions, all fixed and resolved:
- History lines for the switch going, in docs/conventions and docs/settings (ad30ddcb3)
- Comments that still described the old look (da92098f8)
- Code and styles only the old look used (f4dd0d7a5). Checked in the stylesheets, not looked at in the app afterwards.

**Turned down:** none of the posted comments.

**Cards made, both in Backlog**
- 96e54f61-27f3-4c58-92e4-136f82a78f2e: on Near Black, change red and reset it, and you get Default's red. The bug is older, but #889 makes Near Black the shipped theme, so more people meet it.
- 4c9ff5a6-49aa-449a-8fa4-4037f1513065: `pnpm check` fails door-gh.test.ts and door-glab.test.ts on this branch, because a changed file's name holds "-token". Both pass alone and in CI.

**Not tried:** macOS, a real see-through window. A worker and the column form were not looked at in the light theme.

**For the person:** the human review, and the order with #888, which also changes chat.css: whichever lands second merges the other.

<!-- comment 2027-01-01T11:25:23.880Z -->

Review passed: #889 is ready to merge after a human review: 1 must fix and 2 suggestions were all fixed, and CI passes on f4dd0d7a5. Not tried: macOS and a real see-through window; whichever of #888 and #889 lands second merges the other.

<!-- comment 2027-01-01T11:26:37.445Z -->

Pull request #889 merged: [Feature] Make the v3 look the only look, with no setting https://github.com/naeemba/dashboard/pull/889
