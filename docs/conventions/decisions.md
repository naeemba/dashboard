# Conventions: decisions

Settled questions. Read the entry before re-litigating it.

## conventions-decision-1: The v3 look ships behind a setting, a screen at a time

Linear is the reference, measured rather than guessed. The parts and tokens came first, and each
screen moves onto them in a change of its own. Until all have moved, the app would be half one look
and half the other, so `appearance.v3` is off as shipped and a moved screen keeps its old drawing
for when it is off.

The new tokens stand beside today's under names of their own (`--base-*`, `--space-*`). Changing
`--muted` or `--radius` in place was rejected: turn nothing on, open the board, and its cards would
already have moved.

Near Black is the look's own theme, used when no theme was chosen. A theme somebody chose stays, on
either look (`shippedTheme` in `theme-choice.ts`).
