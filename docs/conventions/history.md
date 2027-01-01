# Conventions: history

One line per merged change: date and why.

- 2026-09-09 #21 — Text the app draws reads in the direction it is written in (conventions-rule-2)
- 2026-10-06 #72 — Every screen outside the panes drawn as an app rather than a terminal
  (conventions-rule-3)
- 2026-11-09 #263 — Bidi plaintext reaches a worker's Claude screen: only the terminal is left out,
  not the pane (conventions-rule-2)
- 2026-11-09 #273 — conventions-rule-2 is a test, `text-direction.test.ts`, not two grep counts
- 2026-12-23 — Base parts and tokens for the v3 look, so a screen stops building its own buttons,
  lists and boxes with no padding scale (conventions-decision-1)
- 2026-12-26 — A menu of ticks joins the base parts, for the board's Display button: the menu there
  was closed on the first choice, so eight fields were eight openings
- 2026-12-26 — A choice row, a switch row and a group box among the base parts, for the welcome
  screen now and the settings screen later, and Inter with the app (conventions-decision-2)
- 2026-12-27 — A value control among the base parts, for the settings rows a value is typed in
- 2026-12-27 — The shared dialogs, the help, the which-key panel and the notices move to the v3
  look. A search list joins by its list and not its name, so one added later is never left in the
  old look
- 2026-12-31 — The app's frame moves to the v3 look: title row, rail, status bar and the panels with
  their headers, which say a pane's state in words. A pane's red and green borders stay
- 2026-12-31 — The v3 look is the only look, and the old drawings of the moved screens are gone:
  every screen still to move would have been built and compared twice (conventions-decision-3)
- 2027-01-01 — The changes panel and the terminal panel move to the v3 look: no other card covered
  them, so they would have stayed in the old look beside everything else
- 2027-01-01 — The board moves to the v3 look, the manager's boards with it, and the filter's rows
  take the base switch and value control
- 2027-01-01 — The manager moves to the v3 look: its strip, its screens and its foot line
- 2027-01-01 — The drawer, the Files view and its viewers, the browser's tabs and address bar, and
  the notes move to the v3 look
