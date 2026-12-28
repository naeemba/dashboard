# Keys: hard rules

The one-line rule is in `CLAUDE.md`, or the entry names the check that holds it;
this is what breaking it looked like.

## keys-rule-1: Mode keys pass through

The mode keys switch modes, except when they name the mode you are already in
and the keyboard is in it. There they are ignored and the pane gets the keystroke. Ctrl+N is nvim's
autocomplete and Ctrl+T is the shell's transpose; take them and Ctrl+N mid-word
throws you out to the terminal grid instead of completing the word. You leave a
mode by naming a different one. From a project's main, beside the view, the same
key moves the keyboard into the view instead (`passesThrough` in `lookup.ts`): main's box has no use
for it, and the view would be a key away with nothing saying which.

Inside an overlay the key goes nowhere — a dialog has focus, so no pane can
receive it. Every sheet `openOverlay` builds holds that focus, and gives it
back to whatever in the dialog had it last. Two things move the focus out to
the pane behind while the sheet stays up, so the Escape meant to cancel the
dialog reaches the pane instead: the keyboard (Shift+Tab, a modified key no
dialog reads) and code (a `--remote` join, or a notification click that goes to
a pane). A Tab trap on the dialog would stop only the first. The hold is in
`openOverlay`, not in each dialog, because two dialogs that each had to
remember it forgot it while five others never had it.

**Every dialog that reads `event.key` for itself must check
`if (isModified(event)) return;` first.** Take Ctrl+N in the card detail dialog and pressing it
mid-word opens a "Subtask title" box. Take Cmd+Enter in the delete confirmation and a stray
keystroke deletes a card and its whole family. Both happened before this was written down.

The manager list asks `isBareCharacter` instead, because it takes Shift on
purpose. Both predicates read the same list of modifiers that are not typing, so
a fourth added to `stopsTyping` reaches both.

The window listener in `renderer.ts` never needed the guard: it does not read
`event.key`, it hands the whole keystroke to `mapShortcut`, which matches every
modifier exactly. A plain `Tab` binding cannot match `Ctrl+Tab`.

These exceptions read a key before the guard, all on purpose:

- Tab, in a search box — the project picker's, the board's card search and the
  Claude screen's /resume conversation picker, which are one dialog in
  `searchOverlay` — and in the board's filter dialog. Nothing
  else there is focusable, so Tab would drop focus into the pane behind the
  overlay.
- Tab, in the notes box, for the same reason one screen out. It is the only key
  that screen reads.
- Tab and the drawer's own key (Ctrl+Shift+D), in the drawer. Tab for the
  search box's reason; the drawer's key because the drawer has the keyboard
  while it is open, so the window listener never sees the key that should close
  it (drawer-decision-1).
- Every key, in the settings screen, while a row is armed — or Ctrl, Cmd, Alt
  and Shift are the only keys you could never bind. One keystroke long, guard
  back immediately after.
- Shift, on the manager list. Refusing it refuses the `Y` in `Continue? [Y/n]`.

If a handler reads a modified key anywhere else, it is stealing it.

`key-modifiers.test.ts` holds every renderer handler to this. It reads each
`keydown` listener, `onkeydown` and viewer `keys` option, and fails one whose
first read of the key (`event.key`, `event['key']` or `const { key } = event`)
comes before its `isModified` or `isBareCharacter`. Its exceptions are a named
list, one row per file holding a handler above that reads the key before the
guard; the armed settings row and the manager list pass as written and have
none. A new exception is a row there and a bullet here. A handler passed by name
fails too, because the test cannot read it. Write it inline. The test reads only
the handler's own body: a function it hands the event to is trusted, and a guard
counts by where it is written, not by whether it returns.

Caps Lock sends a dialog's letter as a capital without Shift, so a handler
matching `event.key` against `'d'` did nothing with it on: `d` removed nothing
and said nothing. Every handler reads a letter through `caselessKey` in
`shortcuts.ts`. `letter-keys.test.ts` counts the raw reads of `event.key` left,
per file, whatever the keystroke is called (a handler's `(e) => e.key`, a `KeyboardEvent`
parameter, `const { key } = event`), and fails a letter matched against one in any file.

A new project view is a row in `PROJECT_MODES`, a row in `ACTIONS`, a view built
in `page.ts`, a branch in `focusMode`, a branch in `modeLabel`, a name and
blurb in `src/renderer/keys/help.ts`, and a view of a feature in `FEATURES`
(`docs/features/README.md`), which a test holds.

## keys-rule-2: The help dialog is part of the change

**Every task that adds, removes or changes a key, a mode, or what a screen does
updates `src/renderer/keys/help.ts` in the same change.** Ctrl+H is where anyone finds out what
this app can do; a dialog describing the version before yours is worse than no
dialog, because it is believed.

- The keys. Every row prints from the one table in `src/shared/keys/actions.ts`, so adding a
  shortcut means adding a row there and nothing else — the handler, the help
  dialog, the settings screen and the which-key strip all read it.
- The blurb. Each section opens with a few sentences saying what that screen is,
  at most `BLURB_WORD_LIMIT` words, which `help.test.ts` checks. If a task
  changes what a screen does, the blurb is stale too; the full account goes under
  "On screen" in that feature's `docs/<feature>/README.md`. Uncapped, the
  terminals blurb reached 1,129 words and Ctrl+H showed four screens of prose
  before the first key. A blurb names a bound key as "the X key", never by its
  spelling: the key can be rebound, and the blurb is a fixed string.
  `help.test.ts` fails a blurb that names one of its own group's keys by its
  default spelling. The command blurb said "Enter gives each its own process";
  rebind it to Ctrl+O and Ctrl+H still said Enter runs the command.

A change is not done until Ctrl+H would tell the truth about it.

Three board-scope keys and Ctrl+Q are listed on screens where they do nothing.
That is settled — see keys-decision-1 and keys-decision-2 before changing it.

## keys-rule-3: The Claude screen's box keeps its caret keys

**A key a text box moves its caret, selects or deletes with goes to the Claude screen's box while
one of the screen's boxes is being typed in, whatever terminals or global key it is also bound to.**
Those keys are an arrow or Backspace, with Shift or not and with at most one of Ctrl, Cmd and Alt
(`editsText` in `src/shared/keys/text-edit-keys.ts`); Home, End, Page Up, Page Down and Delete reach
the box anyway, as `binding.ts` has no name to bind them by. `boxKeeps` in
`lookup.ts` decides, the lookup and the which-key strip ask it, and `rebind-notice.ts` says so on
the settings screen after a rebind. `shortcuts.test.ts` presses every one of those keys with each
modifier, Shift or not, against both platforms' defaults, and holds it.

Before it, Cmd+Left and Right on a mac and Ctrl+Left and Right on Linux and Windows switched the
pane from the box: the caret never went to the line's start or end on a mac or a word over
elsewhere, and Cmd+Backspace sent the shell's Ctrl+U instead of deleting the line before the caret.
Shift with the same keys reached the box, so selecting worked and moving did not. The Claude
screen's own keys are its choice and keep theirs: Alt+Up and Down walk the conversation.
