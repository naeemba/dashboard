# Keys: history

One line per merged change: date and why.

- 2026-09-05 #7 — Three modes per project, each with its key (keys-rule-1)
- 2026-09-06 #9 — Ctrl+H lists the keys for the screen you are on (keys-rule-2)
- 2026-09-15 #38 — Ctrl with a digit: what macOS does with it, written where defaults are picked
- 2026-09-18 #50 — Hold a modifier and see what it starts (keys-decision-4)
- 2026-11-02 #184 — Each help blurb capped at 60 words, detail moved to the feature READMEs
  (keys-rule-2)
- 2026-11-09 #280 — A test holds every renderer key handler to the modifier check (keys-rule-1)
- 2026-11-16 #298 — Every sheet holds the focus, in openOverlay, so Shift+Tab cannot walk out to the
  pane behind (keys-rule-1)
- 2026-11-29 — Dialog letter keys read through one caselessKey, so Caps Lock no longer silences
  them, and a test counts every raw read of `event.key` per file (keys-rule-1)
- 2026-11-29 — A screen key goes to the view its mode names, so Ctrl+Enter on the
  command screen runs the command in panes rather than reaching the board; each screen
  view answers every kind of its own or fails the typecheck (keys-rule-1)
- 2026-11-29 — letter-keys.test.ts and key-modifiers.test.ts read a key through one shared
  `readsKey`: letter-keys knew a keystroke only as `event` or `input`, so `(e) => e.key` or a
  destructured key went uncounted (keys-rule-1)
- 2026-12-14 — Cmd+=, Cmd+- and Cmd+0 (Ctrl off macOS) zoom the whole window, kept as the settings
  file's `zoom` line: there was only Alt+F's pane zoom and the terminals' font size
  (keys-decision-5)
- 2026-12-19 — Ctrl+P opens a quick-open box that finds a project file by name, the first source
  of a palette to grow; Ctrl+P is taken from shells and nvim (keys-decision-6)
- 2026-12-21 — The Claude screen's selection moves from Alt+K/J to Alt+Up/Down: main and every
  worker are Claude screens, and its Alt+J/K hid the pane keys, so none moved between panes
- 2026-12-22 — Alt+Shift+= grows a pane again: the window passed its KeyboardEvent, whose
  fields a spread drops, so no Shift-too key ever matched there
- 2026-12-22 — The Claude screen's fast mode moves from Alt+F to Alt+Shift+F: main and every
  worker are Claude screens, and its Alt+F hid the pane zoom, so none zoomed a pane
- 2026-12-22 — The Claude screen's unfold moves from Alt+O to Alt+Shift+O and its new
  conversation from Alt+N to Alt+Shift+N: they hid the file letters and the pane name on main
  and every worker
- 2026-12-23 — The section keys reach every tab of the manager: its browser gives them up, and a
  pane move past its last pane goes on along the strip
- 2026-12-24 — The Claude screen's box keeps its caret keys: Cmd+Left/Right on a mac and
  Ctrl+Left/Right elsewhere switched the pane from it, and Cmd+Backspace sent Ctrl+U (keys-rule-3)
- 2026-12-25 — Ctrl+Shift+Y opens an agent in a worker pane, and an agent's screen does not hear a
  key its agent has nothing for; the help lists those
- 2026-12-25 — The terminal panel's keys: Cmd+J, or Ctrl+Shift+` off a mac, since Ctrl+J is a
  shell's line feed (keys-decision-8); the view under the panel hears none while it has the keyboard
- 2026-12-25 — The changes panel's keys: Cmd+D, or Ctrl+Shift+R off a mac; the view beside it hears
  none while it has the keyboard, and Alt+V opens VS Code from it and the Files view
  (keys-decision-9)
- 2026-12-26 — Ctrl+Shift+I opens the welcome screen again, I for introduction: H, beside help, is
  the pen's in the notes
- 2026-12-28 — Ctrl+Shift+Space moves between main and the view beside it, and a view's key pressed
  in main goes into the view: both are on screen now, so the keyboard needs a way across
- 2026-12-29 — A key can be bound to `\`, and Ctrl+Shift+\ collapses main: Ctrl+\ alone is the
  shell's quit signal
