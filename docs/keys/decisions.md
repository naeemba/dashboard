# Keys: decisions

Settled questions. Read the entry before re-litigating it.

## keys-decision-1: The three board-scope keys that do nothing on a project's board

Board scope is wider than the manager's board. Two keys pick a board and one
Escape goes back to the manager's list. All three are board scope, because the
manager's board *is* a board. A project's own board therefore hears them too,
where the first two have nowhere to go and Escape is swallowed by a
`setMode('manager')` that finds no manager view. Ctrl+H lists all three there
and they do nothing.

Moving them was considered and rejected:

- The two that pick a board do not move. `manager-page` is every section,
  so Cmd+Up on the overview, the queues or a page would swap
  which board waits behind them, with nothing on screen saying so.
- Escape does not move. `mode-manager` on `manager-page` puts it on the log
  screen, where `log-filter-reset` already holds it, and the shipped keys' clash
  test fails.

Watch for: the next thing that wants Escape on a project's board will not fire,
and will not say why.

## keys-decision-2: Ctrl+Q does nothing on the manager's screens but the overview

Ctrl+Q is global, so Ctrl+H lists it on every screen, and it closes the
project whose page you are on. The manager's page is not a project. Its list
has a highlight, so the key closes the highlighted project. Its other screens have
no highlight naming one project, so there is no project the key could mean.

Press Ctrl+B on the manager for its board, then Ctrl+Q. Nothing happens,
and Ctrl+H still says `Ctrl+Q  Close this project`.

`help.test.ts` cannot catch this. It checks that `mapShortcut` answers to every
key the dialog names, and `mapShortcut` does answer — with an action nothing on
those screens acts on.

## keys-decision-3: `MODE_KEYS` is gone

`src/shared/keys/modes.ts` holds `PROJECT_MODES`, which is what that table always was: the
views a project's page has, and so the modes `session.ts` restores a project
onto. The four mode keys are ordinary rows in `src/shared/keys/actions.ts`, so they can be
rebound, and the pass-through check runs against the action rather than the key.
Rebind Ctrl+T and the new key is what passes through.

`MODES` is `PROJECT_MODES` plus the manager's own two. A view added to `MODES`
but not `PROJECT_MODES` works until you restart, and then the app comes back on
terminals with nothing saying why.

## keys-decision-4: The which-key strip needs nothing from you

Hold Ctrl, Cmd or Alt without pressing a key and it names every key that
modifier can still start here. It is printed from `src/shared/keys/actions.ts` and filtered
by the same `hears` the window's lookup asks, so a row added there is on the
strip the day it exists — including a row that does nothing on that screen.
The blurb stays yours: the strip says what a key does, never what a screen is.

## keys-decision-5: Window zoom is kept in the settings file

The zoom keys write the new level to `settings.json` as `zoom`, so the next
launch opens at it. Chromium keeps a page's zoom only for the run, and a level
you chose and lost at every restart is one you press for again each morning.
The file is the one place the app keeps a choice, the settings watch already
carries a hand edit back to the window, and `withoutShipped` leaves 100% out of
it. A level outside 80% to 200% reads as 100%.

## keys-decision-6: Ctrl+P opens quick open even inside a shell or nvim

The quick-open row is global scope, so Ctrl+P opens the box with the keyboard
in a terminal pane or nvim instead of reaching them. Passing it through there
would mean the key works only off the panes, and on a project page the keyboard
is in a pane nearly all the time: the box would answer only on the board, the
notes and the browser.

What the panes lose has another key. A shell's Ctrl+P is the previous command,
which Up also does. nvim's is a line up in normal mode (`k`, Up) and the
previous completion in insert mode (Up in its menu). The key is a settings row,
`quick-open`, so a person who wants Ctrl+P in the panes rebinds the box. The
app already takes shell keys this way: Ctrl+S, Ctrl+O and Ctrl+Q are global.

keys-rule-1 does not cover it: that rule is about the key naming the mode you
are in, and Ctrl+P names no mode.

## keys-decision-7: The box keeps its caret keys; the pane keys stay on Cmd and Ctrl with an arrow

Cmd+Left and Right on a mac, Ctrl off one, switch terminals and are also how a text box moves its
caret by a line or a word. Two ways out were weighed on 2026-12-24 (card 27ea51eb): the Claude
screen's box wins while it is typed in (keys-rule-3), or the pane keys move to Cmd+Alt with an arrow
everywhere, as iTerm2 and Warp have them. The user chose the first.

Moving the pane keys would change a default every shell user has learnt, and Ctrl+Alt with an arrow
switches workspaces on GNOME, so off a mac the new key would often never reach the app. Keeping them
costs only the Claude screens: from a box being typed in, Alt+H/J/K/L move between panes instead.

## keys-decision-8: The terminal panel is Cmd+J on a mac and Ctrl+Shift+` elsewhere

Cmd+J is VS Code's panel key, and Cmd with a letter reaches no shell. Off a mac its twin is Ctrl+J,
which a terminal needs: it is the line feed, Enter to a shell and a new line in Claude Code's
prompt. keys-decision-6 took Ctrl+P because Up does the same; the new line in a prompt has no such
twin everywhere. Ctrl+Shift+J is the jump to what needs you.

VS Code's other key for its terminal is Ctrl with the backtick, the scrollback key here, so the
panel has Shift on it. xterm sends no bytes for Ctrl+Shift+backtick, so it costs a pane nothing.
It is a settings row, `panel-toggle`, for a keyboard that has the key somewhere awkward.

## keys-decision-9: The changes panel is Cmd+D on a mac and Ctrl+Shift+R elsewhere

Cmd+D is T3 Code's key for the same panel, and Cmd with a letter reaches no shell. Off a mac its
twin, Ctrl+D, is end of file: it closes a shell. R is for review; Ctrl with Shift and a letter sends
a shell nothing of its own.

Alt+V, VS Code, was heard only while Explorer's filter had the keyboard, and did nothing in a diff.
It is heard in the changes panel and the Files view now. A Claude screen keeps it for the summary
view: that key is older, and pressed far more often there.
