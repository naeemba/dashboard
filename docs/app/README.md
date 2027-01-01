# App

The window, its pages and what a restart puts back. Main owns the projects that
are open and the files under `.dashboard/`; the renderer draws one page per
project and wires every other feature into it.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

### Main and the view

A project's page has two sides: main on the left, and on the right the view you chose, its workers,
nvim, board, notes, browser or files. A change of view leaves main as it is, its place in the
conversation and a half-typed message with it. The line between the two drags, and main's grow and
shrink keys move it, down to a fifth for either side. Each project keeps its view, its width, one
for all six views, and the side that had the keyboard, on a change of project and after a restart.
The keys that move between the sides are in [keys](../keys/README.md#modes). Main's agent starts the
first time main is on screen, in any view. Zoomed, main or a worker fills the page until you choose
a view, move to the other side, collapse main or zoom out.

Main collapses, and the view has the full width, by Ctrl+Shift+\ or main's button at the top of the
[rail](../drawer/README.md). It is one state for the project, whatever the view, kept as its width
is. Collapsed, main goes on: its turn runs, a queued message is sent, and the button's dot says how
it stands. A question it asks raises the notice, the sound and the notification, as from any pane
out of sight. Going to main by any way brings it back, beside the view that is there. A project that
opens with main collapsed starts its agent once it is brought back, unless something else needs it
sooner: a worker of its own that came back, or a message that waits for it.

The terminals never stand with nothing on them (app-decision-5):

- Given the terminals with main collapsed, when the last open worker closes or folds, then main
  comes back.
- Given the terminals with main and no open worker, when you collapse main, then it stays and the
  status bar says why.
- Given the board with main collapsed, when the last worker closes, then main stays collapsed until
  you go to the terminals.

### Log

What the app did and what went wrong, newest first: errors, panes and agents
exiting, cards moving, ships, worktrees, projects opening and closing. Type in
the box to filter — every word must appear, so `error ship` is the ships that
failed. Kept in dashboard.log in the app's data folder, 5 files of 5 MB; the
path is at the top. Never what you type in a pane.

A pane's end is logged by its cause, the way a dead worker's notice words it:
`exit code 1`, `killed by SIGKILL`, the kernel's out-of-memory kill in its
scope, the pane host lost. A screen session's end is logged by its error the
same way. Only a clean end (exit code 0, a session with no error) is info; the
rest are warnings (`settlePaneDeath` in `src/main/panes/dead-agent.ts`,
`settleSessionEnd` beside it for a screen). A line that waited on the journal
is written up to two seconds late, so its `context.ended` says when the pane
or session really ended.

Enter, or a click on a row, opens the entry in a popup: the drawer's JSON
viewer, foldable, with the row's fields first and an error's stack (and each
cause's) one frame to a line. Escape puts it away. Alt+C, or the button at the
end of a row, copies the entry as JSON, exactly as it was read; Alt+C copies
from the popup too. An older entry with only the five row fields opens and
copies the same, and a line the file could not parse is left out of the list.

Each line of the file is one JSON entry: `time`, `level`, `kind`, `project` and
`message`, the one sentence the row shows. Every entry also says which `build`
wrote it (`<version>+<commit>`) and its `source` (`main` or `renderer`). An
error entry carries `error` — `name`, `message`, `stack`, `code` and `cause`,
the same shape nested — and where it came from when the writer knew: `action`
(`project.close`), `channel` (the IPC channel whose handler threw; the same
sentence again within a minute of the last is not written) and `context` ids
(`slot`, `pane`, `card`, `session`). A stack is cut at 2000 characters. An entry
from an older build, without any of these, still reads; so does one from a newer
build with a level, kind or key this one does not know (app-decision-2).

### What's new

The pull requests merged into the build you are running, under the day each
merged, newest first. It opens by itself on the first launch of a build whose
stamp differs from the one it last spoke for, with only what merged since the
newest entry shown then; a release build heads it with its version. Not shown
for the same build again, for a build that merged nothing new (a board commit on
main), or on the very first install, which only remembers the build. A userData
folder with a saved session but no record yet (an update from a build before
this) gets the whole list. Ctrl+Shift+L opens it with the whole list any time.
The arrows walk the rows, Page Up and Page Down jump ten, Home and End go to
the ends, Enter opens the selected pull request on GitHub and leaves the list
up, Escape closes. The same popup shows a newer release's notes from the update
dialog, before it is installed (docs/updates).

The list is read from git when the renderer is built (`vite.changelog.ts`):
`git log --first-parent --merges` for subjects `Merge pull request #N`, the
title from the first line of the merge's body, capped at 200, plus `origin`'s
`owner/name` for the links and, when HEAD carries the `v<version>` tag, that
tag as the release heading. A local `rebuild.sh` and a release build read it the
same way. A shallow clone has only the merges it fetched, so a release build
checks out with full history. Outside a git checkout the list is empty, the
same as the version stamp's `unknown`.

What it last showed is `whats-new.json` in userData: the newest entry the last
build carried. The same build carries the same newest entry, so that alone tells
a new build that merged something from one that did not. The renderer hands main
what this build carries over `whats-new:record` and gets back the record before,
so the record moves forward whether or not anything is shown; the same build
again, or an older one, writes nothing (`recordMovesForward`). Which entries to
show is `entriesToShow` in `whats-new.ts`: the last shown entry is found by its
commit, and one this build no longer carries is passed by time, so an older
build installed over a newer one shows nothing. `whats-new:record` is a client
channel: on a remote screen it answers for this install, not the host's.

## Files

Folders: `src/main/`, `src/main/app/`, `src/main/electron/`, `src/preload/`, `src/shared/app/`,
`src/renderer/`, `src/renderer/app/`.

A new file goes in `src/<process>/<feature>/`. The process is the side that
runs it (a type-only import does not count): `main/` when only main or the two
command entries reach it, `renderer/` when only `renderer.ts` does (every
stylesheet too), `shared/` when both do, `preload/` for the preload, and `shared/` for a
file nothing runs: a module of types, or a helper only tests import. The feature
is the `docs/<feature>/` folder whose Files list names it. Basenames keep their
prefix (`renderer/chat/chat-view.ts`), and a test sits beside its module.

A type that both sides name lives on the shared side, never in a file of one
process. It goes in the shared module that owns its concept (`FileLink` in
`links.ts`, `PermissionAsk` in `chat-elicitation.ts`, `SearchRow` in
`fuzzy.ts`, `Board` in `board.ts`); one the bridge carries that no shared
module owns (`Project`, `WorktreeEntry`, `Session`, `ChatState`, ...) is
declared in `bridge.ts`, beside the contract that carries it. A shared test
imports only shared modules: a case that needs a renderer module lives in that
module's test.

`pnpm exec eslint .` holds the line (app-rule-2, rules in `eslint.config.mjs`): a file
in `renderer/` imports nothing from `main/` or `preload/`, one in `main/` nothing
from `renderer/` or `preload/`, one in `preload/` or `shared/` only from
`shared/`; and a package that needs Node or the DOM is a value import only on
its own side. In `main/`, only `main.ts` and `main/electron/` import Electron (app-rule-3).
`eslint.config.test.ts` pins each of those.

- Core, the app's logic, which starts in plain Node: `core.ts` wires it (`startCore`), and its
  `CorePorts` (`core-ports.ts`) is all it is handed of a desktop app; `core.test.ts` starts it with
  no Electron (app-rule-3)
- The desktop around it: `main.ts`, which hands core its ports and holds the app's events, and
  `src/main/electron/`, the only folder that imports Electron: `launch-gate.ts`, `app-window.ts`,
  `window-channels.ts` (the channel table answered to the window), `squirrel-installer.ts`
  ([updates](../updates/README.md)) and `browser-views.ts` ([browser](../browser/README.md))
- What the quit asks: `quit-question.ts` and its test
- Process and window: `index.html` and its test, `renderer.ts`, `preload.ts`, `bridge.ts`,
  `channels.ts`, `channel-names.test.ts` (app-rule-1), `window-navigation.ts` and its test
- Build: `vite.build-version.ts`, `vite.changelog.ts` and their tests at the
  repository root, declared in `forge.env.d.ts`
- What's new: `whats-new.ts` (in `src/shared/app/`), `whats-new-store.ts`,
  `whats-new-view.ts`
- Font loaded before the first pane: `font-preload.ts`
- Pages and projects: `page.ts`, `page-sides-view.ts` (main beside the views,
  app-decision-4), `page-reconcile.ts`, `page-sync.ts`,
  `projects.ts`, `picker.ts`, `close-project.ts` (asks main's project.close),
  `close-refusal.ts` (in `src/shared/panes/`), `chrome-bars.ts`, `status.ts`,
  `page-panes.ts` (a page's panes as its lists read them), `page-keyboard.ts` (where the keyboard
  is on a page), `page-landing.ts` (`focusMode`: what arriving on a view starts, reads and focuses)
- Restore: `session.ts`, `session-store.ts`, and in the window `session-keeper.ts` (when the
  layout is saved, and the order a launch puts it back in)
- What `process.env` holds before main builds on it: `launch-environment.ts` (the `.env`, then the
  SSH agent), `ssh-agent.ts` and its test (on Linux, an `SSH_AUTH_SOCK` missing or naming a gone
  socket is taken from `systemctl --user show-environment`, else a login shell started without the
  app's own), `shell-path.ts` (what the login shell, `$SHELL`, sets; its PATH kept once the shell
  answers; after a timeout or failure, logged once, callers get the app's own at once and it is
  read again behind them at most once a minute (`readWithCoolDown`); relative entries dropped; every
  `runProgram` and `gitNow` call in main, gh, glab and git, runs on it: `runProgramsOn` in `git.ts`,
  read at launch), `node-on-path.ts` and its test (whether `node` is on the PATH the shell answered,
  asked once a run; when it is not, the log and the status bar say so)
- A short program run to its end (git, gh, ps, du, `systemctl`, nvim's remote calls): `runFile` in
  `run-file.ts`, which main hands to the program helper, a small process of its own
  (`program-helper.ts`, `program-helper-entry.ts`, app-decision-6)
- Atomic write, and a write skipped when the bytes match (`replaceFileIfChanged`): `replace-file.ts`
- A JSON object file read as empty when broken: `record-file.ts`
- A read that answers null for a missing file and throws every other failure: `missing-file.ts`
- Whether a path names one place (`~`, `~/…`, absolute on this machine): `whole-path.ts`, asked by a
  pane's printed path, projects.yaml, the picker and a browser upload; its test fails a second `~/`
  reading anywhere else in src/main
- The escape sequences taken out of a command's output before it is shown as plain text, by a
  task's row and a failed check's log lines: `src/shared/app/escape-sequence.ts`
- A read run on the first ask and shared by every caller after, a failure included: `read-once.ts`;
  its test fails a `let x: Promise<…> | undefined` memo anywhere else in src/main
- A read kept only once its answer is ok, and run again by the next caller after a failed one:
  `readUntilAnswered` in `read-once.ts`
- A read whose ok answer is kept, and whose failed one is handed out at once and read again behind
  the callers at most once per cool-down: `readWithCoolDown` in `read-once.ts`
- A read about a project kept for some minutes: `readKept` in `read-once.ts`
- The XDG config base (`XDG_CONFIG_HOME`, else `~/.config`) every config folder starts from, and
  the cache base (`XDG_CACHE_HOME`, else `~/.cache`) the panes' temporary folders sit under:
  `config-home.ts`; its test fails a second reading of either anywhere else in src/main
- Whether a socket is listening (the nvim server, the `dashboard` command
  finding the app): `can-connect.ts`
- Project files: `dashboard-folder.ts` (the `.dashboard` name and which folder holds it),
  `project-files-ipc.ts`, `git.ts`,
  `default-branch.ts` (which branch on a remote is its default, for the ship and
  `/create-task` alike, and which remote a project's is: the one
  `project set --base <remote>/<branch>` named, else origin, else the only remote, else the one
  the local main tracks), `base-branch.ts` (the two asked of
  a folder, for the ship, a dispatched worktree, the board's sync and seeded docs)
- Log: `log-entry.ts`, `log-error.ts`, `log-ipc.ts`, `log-store.ts`, `rotating-file.ts` (the
  rotation and unended-line check it shares with the friction log)
- Shared helpers: `overlay.ts`, `carried-edit.ts`, `newest-read.ts`,
  `clamp-index.ts`, `fuzzy.ts`, `is-record.ts`, `base-name.ts`, `slug.ts`, `age.ts`,
  `stale.ts`, `theme.ts`, `icons.ts`
- Styles: `index.css`, `app.css`, `chrome.css`, `dialogs.css`, and `frame-v3.css` for the v3 look's
  title row, rail, status bar and panels

## Dialogs

Every dialog is one frame on a dark sheet, a child of the body (browser-rule-1), built by
`openOverlay` in `overlay.ts`: a title row, a body that scrolls and holds the keyboard, and a
line of key hints under it, each row hidden while empty. It comes in four widths, its sizes and
padding only in `dialogs.css` (app-decision-3):

| Size | Width | Dialogs |
| --- | --- | --- |
| small | 440px | confirm, prompt (a pane's or session's name), the board's filter, the workers and context popups over the Claude screen's foot |
| medium | 680px | every search (projects, card search, quick open, `/resume`, history, rewind, MCP, commands, agents, the manager's feedback), help, what's new, updates, `/btw`, the usage popup |
| large | 960px | the card, settings, worktrees, an agent's conversation, a workflow, a task's output |
| full | 92% of the window | an image, a PDF, a doc, `/diff`, a job's log |

Each is at most 80% of the window tall (full: 90%), and only the body scrolls, so the title and
the keys stay in sight. A search puts its box in the title row.

A question, a prompt, a viewer, a popup and a search take Enter and Escape through `answerKeys` in
`overlay.ts`: only a new press answers, and a key held down answers nothing. Help, settings, the
board's filter, worktrees and the card read these keys themselves, without that rule.

## One app at a time

The app takes Electron's single-instance lock in `launch-gate.ts`, which
`main.ts` imports before anything else. A second launch on the same userData
folder exits before it opens a socket or writes a file, and the running app
brings its window to the front (restoring it if minimized) and reads the second
launch's command line the way it read its own (app-decision-1). Today that is
`--remote` only.

The lock is keyed on the userData folder, so a copy started with its own
`--user-data-dir` runs beside the installed app. `settings.json` and `.env` are
not in userData, so such a copy also needs a `HOME` and `XDG_CONFIG_HOME` of
its own to stay off the app you are using; `scripts/performance/launch-demo.sh`
sets all three. The app's records follow the userData folder by themselves
(records-decision-2). Without `--user-data-dir`, `pnpm start` while the installed app
is running only focuses the installed app's window, and says so on stderr.

`recents.json`, like every file the app replaces whole, is written through `replaceFile`
(`replace-file.ts`), a temporary file flushed to disk and renamed over the old
one, so a crash or a power cut mid-write leaves the old file or the new one,
never half of one. The temporary file has a new name on every write, so two
writers never share one. The flush runs on main's thread: on a busy disk a save
can hold main for a moment, chosen over losing the file. A `mode`, when given,
is set with `fchmod` on the temporary file before the rename, so the file never
appears under its name without it and the umask cannot narrow it.

## Dependency holds

`package.json` cannot carry a comment, so each deliberate hold is recorded here
with its reason and the condition that lifts it. The `HELD` list in
`package-pins.test.ts` is the record of which holds are exact: the test fails
when one is written as a range, and a new exact hold below adds its name there.

- `electron`, `@anthropic-ai/claude-agent-sdk`, `marked`, `highlight.js` and
  `yaml` stay on exact versions. Each is bumped by hand after reading its
  changelog: the chat code reaches SDK methods its types leave out
  (`cancelAsyncMessage`, `askSideQuestion`), so a caret range would let a
  release that drops them in with tests still green.
- `pele` stays on 1.13.0 exactly: it draws text an agent wrote, so a bump reads its changelog and
  reruns the hostile diagrams in `src/renderer/chat/chat-diagram.test.ts` (chat-decision-26).
- `@agentclientprotocol/sdk` stays on 2.15.0 exactly, the version the tested
  Claude adapter is built with. Its version 2 of ACP is a preview, and any
  release of the kit may change it (agents-rule-2). A bump runs the tests in
  `src/main/agents/` and one real run with Claude (docs/agents/README.md).
- `@xterm/xterm` stays on 6.0.0 exactly: `src/renderer/panes/paused-selection.ts`
  reaches its private render service. A bump checks those fields still exist
  and reruns `measure.mjs streams` (docs/performance/), since a rename turns the
  patch off silently and every terminal, shown or hidden, goes back to
  rebuilding every row on each scroll.
  The hold and `paused-selection.ts` both go once
  `RenderService.handleSelectionChanged` checks `_isPaused` upstream and skips
  a redraw from no selection to none.
- `typescript` is an alias to `@typescript/typescript6`, so typescript-eslint
  keeps the 6.0 API while `@typescript/native` (7.x) runs `tsc`. The alias goes
  when typescript-eslint supports TypeScript 7.
  typescript-eslint's optional `@typescript/native` 7.1 peer is for its
  experimental tsgo backend, unused here; its unmet-peer warning is expected
  until `@typescript/native` reaches 7.1.
- `@types/node` follows the Node major that Electron ships (Node 24 for
  Electron 45), so code cannot type-check against a Node API the app's runtime
  lacks.
- The `undici@6` and `undici@7` overrides go when node-gyp and @electron/get
  ship the patched releases themselves.
- The `minimatch@10` override to 11 goes when @electron/asar moves to 11, both
  directly and through the glob 13 it depends on; eslint, @eslint/config-array
  and typescript-estree already ask for 11. Version 11 removed `makeRe`, `AST`
  and `Minimatch#matchOne`; before any bump of @electron/asar or glob, check
  that neither calls one.

## Content-Security-Policy

`index.html` carries the window's policy as a `<meta>` tag. Replies, and docs
from a cloned repository, are drawn as `innerHTML`; the markdown renderer
escapes raw HTML, and the policy is the line behind it. Without one, a
renderer bug that let markup through (a highlight.js grammar emitting raw
HTML, say) would run the reply's script with the preload bridge in reach,
which can type into any pane.

No inline script, no inline handlers, no `eval` and nothing from the
network runs (`script-src 'self'`, no `'unsafe-inline'`, no `'unsafe-eval'`).
That is not "only the bundle": the packaged app loads the page with
`loadFile`, and on a `file:` page Chromium matches `'self'` by scheme, so any
`file:` URL on the disk counts as self, for scripts and images alike.
Everything else allowed is there because a feature needs it:

| Directive | Needed by | Without it |
|---|---|---|
| `style-src 'unsafe-inline'` | xterm and every view set `style` and add `<style>` | Views and panes draw unstyled |
| `img-src data:` | Images in a reply, a doc or a manager page, carried inline (`safeImage`) | Images show broken |
| `font-src data:` | The build inlines the smaller font files as `data:` URLs | Those font files are refused |
| `connect-src data:` | A PDF tile turns its base64 into a Blob with `fetch` | The PDF tile opens nothing |
| `frame-src blob:` | The PDF viewer is an iframe on that Blob's URL | The PDF viewer opens blank |

`object-src 'none'`, `base-uri 'none'` and `form-action 'none'` close what
`default-src` does not cover. The PDF viewer still draws under
`object-src 'none'`: Chromium's viewer is not an `<object>` of the page.

A feature that loads something new (a remote image, a worker, a WebSocket)
adds its directive to `index.html` and a row to this table in the same
change. A violation is silent in the app: open DevTools and look for
`Refused to` in the console. `index.html.test.ts` fails if `script-src` or
`object-src` widens, `img-src` lets in the network (the path `safeImage`
guards against a reply sending a secret out), or the PDF viewer's two
directives go.

## The window's own page

`app-window.ts` keeps the window on the app's page: `will-navigate` refuses
every navigation of the main frame, so a stray link cannot replace the pages
and panes. The one exception is `pnpm start`: `windowMayNavigate` (`window-navigation.ts`)
lets the window reload from the dev server's own origin, because the dev
server's client reloads the page itself, once at launch after bundling
dependencies and again after an edit. Refused, that reload left the window on
the load it had cut short, with the script never run: an empty screen.

`will-frame-navigate`, the PDF viewer's rule (`frameNavigation`), judges
everything but the window's main frame. Electron raises it for that frame too,
and judged there the dev page counted as a web link: it opened in the browser
and the window's load was cancelled. A viewer in a contents of its own has a
main frame as well, and only this rule holds it, so the exemption is the
window's main frame, not every main frame. A browser tab's contents is the one place a web page
loads: any of its frames may go to a web page or the empty page, or a file's
page to its own grant, and nowhere else, asked by the contents rather than by
the address, so a PDF's link still leaves for the browser
([browser](../browser/README.md)).

Under a dark theme `app-window.ts` sets `color-scheme: dark` inside the PDF viewer's two frames
(`isPdfViewerFrame`), as each loads: the thumbnails' scrollbar and the pages' are the viewer's own,
and nothing set on the app's page, its iframe or `nativeTheme` turns them dark. A PDF in a browser
tab gets the same, and a web page never does. One left open while the theme changes keeps the bars
it opened with.

The dev server listens on `127.0.0.1`, not `localhost` (`vite.renderer.config.ts`):
on Windows `localhost` bound to `::1` alone while the window asked
`127.0.0.1`, and the load failed with `ERR_CONNECTION_REFUSED`.

## Scenarios

- Given a fresh launch with `pnpm start` on Windows, when the dev server reloads
  the page after bundling, then the window shows the manager and the restored
  projects, and no browser tab opens.
- Given a link in a page, when it would navigate the window's own frame, then
  the window stays where it is.
- Given three projects open, when the app restarts, then they come back in the
  order you cycled them, each on the view it was left on.
- Given a shell is running a task, when you close the window, then the app asks before it closes.
- Given the picker is open, when you type part of a folder's name, then the list
  narrows to the folders whose letters appear in that order.
- Given the picker is open, when you type a path starting with `/`, `\`, `~` or
  a drive letter, then a row opens that folder, on a remote screen too, where
  `~` is the host's home; it comes after the recents when one of their paths
  contains it, so Enter on `/api` opens `/code/api`, and is the first row
  otherwise, so Enter on a new folder that only loosely matches a recent opens
  what was typed.
- Given a typed path that is not a folder, when you press Enter on its row, then
  the project is not opened and the status bar says `No folder at` the path.
- Given a pane in a project is running a program, when you close the project,
  then it refuses and the status bar names the pane.
- Given the app is launched from a launcher on Linux with no `SSH_AUTH_SOCK`, and the systemd user
  environment names a live agent, when an agent in a pane or a Claude screen runs `git push` over
  SSH, then it reaches that agent. A shell a pane host kept from before the launch keeps the
  environment it started with; a shell that host starts afterwards gets the app's.
- Given a login shell whose PATH has no `node` (a `.zshrc` that loads fnm through zsh-defer, which
  never runs in the app's `$SHELL -ilc` read), when the app reads it, then the log and the status
  bar say once this run that node was not found on the login shell's PATH, that hooks, the dashboard
  MCP server and dashboard commands need it, and that the shell's non-interactive startup
  (`~/.zshenv` for zsh) must put it there. A read that failed says only that it fell back.
- Given the app is running, when it is launched again, then no second window
  opens and the running window comes to the front.
- Given the app is running, when it is launched again with `--user-data-dir` on
  another folder, then that copy runs on its own.
- Given the app is killed while it saves the layout, when it next launches, then
  it opens the projects of the last whole save.
- Given a reply carries markup that gets past the markdown renderer, when it is
  drawn, then no script in it runs.
- Given a build merged two pull requests since the one the app last ran, when it
  launches, then what's new lists those two and nothing older.
- Given the same build launches again, when the window opens, then what's new does not come up.
- Given a fresh userData folder, when the app first launches, then what's new
  does not come up and the build is remembered; the [welcome screen](../welcome/README.md) does.
- Given what's new is open, when you press Enter on a row, then its pull request
  opens in the browser and the list stays up.

## Open questions

- `core.ts` and `renderer.ts` are at their ceiling of 600 code lines, `core.ts` after the window,
  the notices and the quit stayed behind in `main.ts`, and `renderer.ts` after the pane listeners
  moved into `pane-output-wiring.ts`, the board's file listener into `board-wiring.ts`, the notes'
  into `notes-wiring.ts`, the session's save and restore into `session-keeper.ts` and arriving on a
  view into `page-landing.ts`. A feature that
  adds code to `core.ts` or `renderer.ts` past its ceiling needs a seam split out first
  (workflow-decision-1); the next one in `core.ts` is a project's slot opening and closing
  (`spawnProject`, `restorePanes`, `startMainsWaitedOn`, `placeProject` and `closeProjectSlot`).
