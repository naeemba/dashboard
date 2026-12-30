# App: hard rules

The one-line rule is in `CLAUDE.md`, or the entry names the check that holds it;
this is what breaking it looked like.

## app-rule-1: IPC channels are `<noun>:<verb>`

The thing first, then what you do to it: `link:open`, `session:write`,
`board:read`, `pty:resize`, `notification:show`. Every channel in
`src/preload/preload.ts` follows it except `pty:data`, `log:appended` and
`session:restored`, which end in a noun or a past participle and are not
renamed yet; do not copy them.

`channel-names.test.ts` holds every channel to the shape: lower-case words joined
by hyphens, a colon, then the same again. It reads each name `preload.ts` invokes,
sends or listens on, each literal `.handle('…')` on any receiver and
`table.on('…')` in `src/main/`, and each action's name, with or without type
arguments, so `readBoard` fails in CI. It cannot tell that `restored` is not a
verb; that part is still the rule.

`notify:show` did not — two verbs, nothing named. Grep for the channels that
touch notifications and it does not sort next to them, so the next person adds
`alert:send` and now there are three spellings of one idea.

`chat:commands` and `chat:sessions` did not either — two nouns, the verb
missing — and the next channel copied them as `chat:models`. They are
`chat-commands:read` and `chat-sessions:read` now, beside `chat-models:read`:
a list the page asks for is the list's name, then `read`.

`projects:recent` had no verb either, and it sat beside `projects:open` and
`projects:close`, so the next list on `projects` would have copied it. It is
`recent-projects:read`.

## app-rule-2: Imports stay on their process's side

`src/main/` runs in Node, `src/renderer/` in the window, `src/preload/` in the
window with only `electron`, `src/shared/` in both. The rules in
`eslint.config.mjs` fail an import that crosses that line: the renderer
importing main or the preload, main importing the renderer or the preload, the
preload or shared importing anything but shared, a value import of a Node
package (`nodeOnly` in that file, or a builtin with or without `node:`) in the
renderer or shared, a Node package other than `electron` in the preload, and a
DOM package (`domOnly`) outside the renderer. A new dependency that needs one
side goes in its list. A type import of a package is
erased at build and passes; any import of another process's file does not, a
type one included, because the type belongs in `src/shared/`. Static imports,
`import()` and `import('...')` types are all checked, and
`eslint.config.test.ts` fails the day one of those stops matching. The other
way round, `shared-sides.test.ts` fails a module in `src/shared/` that only one
side reaches: it goes beside its importer.

Before the rule, nothing stopped it. A `node:fs` import in a view type-checks,
since one tsconfig shows both Node and DOM types everywhere, and the window
has no Node to give it: the first to notice is the build or the running app,
not `tsc` or the tests, which run in Node. The
type imports were quieter: when `src/` split by process, 58 imports read
`renderer/... -> ../../main/...`, mostly `Project` and `WorktreeEntry` taken
from files that do `fs` work, one value import away from pulling that work
into the window.

`@xterm/addon-serialize` counts as Node on purpose: main runs it over
`@xterm/headless` to copy a pane's screen (`pane-screen-copy.ts`).

## app-rule-3: Core imports nothing from Electron

In `src/main/`, only `main.ts` and the files in `src/main/electron/` import Electron. The rest is
core: projects, cards, the queue, messages, limits, settings and records. It takes what it needs of
a desktop app as plain arguments, `CorePorts` in `src/main/core-ports.ts`: its folders, a clock, a
way to send to the window, a way to show a notice. A core file that needs something new of Electron
gets a line in `CorePorts` and one in `main.ts`; a file that is Electron's through and through goes
in the folder.

The lint fails an import of `electron`, of `electron-squirrel-startup` or of a file in
`src/main/electron/` from core, for a type too, and the ambient `Electron.` types with it: a
function that takes a `BrowserWindow` cannot be called without one, however its type got there.
`eslint.config.test.ts` pins those, and `core.test.ts` starts core with Electron made to throw.

Before the rule, `browser-page.ts` took one constant from the file that holds the views. The command
bundles then reached Electron through it, and every `dashboard` command failed with "Cannot find
module 'electron'" (2.69.0).
