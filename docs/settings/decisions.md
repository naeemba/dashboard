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

Superseded on 2026-12-31 by conventions-decision-3: there is no switch, and one drawing.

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

## settings-decision-5: A settings.json that does not read stops the launch

2026-12-27, the user's. One comma too many read as the defaults. The launch then found no host
token, made one and saved: theme, font, keys, profiles and rules were gone, with no copy and no
word. The file read again after that, so main, which a rule had held to the sandbox, opened as a
Claude screen with none.

**The app does not start, says the file, the line and the mistake, and leaves the file alone. No
save writes over such a file while the app runs either.**

- **Only a file that is there and does not read as JSON, or holds no object.** No file is a new
  user. A file that reads with a wrong value starts as before, on the default for that line.
- **Not opening on the defaults with a line on the bar**, as a `.env` that does not load does: the
  file says what may run outside the sandbox, and a main opened without it has already started.
- **Checked before anything else is read or written.** The launch writes the worktree record back
  with every pane cleared, so a stop after it would lose the pane each running worker is in.
- **The line is the app's own finding** (`json-mistake.ts`), not `JSON.parse`'s: for a comma before
  a closing `}` that names the line after, and for some mistakes no line at all.
- **It names a setting, never its value**, and nothing falls back to `JSON.parse`'s message, which
  quotes the file: a comma missing after `host.token` would put the token in the box, in the log and
  in the terminal of an agent that runs `dashboard workers`.

## settings-decision-6: The schema is a file beside settings.json, written at launch

An editor has to find it with no network, and it has to be the installed version's. A web address is
neither. The copy inside the app's own folder is at another path on each system, and on Windows at a
new one after each update. So each launch writes it beside settings.json, where
`"$schema": "./settings.schema.json"` finds it, and only when it differs.

- **The app does not add the `$schema` line.** The file holds what the person chose, and a launch
  must not show up in a dotfiles repository as a change to it. Where the whole folder is in one, the
  schema does show up there, once a version: the cost of this choice.
- **It marks a name the app does not know**, which the app itself passes over: a misspelt setting
  is otherwise never told.
- **It is written by hand in `settings-schema.ts`, and tested against the parser**: every setting
  has its line, and each is asked with some thirty values both ways.
