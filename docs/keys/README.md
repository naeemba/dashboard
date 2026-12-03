# Keys

Every shortcut is a row in one table, `ACTIONS`: the window's lookup, the
help dialog (Ctrl+H), the settings screen and the which-key strip all read it.
A project's views are `PROJECT_MODES`, one mode key each.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

### Modes

A project is shown five ways and remembers which one you left it on, so jumping
to it lands you back in the same view. The five are named along the foot of a
project's page, the one you are on lit, and a click on a name goes there the way
its key does. The manager has six sections of its own, named along the top: its
list of what the panes want, a board of its own above every project's, one
command run across projects, a page of notes about none of them, what the
app itself has been doing, and the pane starts and jobs waiting. Two of the five
mode keys land on a section rather than doing nothing there — the board key and
the notes key. The browser key lands on the manager's own browser.

## Files

Folders: `src/shared/keys/`, `src/renderer/keys/`.

- Table and modes: `actions.ts`, `browser-actions.ts` (the browser screen's rows),
  `list-section-actions.ts` (the queues and feedback sections' rows), `modes.ts`
- Keystrokes: `binding.ts`, `shortcuts.ts`, `lookup.ts` (which action a key is,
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
- Given any screen, when you press Ctrl+H, then it lists the keys that screen hears and a blurb of
  at most 60 words saying what it is.
- Given you hold Ctrl, Cmd or Alt, when no key follows, then the strip names every key that modifier
  can still start.
- Given you rebind a mode key, when you press the new key in that mode, then it passes through to
  the pane.
- Given the command screen with projects marked, when you press Ctrl+Enter, then the command runs in
  a free or new pane of each.
