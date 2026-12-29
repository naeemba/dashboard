# Keys

Every shortcut is a row in one table, `ACTIONS`: the window's lookup, the
help dialog (Ctrl+H), the settings screen and the which-key strip all read it.
A project's views are `PROJECT_MODES`, one mode key each. Which feature a key or a
view belongs to is in [features](../features/README.md).

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

### Modes

A project is shown six ways and remembers which one you left it on, so jumping
to it lands you back in the same view. The six, less the browser where it is
turned off ([features](../features/README.md#turning-one-off)), are icons at the right end of the
title row, the one you are on lit. The pointer on an icon shows the view's name and its key, and a
click goes there the way its key does. The manager has tabs of its own, named along the top: its
terminals, its browser, the person's pages and More, which lists its other screens
([manager](../manager/README.md)). The terminals, browser and board keys land on the manager's own;
the nvim, notes and files keys do nothing there.

Main stays on the left of every view of a project
([app](../app/README.md#main-and-the-view)). A view's key shows it and puts the keyboard in it.
Pressed in main for the view already beside it, it moves the keyboard there; pressed inside that
view, it goes to what is in it (keys-rule-1). Ctrl+Shift+Space moves the keyboard between main and
the view, and on the terminals back to the worker you were last in, or the top open one when that
one is folded or closed; with every worker folded it stays in main. Ctrl+Shift+\ collapses main and
moves its keyboard to the view, or brings it back with the keyboard in it; from the view with main
collapsed, Ctrl+Shift+Space brings it back too. Beside a view other than the
terminals, main has all its own keys, the move-right key goes to the view, and the zoom, grow,
shrink and file-letter keys work; a key for the workers does nothing there, and types nothing
(`isIdle` in `src/shared/keys/lookup.ts`). Alt+1 goes to main from the workers only: in the other
views it is the view's own.

### The Claude screen beside the panes

Main and every worker are Claude screens, and a Claude screen's keys are heard
on the terminals view, and main's beside any view, while it has the keyboard. None ships on a
terminals key, so every pane key works from one: the selection walks the conversation on Alt+Up and
Alt+Down, so Alt+H/J/K/L move between panes; fast mode is Alt+Shift+F, so Alt+F zooms the pane;
unfold is Alt+Shift+O, so Alt+O puts the file letters up; and a new conversation is Alt+Shift+N, so
Alt+N names the pane. Where a rebind makes the two share a key, the screen answers it (`chatShadow`
in `src/shared/keys/lookup.ts`), the which-key strip leaves the hidden terminals row out, and the
settings screen warns. A binding written in the settings file keeps its key.

The box is a text box, so while it is being typed in it keeps every key one
moves its caret, selects or deletes with: an arrow, Home, End, Page Up or Down,
Backspace or Delete, with Shift or not and at most one of Ctrl, Cmd and Alt.
Cmd+Left and Right go to the line's start and end on a mac, Ctrl+Left and Right
jump a word elsewhere, and a terminals or global key on one of them fires only
from a shell, or from the screen while no box of it has the keyboard (an
attachment or a question's choices); Alt+H/J/K/L still move between panes from
the box. The screen's own keys keep theirs, so Alt+Up and Down walk the
conversation, not the box's paragraphs. The which-key strip leaves those rows
out there, and the settings screen says so after a rebind onto one
(keys-rule-3).

### Window zoom

Cmd+= (Cmd+Plus too: the zoom-in row takes Shift, `shiftToo`, as does the
pane grow key, Alt+=), Cmd+- and Cmd+0 zoom the whole window in, out and back
to 100%; Ctrl on Linux and Windows. They
walk `ZOOM_STEPS` in `src/shared/app/zoom.ts`, 80% to 200%, and say the new
level on the status bar. The level is the `zoom` line of the settings file, and
the window opens at it (keys-decision-5). Below 100% the title row's padding
grows to keep clear of macOS's traffic lights, which do not zoom; they sit
centred in the row only at 100%, higher in it above. A browser tab is placed at
the zoomed size, and a zoom key pressed in a web page zooms the app, then gives
the keyboard back to the page (docs/browser). Inside a dialog the keys do
nothing, like every other global key. Alt+F, the pane zoom, is a different
thing: one pane fills the page.

A binding names the physical key, not the character printed on it, so the zoom
keys sit where `=`, `-` and `0` are on a US keyboard. On a German layout the
key printed `+` is `]`'s, which is the next-project key; on French AZERTY `-` is
`6`'s. Rebind them on the settings screen.

### Quick open

Ctrl+P on a project's page opens a box over it that finds one of the project's
files by name: what git sees, tracked or untracked and not ignored, so
node_modules never floods it (drawer-decision-7). The query's letters match in order, spaces
ignored; a match inside the file's own name comes before one that needs its folder, then the tighter
match, then the shorter path. Each row is the name, its folder dim after it, with the matched
letters marked; the box shows the best 100. The arrows walk the rows, Enter opens the file in a tab
of the project's Files view (drawer-decision-10), its Edit row to nvim, or in VS Code when Settings
says so (nvim-decision-3), and Escape closes the box and gives the keyboard back to the page. On the
manager's page the key does nothing.

Ctrl+P is global, so a focused shell or nvim does not get it (keys-decision-6).
The box opens at once and fills when the list arrives, so what is typed right
after Ctrl+P lands in it, not in the pane; until then it says it is listing the
files, and a folder git sees no file in says so.

### The terminal panel's keys

While the terminal panel ([panes](../panes/README.md#the-terminal-panel)) has the keyboard, the
global keys and its own are heard, with copy, paste and clear line, and nothing of the view under it
(`panelHears` in `panel-actions.ts`, keyed on `panelFocused`). The settings screen asks it too, so a
height key never takes the copy key without a word.

### The changes panel's keys

While the [changes panel](../drawer/README.md#the-changes-panel) has the keyboard, the global keys
and its own are heard, with the numbered ones that go to a pane, and nothing of the terminals beside
it (`diffHears` in `diff-actions.ts`, keyed on `diffFocused`): the page still counts its pane as
focused, and Escape there stops a turn.

## Files

Folders: `src/shared/keys/`, `src/renderer/keys/`.

- Quick open: `src/renderer/app/file-match.ts` (the matching and ranking),
  `src/renderer/app/quick-open.ts` (the box and its file rows)
- Window zoom: `src/shared/app/zoom.ts` (the steps and the stored range),
  `window-zoom-actions.ts` (its rows), `src/renderer/app/window-zoom.ts` (a step kept and said)
- Pane layout: `pane-layout-actions.ts` (the zoom, grow, shrink and move keys'
  rows; what they change is in `docs/panes/README.md`)
- The terminal panel: `panel-actions.ts` (its toggle, its height keys and what it hears)
- Table and modes: `actions.ts`, `browser-actions.ts` (the browser screen's rows),
  `notes-actions.ts` (the notes screen's), `list-section-actions.ts` (the queues and feedback
  sections' rows), `modes.ts`
- Keystrokes: `binding.ts`, `shortcuts.ts`, `text-edit-keys.ts`, `lookup.ts` (which action a key is,
  shared so main asks it about a web page's keys), `src/main/browser/browser-keys.ts`,
  `keycaps.ts`, `test-key.ts`, `screen-view.ts` (which view answers a key the renderer
  leaves to the screen), `action-of.ts` (a screen's own kinds, for the views' exhaustive
  switches)
- Help and strip: `help.ts`, `shortcut-rows.ts`, `which-key.ts`,
  `which-key-view.ts`, `which-key-tracking.ts`, `which-key.css`

## Scenarios

- Given you are in nvim, when you press the nvim mode key, then nvim gets the keystroke.
- Given a dialog reads `event.key`, when Ctrl is held, then the dialog ignores the key.
- Given Caps Lock is on, when you press a dialog's letter key (`d`, `n`, `a`, `x`, a file hint),
  then it acts as the lower-case letter: every dialog reads it through `caselessKey` in
  `shortcuts.ts`.
- Given a project's page, when you press Ctrl+P, type `pag` and press Enter, then `page.ts` opens
  ahead of `pager-setup/index.ts`; Escape instead puts the keyboard back where it was.
- Given any screen, when you press Ctrl+H, then it lists the keys that screen hears and a blurb of
  at most 60 words saying what it is.
- Given you hold Ctrl, Cmd or Alt, when no key follows, then the strip names every key that modifier
  can still start.
- Given main's Claude screen has the keyboard, when you press Alt+J, then the keyboard moves to the
  worker below it; Alt+Down moves main's selection down its conversation instead.
- Given main's Claude screen has the keyboard, when you press Alt+F, then main fills the page;
  Alt+Shift+F turns its fast mode on or off instead.
- Given main's Claude screen has the keyboard, when you press Alt+N, then the pane's name box
  opens; Alt+Shift+N starts a new conversation instead.
- Given main's Claude screen has the keyboard, when you press Alt+O, then a letter sits over each
  file link; Alt+Shift+O unfolds the selected entry instead.
- Given main's Claude screen has the keyboard, when you press Cmd+Left on a mac or Ctrl+Left
  elsewhere, then the box's caret moves to the line's start or a word back; from a shell the same
  key moves to the previous terminal.
- Given a project on its board with the keyboard in main, when you press Ctrl+B, then the keyboard
  moves to the board, and Ctrl+Shift+Space brings it back to main.
- Given a project on its board with the keyboard in main, when you press Ctrl+Shift+\, then main
  goes, the board has the full width and the keyboard; again, and main is back with the keyboard in
  it.
- Given a project's terminals with the keyboard in main, when you click the empty space under the
  workers and type, then the letters still go to main.
- Given a project on its notes with the keyboard in main, when you click the margin round the text
  and type, then the letters go into the notes.
- Given a project on nvim with the keyboard in nvim, when you press Ctrl+N, then nvim completes a
  word.
- Given main's keyboard beside the board, when you press Alt+2, then nothing happens.
- Given you rebind a mode key, when you press the new key in that mode, then it passes through to
  the pane.
- Given the window at 100%, when you press Cmd+= twice and restart, then the app opens at 125%;
  Cmd+0 brings it back to 100%.
