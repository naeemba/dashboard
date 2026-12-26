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

Near Black is the look's own theme, as Default is today's (`shippedTheme` in `theme-choice.ts`).
Turn the look over and its own theme comes with it; any other theme stays. Settings hold colours and
not who chose them, so Near Black picked by hand with the look off counts as the look's own once it
is on.

## conventions-decision-2: The new look's font ships with the app

2026-12-26, agreed with the owner. Inter, variable, from `@fontsource-variable/inter`, for the v3
look and the welcome screen; the old look keeps the system's font. The base parts were measured on
Inter, and on a system font the same button is a different width on each machine. Its licence (OFL)
goes out with the app as `licences/Inter.txt`, which `forge.config.ts` copies into the resources.
