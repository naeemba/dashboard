# Panes: history

One line per merged change: date and why.

- 2026-09-04 #2 — Option+hjkl moves between panes
- 2026-09-05 #4 — Cmd+Backspace clears the shell's current line
- 2026-09-05 #6 — Dropped files arrive as paths; links open in the browser
- 2026-09-07 #12 — Mark a terminal pane that rings its bell
- 2026-09-07 #13 — Make the waiting-pane notification actually appear
- 2026-09-07 #15 — Clicking a notification takes you to the pane that rang
- 2026-09-13 #31 — Zoom the focused pane to fill the page, and back
- 2026-09-14 #36 — A pane is named from the program in it, or one you type
- 2026-09-18 #52 — A pane is free when nothing is running in it
- 2026-09-19 #55 — One answer to whether a pane is busy, not three
- 2026-10-14 #74 — Copy and paste with Ctrl+Shift+C and Ctrl+Shift+V off a mac
- 2026-10-22 #77 — A link wrapped onto the next row reads as one
- 2026-10-22 #78 — Measure a cut row against the width the pane had when it was printed
- 2026-10-22 #79 — Strip trailing spaces so a path Claude Code cut is joined back whole
- 2026-10-30 #92 — Keep the main pane half the terminals view after a worker is zoomed
- 2026-11-01 #144 — A dropped file with no path on disk types nothing, not `''`
- 2026-11-02 #179 — Hidden projects stop drawing their terminals: off screen, and xterm's selection
  redraw held while paused
- 2026-11-02 #195 — A program's words are escaped for Windows PowerShell 5.1, which passes double
  quotes through bare
- 2026-11-04 #204 — The pane host runs on Windows, over a named pipe named after a secret token, so
  panes survive a restart there too
- 2026-11-07 #228 — The new-pane button is two halves, New Terminal and New Claude, each with its
  key (workers-decision-7)
- 2026-11-09 #283 — A pane host starting leaves the socket to one already answering on it
  (workers-decision-6)
- 2026-11-16 #289 — A pane whose shell systemd-run is still starting reads as at its prompt, not
  running systemd-run
- 2026-11-16 #303 — The editor is kept by the pane host, kept shells no page takes back are ended,
  and so are an older host's
- 2026-11-16 #313 — A shown terminal skips xterm's selection redraw on scroll when nothing is
  selected
- 2026-11-26 — A worker keeps 5000 lines of scrollback, half of the editor's: full worker buffers
  were the largest part of the window's heap
- 2026-11-27 — An agent pane whose shell fails to spawn (a stale shell command) ends like a dead
  shell, so its worker is released instead of counted as working under exit 127
- 2026-11-27 — Main answers Claude Code's OSC 7501 probe in every pane and reads its status off
  the pty, so a terminal worker stopped on a question reads as blocked
- 2026-11-29 — A dead pane is cleared when main says its new shell started, whichever door started
  it: nvim brought back by its key kept stale print widths, and a ship into a dead pane left it
  reading as exited
- 2026-12-14 — Plain shells start in the installed app: on macOS node-pty, loaded by the pane host
  from app.asar.unpacked, looked for spawn-helper under app.asar.unpacked.unpacked; a spawn the host
  cannot make logs its error
- 2026-12-14 — Plain shells start as login shells (`-l`) on a mac (panes-decision-2): a New Terminal
  pane ran zsh interactive but not login, on the Dock's PATH, so `.zprofile`'s `brew shellenv` never
  ran and lazygit was `command not found`
- 2026-12-14 — Fresh worktrees' shells start: node-pty 1.1.0's tarball ships the prebuilt
  spawn-helper without its exec bit, so the node-pty patch sets it
- 2026-12-15 — A worker pane is named for the task main gave it (card title, `--name` or the
  prompt's first words): every pane main started read `terminal 2`, `terminal 3`
- 2026-12-15 — The task name leads a pane's label (`fix the login · terminal 3`) and a card's pane
  the pane host kept through a restart is named from its card: Benyamin's build read
  `terminal 3 · review: …` and `terminal 2` for a pane kept from before the restart
- 2026-12-15 — Each pane and main is a framed box with its name in the top line, the focused
  one's in the accent colour: the name had nowhere to show on an open worker
- 2026-12-15 — The frame's line stops either side of the name rather than running under it, each
  frame is isolated, and a folded worker's buttons sit in its line: in see-through mode the line
  struck through every name, the frames drew over every dialog and a zoomed pane, and a folded
  worker's buttons were cut off. The editor is unframed again (panes-decision-5)
- 2026-12-15 — A pane host of another build is replaced whenever it holds no shells, and flagged
  on the status bar with a row to replace it while it does (panes-decision-3): a kept 2.72 host ran
  its old node-pty under 2.74 and every new terminal ended with 127. A host of any build stops
  itself once it holds no shell after a spawn in it failed, and the app starts a new one
- 2026-12-15 — Panes are resized, moved and reordered with the mouse and by key, and the layout is
  kept in the session (panes-decision-4): the split was fixed at half and the list at number order
- 2026-12-15 — A second `pnpm install` on a mac no longer leaves panes unable to start a shell:
  a root `postinstall` sets the spawn-helpers' exec bit that the install took off
- 2026-12-16 — A pane host of another build is replaced at launch even when it holds shells, and
  every pane starts again by itself, so a rebuild moves the terminals onto it (panes-decision-3)
- 2026-12-18 — A new install no longer restarts the app by itself; the replace of another build's
  pane host runs at the launch the person chose, `dashboard app restart` or their own
  (panes-decision-3)
- 2026-12-21 — A pane, worker or main that needs you plays a sound once and is named at the right of
  the title row, where the jump key goes; a tab marks a finished worker green (panes-decision-8)
- 2026-12-22 — The needs notice chimes only for a pane asking; a worker is marked finished on main's
  stop-notice verdict, not on a turn ended waiting on CI or a job, and unmarked once main has read
  its report (panes-decision-9)
- 2026-12-25 — Text typed into a pane loses its control characters: any session can write to a
  worker in a terminal now, and a Ctrl+C or Escape in a message would have stopped it
- 2026-12-25 — Cmd+J (Ctrl+Shift+` off a mac) slides a terminal up over any view, a shell per
  project that runs on while hidden (panes-decision-10): a quick command took a worker pane or
  leaving the view
- 2026-12-25 — The line between main and the workers can be dragged: placed by column alone it had
  sat in a second grid row, no pixels tall, since the day it was added, so only Alt+= and Alt+-
  moved it
- 2026-12-26 — Each worker and main is a card with a header band and a state dot, 8px apart, 12px of
  room inside, the one with the keyboard brighter (panes-decision-11): stacked workers ran into each
  other
- 2026-12-26 — A pane host that cannot start is no longer waited for: with no `$SHELL`, or no
  `node` to run it on, the first project took five seconds to open, and nothing said why
- 2026-12-26 — An agent started in a new pane no longer reads as ended: the end of the plain shell
  it replaced, on its way as the agent was spawned, was taken for the agent's, so main was told a
  worker still at work was killed by SIGHUP
- 2026-12-29 — New Terminal, New Claude and New Agent are one + button on a project's terminals,
  which say so and name it while no worker is open: the title row's right end is to hold the view
  icons
- 2026-12-31 — A zoomed worker stays zoomed when its text is clicked or a dialog opens over it: the
  zoom grew whichever worker had the focus, and both take the focus away
- 2027-01-01 — The manager's Terminal tab has the + button and the no-worker line too, in place of
  its three buttons: one action, one look
