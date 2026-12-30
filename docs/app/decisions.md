# App: decisions

Settled questions. Read the entry before re-litigating it.

## app-decision-1: A second launch hands over its argv, and only its argv

A launch that loses the single-instance lock exits, and Electron hands its
command line to the running app on `second-instance`. The running app reads it
with the reader it used for its own `process.argv`: `connectAtLaunch` in
`remote-ipc.ts` returns that reader, and `whenLaunchedAgain` in
`launch-gate.ts` calls it after bringing the window forward. One reader for
both launches is what keeps a flag from working on a first launch and doing
nothing on a second. A new flag goes there, beside `--remote`.

The working directory and Electron's `additionalData` are not passed on:
nothing read from the command line is a path yet. A flag that names a relative
path is the change that adds the working directory, resolved before the
reader sees it. The `dashboard` command (board card 18a7caa6) drives a running
app through the session socket, not through argv; with no arguments it launches
the app, which a second launch turns into focusing the running one.

## app-decision-2: A log entry from another build still reads

`readBody` (`log-entry.ts`) reads both: `readLogEntry` for a line in the file,
`readLogDraft` for a draft off the wire. An
entry needs a string `time`, `level`, `kind` and `message`; every field added
since (`error`, `source`, `action`, `channel`, `context`, `build`) is optional,
and one of the wrong type is left off rather than costing the line. A key it
does not know is ignored. A level or kind it does not know is kept as the text
it is: a newer build wrote it, and dropping the line for its label hides it
from the one place someone looks. A draft main is about to write is held to the
levels and kinds this build writes, and its `time`, `build` and `source` are
main's to stamp, never the sender's.

A stack is cut at 2000 characters and a message at 1000, a cause chain at four
deep (an error that is its own cause would never end). At that size a 5 MB file
still holds a couple of thousand failures, and twenty-odd frames say where one
came from.

## app-decision-3: Every dialog is one frame at one of four widths

Each dialog used to set its own width, height, padding and footer: the card search 560px at
60% of the window, the card 85% wide, help 680px, the filter 420px, the viewers 92%, each footer
its own class. `openOverlay` now builds the frame (title row, scrolling body, key hints) and
takes a size, small, medium, large or full; `dialogs.css` holds every size and padding, and a
dialog's own rules style only what is inside its body. Four widths cover a question, a list, a
page to read and a thing shown on its own; a fifth is a new row here, never a width in a
dialog's own rules. The body, not the frame, is what holds the keyboard, so the arrows and Page
keys scroll it. An image is shown centred in the full frame rather than in a box its own size.

## app-decision-4: Main belongs to the page, beside its views

Main was built inside the terminals view, so it went away with it. It is a card of the page now:
`page-sides-view.ts` puts main, the line and every view in one frame, `.sides`, and a switch of view
hides or shows main where it stands. It is never moved to another parent, since a moved element
loses its scroll position and the keyboard. `page-sides.ts` has the rules: which views main stands
beside (every view of a project, and the manager's terminals; [the spec](main-on-the-left-spec.md)),
where the line may sit, and which side has the keyboard.

What follows from it:

- Hidden, main keeps its size by visibility, as a view does, never `display: none`: its conversation
  would come back scrolled to the top.
- The changes panel's room is padding on the frame, and only while the terminals are shown. The
  panel stays open while you are on the board, which would otherwise lose that width beside a panel
  nobody sees.
- The zoom is a class on the frame, so main or a worker can cover both sides. A view beside a zoomed
  main is hidden, not covered: the browser's web page is drawn over all HTML and would lie on main.
- Which side has the keyboard is `side` on the page, saved with the layout, beside `focused`, the
  pane last in. `focused` alone could not say it: on the board after a worker it is still that
  worker, and main's process reads it to know which pane you are in. Calling the view "terminals"
  while main has the keyboard was the other way, and the status bar, the board's reload and the
  browser's placement would each have needed telling the truth separately.
- The manager has the same frame, holding only its terminals; its other views stay outside it.

## app-decision-5: Going to main is what brings it back

A collapsed main never has the keyboard. The one step every way to main goes through, `enterPane` in
`page-keyboard.ts`, opens it, so a key, a notification, a jump and the rail's button need no word
about it, and one added later brings main back too. A check at each door was the other way, and the
first door to miss it would leave the keyboard in a box nobody sees.

What follows from it:

- On the terminals with main collapsed the keyboard is always in an open worker. With none, there is
  nothing to look at and nowhere to type, so main comes back, and collapsing it there is refused.
- That holds on the terminals alone. A worker closing while you are on the board leaves main
  collapsed: the board still fills the page, and main opening over it would move what you are
  reading.
- Collapsed, main keeps its column and its size, hidden as a view is (app-decision-4), and the view
  lies over its room. A column drawn to nothing would lay its conversation out again at no width.
- The class that gives the view that room is its own, not main being hidden. The manager's main is
  hidden behind its other sections, where its workers must keep their size to be measured.

## app-decision-6: Main's short programs start from a helper process

Starting a program copies the memory map of the process that starts it, and the window waits for
main meanwhile. In the installed app, with main at 340 to 505 MB, one start took up to 0.4 s: you
typed, and nothing appeared for that long. So `runFile` (`run-file.ts`) hands each short program to
the program helper, which is small. The numbers are in `docs/performance/history.md`, 2026-12-30.

- It is Electron's utility process. The `RunAsNode` fuse is off (panes-decision-1), and unlike the
  pane host it must not depend on a `node` on the PATH: git has to run without one.
- A thread does not do: it shares main's memory, which is what the start copies.
- A helper that stops fails the calls it had, and the next call starts another. They are not run
  again, since a push that had landed would be made twice. One that never got ready is given up on
  for the run, and main starts its programs itself, as it does before Electron is ready.
- Still started by main: what must finish before main goes on (`gitNow`, the stop of the mains at
  quit), what runs as long as a pane or an agent, the launch's own reads, and an update's unpacking.
