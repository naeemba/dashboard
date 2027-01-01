---
id: d9a14654-ce8a-458f-a829-1f59828a350c
title: "v3 look: the new look is the only look, with no setting and no old look"
column: Ship
order: 0
priority: high
milestone: v3
parent: null
branch: v3-look-the-new-look-is-the-only-look-with
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T15:22:19.574Z
updatedAt: 2027-01-01T09:43:26.698Z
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
