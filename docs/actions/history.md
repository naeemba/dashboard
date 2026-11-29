# Actions: history

One line per merged change: date and why.

- 2026-11-29 — the input checks every noun's actions and the workers share moved from
  `pane/pane-input.ts` to `input.ts` at the folder root, since card, browser, project and session
  read them too, and `input.test.ts` fails a second copy of `isFilledText` anywhere in `src/main`
