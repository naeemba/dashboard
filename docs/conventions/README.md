# Conventions

Cross-cutting rules every screen outside a terminal is held to: keyboard first,
`dir="auto"` on every box, `hidden` against the stylesheet, and 600 code lines
a file. Also the base parts and tokens the v3 look is drawn from. Owns
`src/renderer/parts/`, `text-direction.test.ts`, which holds conventions-rule-2,
`hidden-rule.test.ts`, which holds conventions-rule-3, and the `max-lines` rule
in `eslint.config.mjs` and `stylesheet-size.test.ts`, which hold
conventions-rule-4 for code and stylesheets.
`CLAUDE.md` carries keyboard first in one line and points at its id here; the
other three are held by their checks and not repeated there (workflow-decision-8).

## Base parts

The v3 look, the app's only one (conventions-decision-3), is built from the parts in
`src/renderer/parts/` and moves in a screen at a time. A screen that has moved uses these and builds
no control of its own; one that has not keeps its one drawing until its own change moves it:

| For | Use | From |
|---|---|---|
| An action with a name | `baseButton`: `main` for the one a dialog is for, `bare` beside it | `button.ts` |
| An action everyone knows by its icon | `baseIconButton`; its name is the tooltip | `button.ts` |
| A property of a thing: column, priority, branch | `fieldRow`; the label is not drawn, only its tooltip; pressable only when given something to do | `button.ts` |
| A choice in a form, its label beside it | `selectControl` | `button.ts` |
| A value that is typed, or changed with the arrows, in a row | `valueControl`; the row is what is pressed | `button.ts` |
| The menu a `fieldRow` or a `selectControl` opens | `chooseOption`, on `anchored-popup.ts` | `select.ts` |
| A list of things to turn on or off, from a button | `tickOptions`; Enter, Space, a click or a digit ticks a row and the menu stays open | `select.ts` |
| A title or a description edited in place | `editableText`, `multiline` for a description | `editable-text.ts` |
| A small fact on a card or a row | `chip`; pressable only when given something to do | `button.ts` |
| A priority or a column | `drawGlyph` of `priorityGlyph` or `columnGlyph` | `glyphs.ts` |
| Settings or choices that belong together | `groupBox`, around rows | `rows.ts` |
| One of a few choices, each with its sentence | `choiceRow`, in a `groupBox` whose role is `radiogroup` | `rows.ts` |
| Something on or off | `switchRow`; `baseSwitch` is its switch alone | `rows.ts` |
| Any other row of a box: a select control, keycaps | `plainRow` | `rows.ts` |
| Arrow keys over the parts shown in a dialog | `walkParts` | `walk-parts.ts` |

Every pressable part is a `<button>`, so Tab, Enter, Space and the disabled state are the browser's.
Its states are in `parts.css`: rest, hover (a fill), keyboard focus (a blue ring), open or being
typed in, and disabled. A box ends as the board's always have: Enter or Escape commits one line,
Escape commits many, and leaving the box commits either (`text-editor.ts`, which the board's editor
is too). In a menu a digit takes its row.

The tokens, for the parts and for any layout around them:

- **Spacing** `--space-4` to `--space-32`: 4 and 6 inside a control, 8 and 12 inside a row or a
  card, 16 to 32 between groups.
- **Radius** `--radius-key`, `-row`, `-card`, `-popup`, `-panel`, `-composer` and `-round`, each
  named for what it is on; buttons and chips are round.
- **Type** The font is Inter, which ships with the app (conventions-decision-2). `--type-small`,
  `-row`, `-reading` and `-title`, each with its `-line` height, and `--weight-normal`, `-medium`
  and `-heavy`.
- **Elevation** `--elevation-button`, `-popup` and `-dialog`, each with the thin line round it.
- **Colour** `--base-strong`, `--base-text` and `--base-muted` for text; `--base-frame` under the
  panels, `--base-raised` for a card, `--base-overlay` for a menu; `--base-line`, `--base-ring`,
  `--base-hover` and `--base-selected` laid over any of them; `--base-raised-hover` for a button
  under the pointer.

The scales are `parts/tokens.css`. The colours and shadows depend on the theme, dark or light, so
`baseTokens` in `src/renderer/app/theme-tokens.ts` works them out, and its test holds the text to
the same contrast as the other screens' tokens under every built-in theme, on the hover and selected
fills too. Where the theme's foreground cannot reach it on a fill, as Solarized Dark's cannot, the
text goes a step past the foreground and the fill stays. In `src/renderer/app/dialogs-v3.css` every
search list takes the look's surface by itself, whatever opened it, and any other dialog by its
name; inside any of them but the card window, the settings screen and the sheets to read, the other
screens' colour names mean the look's colours, so its rules in `dialogs.css` need no copy. The card
window and the settings screen have rules of their own, in `src/renderer/board/card-window-v3.css`
and `src/renderer/settings/settings-v3.css`. Moved so far: the card window, the settings screen, the
filter, the search lists, the question and the box to type in, the help, What's new, updates, the
worktree list, the Claude screen with its sheets, and the app's frame: the title row, the rail, the
status bar, and the panels of main, the workers and the view beside main, with the pane headers
(`src/renderer/app/frame-v3.css`), the changes panel (`src/renderer/drawer/diff-panel.css`), the
terminal panel (`src/renderer/panes/terminal-panel.css`), the board, the manager's too
(`src/renderer/board/board.css`), the manager: its strip, foot line and every screen of its own
(`src/renderer/manager/`, `src/renderer/markets/markets.css`), the drawer's panel, the Files view
and the viewers (`src/renderer/drawer/`), the browser's tabs and address bar
(`src/renderer/browser/browser.css`), and both notes pages and nvim's frame
(`src/renderer/app/index.css`). Outside a dialog, the which-key panel, and the two notices in the
title row and the status bar, whose colour is a dot beside plain words.

To see every part live, press Enter on the Base parts row of the settings screen's Appearance
section (`parts-demo.ts`). It is drawn in the theme that is on.

## Scenarios

- Given a settings.json that still holds `appearance.v3`, on or off, when the app opens, then it is
  drawn as with no such line, and nothing is said of it.
- Given a modifier held that starts nothing, when the which-key panel has no rows,
  then it paints nothing.
- Given a field row with the keyboard on it, when you press Enter, then its menu opens on the
  current value, and closing it puts the keyboard back on the row.
- Given a menu is open, when you press 3, then its third row is taken.
- Given a description being typed, when you press Escape, then it is kept and the dialog stays open.
- Given a list of rows, when you click one, then the selection moves there and it does what Enter
  does there.
- Given a new text box, when you type a Persian card title, then the caret stays with the text.
- Given a class that sets `display`, when an element with it is `hidden`, then it disappears because
  a `[hidden]` rule sits in its stylesheet's foot block.
- Given a file of 601 code lines, when `pnpm exec eslint .` runs, then it fails on `max-lines`;
  comments and blank lines do not count.
- Given a stylesheet of 601 code lines, when `pnpm test` runs, then `stylesheet-size.test.ts` fails.
