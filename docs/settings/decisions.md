# Settings: decisions

Settled questions. Read the entry before re-litigating it.

## settings-decision-1: The search wants every word, not letters in order

The picker dialogs rank by letters in order (`ranked`), which suits a short name. A settings row is
searched by its name, its sentence, its line in the file and the titles over it, and in a text that
long nearly any few letters turn up in order: of the 262 rows on Linux, `font` is in the text of 2
and its letters are in order in 65. So the search uses `hasEveryWord`, as the log's filter does:
each typed word must appear somewhere in the text, inside a longer word too, so `ceil` finds
`ceilingMinutes` and the list narrows as a word is typed.

## settings-decision-2: One section at a time, not one long page

One page with the side list following the scroll was turned down. Keys alone is about 200 rows, so
Terminals and shell, the section after it, would start 200 rows down.

## settings-decision-3: The sections are not behind `appearance.v3`

conventions-decision-1 has a screen moved to the new look keep its old drawing for when the switch
is off. This was a change of structure, not that move: the sections, the search and the resets are
wanted under either look, and keeping the one long list as well would mean two screens to add every
setting to. The screen uses the v3 spacing, radius and type tokens with today's dialog colours.
Moving its colours and its switch to the new look is a change of its own, and that one follows
conventions-decision-1.

## settings-decision-4: Escape in a row's box cancels, unlike the board's

Escape used to keep what was typed, as the board's title editor does, so the two screens agreed. The
user, 2026-12-25, saw no way to save in a bare box: "Enter saves, Escape cancels, and say so on the
row". So the box has Save and Cancel under it, each with its key. **Leaving the box by a click still
keeps the text**: a click elsewhere is not a cancel, and what was typed would be lost with no word.
