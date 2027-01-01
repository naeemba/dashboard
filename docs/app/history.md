# App: history

One line per merged change: date and why.

- 2026-09-03 #1 — Terminal dashboard v1: one window, a page per project
- 2026-09-05 #3 — Open projects from a searchable list instead of a config file
- 2026-09-05 #5 — Give the window Ghostty's header
- 2026-09-06 #8 — Ask before closing and reopen where you left off
- 2026-09-07 #14 — Ask the quit question without stopping the main process
- 2026-09-08 #20 — One clamp, in one file, for every list
- 2026-09-14 #34 — Close the project you are on
- 2026-10-05 #69 — Update dependencies to latest; Electron Forge 8
- 2026-10-06 #71 — Sign with a local certificate so folder access survives rebuilds
- 2026-10-25 #81 — An application log, five files of 5 MB
- 2026-10-31 #98 — Screenshots in the README
- 2026-11-01 #135 — slug.ts: one slug rule that main and renderer both import
- 2026-11-01 #146 — Picker, /model and /rewind rank with the one shared ranked
- 2026-11-01 #151 — projects:recent is recent-projects:read (app-rule-1)
- 2026-11-01 #152 — The log screen's help blurb reads its caps from the log's constants
- 2026-11-01 #153 — /resume, the @ file list and the board search rank with ranked too
- 2026-11-02 #181 — A Content-Security-Policy on the window
- 2026-11-06 #220 — A what's-new popup lists the pull requests an update brought
- 2026-11-07 #232 — One themed scrollbar, 7px thumb, for everything but a terminal, a worker's
  Claude screen included
- 2026-11-09 #248 — Log entries carry an error's stack, cause, source, build and context; old ones
  still read (app-decision-2)
- 2026-11-09 #275 — A test holds every IPC channel name to <noun>:<verb> (app-rule-1)
- 2026-11-15 #287 — `pnpm start` on Windows opens the app instead of an empty window: the dev server
  on 127.0.0.1, its reload let through, the PDF viewer's rule kept off the window's main frame
- 2026-11-16 #298 — Every sheet holds the focus in `openOverlay`; the per-dialog holds in the
  viewers, updates, what's new and anchored popups are gone (keys-rule-1)
- 2026-11-24 — The `.dashboard` name is `DASHBOARD_FOLDER_NAME` beside `dashboardPath`, which
  every store joins its file onto; every missing-or-throw read goes through `missing-file.ts`;
  tests use `Promise.withResolvers`
- 2026-11-25 — An app launched without `SSH_AUTH_SOCK`, or with a stale one, takes the agent's
  socket from the systemd user environment, else the login shell, so agents' pushes over SSH work;
  the `.env` read moved with it into `launch-environment.ts`
- 2026-11-26 — `package-pins.test.ts` fails when a held dependency loses its exact version: a bump
  had turned electron, the SDK and marked back into caret ranges with CI green
- 2026-11-27 — `main.ts` split from 600 code lines, its ceiling, to 494: the pane readings went to
  `slot-panes.ts` and the session command's ports to `session-request-ports.ts`, so the next port
  wired into main has room; no behaviour changed
- 2026-11-27 — every direct dependency on its newest patch, then each minor taken one at a time
  after reading its notes (electron 45.5, vite 8.4, vitest 5.1, eslint 10.15, typescript-eslint
  8.74, marked 18.3, ws 8.23, lucide 1.82); `@types/node` 26 stays out under the Node 24 hold,
  and only @electron/asar still holds the minimatch override
- 2026-11-29 — eight modules only one process used left `src/shared/` for the folder beside their
  importer, and `shared-sides.test.ts` now fails one that only one side reaches
- 2026-11-29 — The login shell's PATH is read once for the whole app (`loginShellPathOnce`):
  a Claude session and a worktree's install each kept a cache and their own fallback, two shells
  a launch
- 2026-11-29 — `wholePath` left `nvim/file-open.ts` for `app/whole-path.ts`: five non-nvim doors
  imported the `~/` rule from nvim, so a change made for a pane's printed path would have changed
  what projects.yaml and the picker accept unseen
- 2026-11-29 — `configHome` in `app/config-home.ts` is the one reading of the XDG config base:
  settings.json, the packaged `.env`, the systemd units and the command's socket all start from it,
  and its test fails a second copy in src/main
- 2026-11-30 — `cacheHome` beside it is the one reading of the XDG cache base
  (`XDG_CACHE_HOME`, else `~/.cache`), which the panes' temporary folders sit under
- 2026-11-30 — A pane's end, and a screen session's, is logged by its cause (signal, memory, pane
  host lost) at warn: an agent killed by SIGKILL, which node-pty reports as exit code 0, read as a
  clean exit at info, and a screen's death was not logged at all
- 2026-12-14 — gh, glab and git run from main on the login shell's PATH: started from the Dock the
  app's PATH has no Homebrew, so gh failed with `spawn gh ENOENT`, no pull request was checked and
  no card moved
- 2026-12-21 — Say when the login shell's PATH has no node: a `.zshrc` that loaded fnm through
  zsh-defer left it off, and the MCP server, the hooks and the commands all failed with nothing
  saying why
- 2026-12-23 — Every dialog shares one frame: a title row, a scrolling body, a key-hints line, at
  one of four widths, so no dialog sizes or pads itself
- 2026-12-25 — The layout is in the app's records, not `session.json` (records-decision-5)
- 2026-12-25 — The app's core starts without Electron: `main.ts` split into `core.ts`, handed what
  it needs as plain arguments, and the desktop around it, so v3 can run agents with no window
  (app-rule-3)
- 2026-12-25 — With agents at work in the runner, the quit asks whether they finish their turns or
  stop (`quit-question.ts`)
- 2026-12-28 — Main is a card of the page, beside the views, with the line between the two
  (app-decision-4): inside the terminals view it could never stand beside the board or a file.
  Nothing on screen changed
- 2026-12-28 — Main stays on the left beside every view of a project, and a key moves the keyboard
  between the two (app-decision-4): opening the board or a file took main away, with the message
  half typed in it
- 2026-12-29 — Main collapses, by a key or its button on the rail, and the view has the full width
  (app-decision-5): beside main a board or a diff has half the window, and main is not always needed
- 2026-12-29 — A click on the empty space under the workers leaves the keyboard where it is: it took
  the caret out of main's box while the status bar still named main
- 2026-12-29 — The six views are icons at the right end of the title row, name and key on hover, and
  the names at the foot are gone: the row is over both sides of the page, and the foot keeps to
  status
- 2027-01-02 — A PDF's two scrollbars, its pages' and its thumbnails', are dark under a dark theme
