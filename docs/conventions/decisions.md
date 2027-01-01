# Conventions: decisions

Settled questions. Read the entry before re-litigating it.

## conventions-decision-1: The v3 look ships behind a setting, a screen at a time

The setting, the old drawing kept beside the new one and the theme that came with the look are
superseded on 2026-12-31 by conventions-decision-3: the v3 look is the only one. Moving a screen at
a time, onto tokens with names of their own, stands.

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

2026-12-26, agreed with the owner. Inter, variable, from `@fontsource-variable/inter`. The base
parts were measured on Inter, and on a system font the same button is a different width on each
machine. Its licence (OFL) goes out with the app as `licences/Inter.txt`, which `forge.config.ts`
copies into the resources.

## conventions-decision-3: The v3 look is the only look, with no setting

2026-12-31, the owner's: "it should be on and there is no setting, the old look should be dropped".
Behind `appearance.v3` every moved screen was drawn twice, and each screen still to move would have
been built and compared twice. So the setting, its row and every old drawing of a moved screen are
gone. A screen that has not moved keeps the one drawing it has.

A leftover `appearance` in settings.json does nothing: the schema still takes it, as no longer used,
so an editor does not underline it, and the next save drops it.

Near Black is the theme the app ships with. Default is a theme like any other, kept as `"default"`.
With the look off, Default was written as no theme at all, so someone who had picked it and someone
who never picked one have the same file, and both open in Near Black. No code can tell them apart;
picking Default once more keeps it.
