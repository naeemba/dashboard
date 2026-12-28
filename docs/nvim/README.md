# Nvim

Each project's editor view, an nvim the app talks to over its socket. A pane's
scrollback, the Claude screen's prompt box and any file path a pane printed open
in it. Files can open in VS Code instead, a row in Settings (`editor.code`,
nvim-decision-3). With nvim turned off they open there whatever the row says, or
in the files view without VS Code
([features](../features/README.md#turning-one-off)).

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

One nvim filling the window. It starts the first time you press the nvim key for
this project, not at launch, and the pane host keeps it through a quit or an
update like any pane, buffers and all (panes-decision-1). Quit it and the pane
says it exited; Enter starts it again, and so does coming back to this screen —
the scrollback key needs a running nvim to hand a file to. The status bar names
the file nvim has open, and just says nvim while nothing is open.

The scrollback key on the terminals screen sends the pane you are looking at
here as a file in a new tab, so an agent transcript can be searched and yanked
with real editor tools. It arrives whatever you were editing, unsaved changes
and all, and it is a copy: editing it changes nothing in the pane it came from,
and pressing the key again on that pane throws your edits away for a fresh copy.
Each pane gets a tab of its own, so two of them can be read side by side.

A hand-over that is turned down (the manager has no nvim, nvim is not on your
PATH, a path that names no file) is a notice on the status bar. One that broke
(nvim did not start, the file could not be written) is an error: it logs as
one, and with the window in the background it raises a desktop banner.

## Files

Folders: `src/main/nvim/`, `src/renderer/nvim/`.

- `nvim-remote.ts`, `file-links.ts`, `file-hints.ts`, `file-link-open.ts`,
  `code-door.ts`, `handover.ts`, `file-open.ts`

## Scenarios

- Given a pane printed `src/main/main.ts:42`, when you click it, then the
  project's nvim opens the file at line 42 in the window you were editing in.
- Given files open in VS Code, when you click a path in a pane, press Enter on an
  Edit row or open a file from Explorer, quick open or a Claude screen, then VS Code
  opens it at its line, in the window of the checkout or worktree that holds it. A
  printed path to a folder, the project's own too, opens as that folder.
- Given files open in VS Code, but `code` is not on the PATH, the window is on
  another machine, or this is Windows, then the file opens as it does without the setting, and a
  notice says why, once a run.
- Given a pane has paths on screen, when you press Alt+O, then a letter sits
  over each and one keystroke opens it. On a Claude screen the letters go over
  its file links, which open in the drawer's viewer (docs/chat), or in VS Code when
  Settings says so.
- Given a pane's shell has `cd`'d into a worktree, when you open a relative path
  it printed, then the worktree's copy opens.
- Given the focused pane, when you press Ctrl+`, then its scrollback opens in
  nvim in a tab of its own.
- Given text in the Claude screen's box, when you press Ctrl+G, then it opens in
  nvim in a tab of its own, and once you save it and come back, the box holds
  what you saved; `:wq` closes the tab and leaves the file you were editing in
  front.

## Known limits

- What reads as a path is decided without the disk, so `and/or` underlines
  too (nvim-decision-1).
