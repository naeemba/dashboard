# Features

The app's features as one list, `FEATURES`: what each is called, whether it can be turned off,
what it needs, and what it owns. Every door reads it, so a feature is turned off in one place.
Every optional one has a switch ([Turning one off](#turning-one-off)); the rest are what the app is
and always on.

## Files

Folders: `src/shared/features/`, `src/main/features/`.

- The list and who owns what: `feature-list.ts`; the questions the doors ask of it: `features.ts`,
  `features.test.ts`
- The answer, on or off for a project, from the switches its process holds: `is-feature-on.ts`
- The switches, one per optional feature, and how the person's and a project's word combine:
  `feature-switches.ts`, `feature-switches.test.ts`
- Where main and the commands read the switches, and when: `src/main/features/switches.ts`,
  `switches.test.ts`; the window's, and pages leaving a view: `src/renderer/app/feature-pages.ts`
- The nouns and tools held to the list, and main's doors with a feature off:
  `src/main/command/feature-commands.test.ts`
- The screen's doors with a feature off: `src/renderer/keys/feature-doors.test.ts`

## The list

| Feature | Can be turned off | What it owns, in short |
|---|---|---|
| projects | no | The tabs and the drawer, `project`, `pr` and `docs` |
| agents | no | The Claude screen, `mcp`, `message`, `profile`, `guide`, `/start-task` |
| terminals | no | The terminals view and its keys, the shell and the font |
| settings | no | The settings screen, updates, zoom and theme, `app` and `--version` |
| keys | no | The help dialog and every binding in the file |
| errors | no | `feedback`, and the notification of an error |
| board | yes | The board view, `board`, `/create-task`, following pull requests |
| workers | yes | `pane` and `workers`, dispatching, reviews, the worktree list |
| browser | yes | The browser view, `browser`, the `dashboard-browser` skill |
| files | yes | The files view, quick open, Explorer, the changes panel |
| notes | yes | The notes view, its text and its handwriting |
| editor | yes | The nvim view, a pane's scrollback in it, a prompt edited in it |
| manager | yes | The manager's screens, its pages, `page` |
| jobs | yes | `job`, the queue, what agents are told about heavy runs |
| usage | yes | `budget`, the token counts, the usage popup |
| remote-host | yes | The port another Dashboard joins on |
| markets | yes, needs manager | The date, weather, prices and build version along the manager's foot |

An entry points at rows and copies none: views by mode, keys by action group or by name, commands
by their first word, which their MCP tools share, settings by their top-level key. A key an entry
names is that feature's, whatever group it is listed under; one that opens a view goes with the
view.

## Turning one off

`SWITCHED_FEATURES` is every optional feature of the list. The person's word is the feature's row
under Features in the settings screen (`features.<name>` in settings.json, default on), its words
the entry's `label` and `about` (features-decision-4). A project's own is `features` in its
`projects.yaml` entry, written by hand, and wins over the person's either way,
but for what is the whole app's (below):

    - name: crm
      path: ~/ghq/crm
      features:
        browser: false
        editor: false

Four features are, in part or whole, the whole app's, so a project's word does less there:

| Feature | What is the whole app's | A project's `false` | A project's `true`, the row off |
|---|---|---|---|
| remote-host | The port | Nothing: the port stays open | The port stays open for every screen, though the row says off |
| markets | The foot line | Nothing | Nothing: the line is gone |
| manager | The manager's screens, which follow the row | `page` is refused in that project | `page` runs in that project; the screens are gone |
| usage | The counts and the budget's hold | `budget` is refused and the usage popup's key goes there; the cap still holds that project's starts | The counts go on, and the cap holds every project's starts |

A change to either file counts as soon as it is saved. What is cheap to take down goes at once:

- the view, its icon in the title row, its keys, its help and settings rows (the row that turns it
  on stays); a page on the view goes to its terminals;
- its clocks, and what each feature closes itself (the table below);
- its commands and tool calls, a running session's included, refused with `the browser is turned
  off for this project` (`commandRefusal`, the one place the sentence and its condition are).

What an off feature does beyond its rows, and what stays:

| Off | What happens |
|---|---|
| board | `$DASHBOARD_BOARD` is refused as `dashboard board` is, its `guard` hook aside. No review starts, since it reads its card by that command. The cards stay on disk |
| workers | `pane.start` and a held start are refused, a shipped card's and a review's included. A start already queued waits, open panes go on, and a finished card's worktree is removed once workers is on again; off for one project alone, it is still removed |
| browser | Its tabs close ([browser](../browser/README.md#turned-off)) |
| files | Explorer leaves the drawer's rail; a file link opens over the page, or in VS Code when Settings says so |
| notes | The notes stay on disk |
| editor | Files open in VS Code, from every door (nvim-decision-3). Without its `code` command they open in the files view, or over the page with files off too, with no Edit row; a tab already open keeps its own until its file is opened again. An nvim already running goes on, unseen |
| manager | Its tab keeps its terminals and its browser. Markets goes with it |
| jobs | The guard lets a heavy run go in the pane, and still refuses one that leaves the pane's memory scope; one killed at the pane's cap is still told so. A job already queued may wait until jobs is on again |
| usage | The counts go and no budget holds a start, nor is its cap drawn on the overview. The plan's meters on the status bar go too |
| remote-host | The port closes, and a screen that had joined is dropped; on again, it listens |
| markets | The foot line goes, the date, weather, prices and build version with it; on again, it reads every source at once |

What needs a new session: an agent running at the time keeps the tools its session listed, the
prompt it was started with and its skills. A call it makes is refused all the same.

A door that serves the whole app stays while any project has the feature on, so a project's `true`
over the person's `false` keeps the skill on disk. A session in a project with it off is started
with that skill hidden (`hidden-skills.ts`, skills-decision-5).

A feature that `needs` another is off while that one is, whatever its own switch says. Both rows
say so (`needsNote` in `settings-sections.ts`): Manager's that markets goes with it, and, with it
off, Markets' `Off while Manager is.`

## The doors

| Door | Asks |
|---|---|
| The views' icons in the title row (`chrome-bars.ts`), and every change of view (`showMode`), which shows the terminals instead | `isViewOn`, `shownView` |
| The manager's tabs, More's list and the keys along them (`isOnManager`) | `isViewOn` |
| A key pressed (`heardOn`; the drawer matches its own, `toolsOn` in `drawer-rows.ts`), the rows of the help dialog and the which-key strip (`shortcutRows`) | `isActionOn` |
| The settings screen's rows, keys included; a group left with none goes | `isSettingOn`, `isActionOn` |
| `dashboard <noun>` and its usage (`routeDashboardCommand`) | `isCommandOn`, `commandRefusal` |
| A command in the sandbox, where the settings are hidden: what the session was handed at its start (`DASHBOARD_FEATURES`) | `isCommandOn`, `commandRefusal` |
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
- A new feature is a name in `FeatureName` and an entry in `FEATURES`. An optional one has to say
  its `label` and `about`, and that alone gives it its switch and its row.
- A door never asks `isFeatureOn` itself, and never names a feature (features-decision-1).

## Scenarios

- Given a new action in the group `modes` that opens no view, when the tests run, then
  `features.test.ts` fails naming it.
- Given a new noun in `NOUNS` that no entry lists, when the tests run, then
  `feature-commands.test.ts` fails naming it.
- Given the browser off for a project, when an agent there runs
  `dashboard browser tabs`, then it is refused with `the browser is turned off for this project`.
- Given usage off, when the usage sweep's clock ticks, then no log is read, and where each session
  is is still saved, which is what a restart resumes from.
- Given the Browser row turned off with a project on its browser, then the page shows its
  terminals, no icon in the title row is the browser's, and Ctrl+Shift+B does nothing.
- Given the row off and one project's `features: { browser: true }`, then only that project has it.
- Given the Manager row off, then its strip names only its terminal and its browser, its foot line
  is gone, and the Markets row says `Off while Manager is.`
- Given nvim off, when a path printed in a terminal is opened, then VS Code opens it and no nvim
  starts; without its `code` command the files view shows it, or with Files off too, it opens over
  the page.
- Given jobs off, when an agent runs `pnpm test`, then the guard lets it run.
- Given remote-host off, then nothing listens on `host.port`; on again, it does, with no restart.
- Given a `projects.yaml` that stops reading halfway through an edit, then each project keeps the
  switches it had.

## Open questions

- Prose that names a feature in passing is split for the browser only: the help blurbs, the MCP
  server's instructions, the command's usage and the `/start-task` text still name the others.

Left as they are with their feature off:

- `node "$DASHBOARD_SESSION"` runs its program without `routeDashboardCommand`, since the pane hooks
  share it: a worker started before the switch reports through it. `board --project <name>` asks
  about its pane's project, not the one it acts on.
- The keys that walk the manager's strip go with the manager, so its terminals and its browser are
  reached by their own keys.
- The manager's overview still reads each project's board with the board off.
