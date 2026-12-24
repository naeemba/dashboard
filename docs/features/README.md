# Features

The app's features as one list, `FEATURES`: what each is called, whether it can be turned off,
what it needs, and what it owns. Every door reads it, so a feature is turned off in one place.
Nothing can be turned off yet: `isFeatureOn` says yes to everything.

## Files

Folder: `src/shared/features/`.

- The list, who owns what, and the questions the doors ask: `features.ts`, `features.test.ts`
- The answer, on or off for a project: `is-feature-on.ts`
- The nouns and tools held to the list, and main's doors with a feature off:
  `src/main/command/feature-commands.test.ts`
- The screen's doors with a feature off: `src/renderer/keys/feature-doors.test.ts`

## The list

| Feature | Can be turned off | What it owns, in short |
|---|---|---|
| projects | no | The tabs and the drawer, `project`, `pr` and `docs` |
| agents | no | The Claude screen, `mcp`, `/start-task` |
| terminals | no | The terminals view and its keys, the shell and the font |
| settings | no | The settings screen, updates, zoom and theme, `app` and `--version` |
| keys | no | The help dialog and every binding in the file |
| errors | no | `feedback`, and the notification of an error |
| board | yes | The board view, `board`, `/create-task`, following pull requests |
| workers | yes | `pane` and `workers`, dispatching, reviews, the worktree list |
| browser | yes | The browser view, `browser`, the `dashboard-browser` skill |
| files | yes | The files view, quick open, Explorer |
| notes | yes | The notes view, its text and its handwriting |
| editor | yes | The nvim view, a pane's scrollback in it, a prompt edited in it |
| manager | yes | The manager's screens, its pages, `page` |
| jobs | yes | `job`, the queue, what agents are told about heavy runs |
| usage | yes | `budget`, the token counts, the usage popup |
| remote-host | yes | The port another Dashboard joins on |
| markets | yes, needs manager | The date, weather and prices along the manager's foot |

An entry points at rows and copies none: views by mode, keys by action group or by name, commands
by their first word, which their MCP tools share, settings by their top-level key. A key an entry
names is that feature's, whatever group it is listed under; one that opens a view goes with the
view.

## The doors

| Door | Asks |
|---|---|
| The names at the foot (`chrome-bars.ts`), and every change of view (`showMode`), which shows the terminals instead | `isViewOn`, `shownView` |
| The manager's tabs, More's list and the keys along them (`isOnManager`) | `isViewOn` |
| A key pressed (`heardOn`; the drawer matches its own, see Open questions), the rows of the help dialog and the which-key strip (`shortcutRows`) | `isActionOn` |
| The settings screen's rows, keys included; a group left with none goes | `isSettingOn`, `isActionOn` |
| `dashboard <noun>` and its usage (`routeDashboardCommand`) | `isCommandOn`, `commandRefusal` |
| The MCP server's list of tools (`toolsFor`), and what a new build added (`buildChangeNote`) | `isCommandOn` |
| Main's and a worker's prompt, the MCP server's instructions, the skills installed at launch | `guideLines`, `isGuideOn` |
| What an optional feature runs on a clock, and each project a clock walks | `whileOn`, `isTimerOn` |

The project a door asks about is its folder. A door that serves the whole app, such as a timer, an
installed skill or the settings screen, asks with null, which means on for any project. The
manager's screens ask with its empty path, its browser with `manager`, and main's side (its prompt,
its commands, the MCP server) with `~/.dashboard`. `askedProject` turns all three into the empty
path, so one answer reaches every door.

## Adding to it

- A new view, key, noun or tool that no feature owns fails a test, as one that two own does. A key
  in a group a feature already owns, and a tool under a noun it owns, need nothing.
- A new feature is a name in `FeatureName` and an entry in `FEATURES`.
- A door never asks `isFeatureOn` itself, and never names a feature (features-decision-1).

## Scenarios

- Given a new action in the group `modes` that opens no view, when the tests run, then
  `features.test.ts` fails naming it.
- Given a new noun in `NOUNS` that no entry lists, when the tests run, then
  `feature-commands.test.ts` fails naming it.
- Given the browser off for a project (only a test can say so today), when an agent there runs
  `dashboard browser tabs`, then it is refused with `the browser is turned off for this project`.
- Given usage off, when the usage sweep's clock ticks, then no log is read, and where each session
  is is still saved, which is what a restart resumes from.

## Open questions

- Prose that names a feature in passing is not split by feature: the help blurbs (`shown six
  ways`), the first sentence of the MCP server's instructions, the `mcp` noun's help, the end of
  the command's usage, and the `/start-task` text.
- `otherBrowserWarning` still tells main that a worker uses this project's browser. It is given no
  project.

Doors the off-switch of their feature still has to reach, none of them the browser's but the second:

- `node "$DASHBOARD_BOARD"` and `node "$DASHBOARD_SESSION"` run their programs without
  `routeDashboardCommand`, and `board --project <name>` acts on another project than its pane's. The
  board guard and the pane hooks share those programs and have to go on working.
- A skill of a feature that is off is not written, but a copy from an earlier launch stays.
- With jobs off, the guard still sends a heavy run to the queue (`heavy-runs.ts`), and the review
  prompt still says to.
- More's list is read once, when the manager's page is built.
- With files off, the drawer still draws the Explorer button on its rail and hears Explorer's keys
  while it has the keyboard: `drawer-view.ts` matches them itself, not through `heardOn`.
- With remote-host off, only the heartbeat stops. `startHost` still listens on the port, so a
  screen can join, and one that drops off is not noticed.
- With markets off, only the later reads stop. `createMarketsView` still draws the line and reads
  each price once at launch, so those stay on screen and go stale.
