# What we have: every feature and today's architecture (2026-12-23)

2026-12-23, at version 2.86.0 (commit `43632ac87`): a point-in-time list, not a rule and not a plan.
It says what the app does today, so the owner can decide what v3 keeps. What we want to add is the
companion study's subject. #743 (update channel) and #744 (base UI parts) were open and are not
counted.

**How to use it.** Part 1 is one row per feature, with an empty last column for `keep`, `change` or
`drop`. The code at the start of a row (`B8`) is its name in the other parts. Part 2 is the
architecture. Part 3 is what looks doubtful, with evidence and no verdict. Part 4 says which lists
were checked.

**How to read a row.**

- Keys are the Linux and Windows defaults. A mac mostly has Cmd where these say Ctrl, and Option
  where they say Alt. Most keys can be rebound; part 3, point 13 lists the ones that cannot.
- "Command" words follow `dashboard`: `board ship` is `dashboard board ship`. Nearly all of them
  are MCP tools too (`board_ship`), so a row names a tool only where that is not the case.
- "Automatic" means the app does it by itself.
- Folders are under `src/`. The size under each heading counts TypeScript and CSS lines that are
  neither blank nor comment, in the folders of that name in `main/`, `renderer/` and `shared/`,
  tests apart. The code that runs a request from the screen or the command is counted once, under
  "Shared code" at the end of part 1.
- An area's full account is its `docs/<name>/README.md`, which is the source of each row unless the
  row cites another.

## The app in ten lines

1. Each project is a tab. It opens on a main Claude session with worker panes beside it.
2. You talk to main. Main starts workers, each a Claude of its own, usually in its own git worktree.
3. Work is written on a kanban board kept as files in the project's repository.
4. Moving a card to Ship starts an agent on it. Its pull request starts a review by itself.
5. A queue limits how many workers run, and another how many test runs and builds run.
6. The first tab, the manager, shows what needs you across every project.
7. Each project also has an nvim, a web browser agents can drive, notes, and a file viewer.
8. Agents drive all of it through one command, `dashboard`, and the same verbs as MCP tools.
9. Guards refuse what agents must not do, such as quitting the app or editing a card by hand.
10. Shells and workers outlive a quit or a crash of the app. An update to a new build ends the
    shells, and starts each pane again; workers on Claude screens go on (docs/updates,
    workers-decision-6).

## 1. Features by area

### Projects and the window

Size: projects 704 lines, app 5,051 (window, tabs, dialogs, log, shared helpers).
Docs: projects, app.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| P1 | Open a project: search recent ones, type a path, or use the folder dialog | Ctrl+S; `project open` | `renderer/app`, `main/actions/project` | |
| P2 | Move between tabs: next, previous, last used, or by number | Ctrl+], Ctrl+[, Ctrl+O, Ctrl+1 to 9, click; `project focus` | `renderer/app` | |
| P3 | Reorder the tabs | Ctrl+Shift+1 to 9, or drag | `renderer/app` | |
| P4 | Close a project; refused while a worker runs something | Ctrl+Q; `project close` | `main/actions/project` | |
| P5 | Switch a project between six views, and find it in the one you left | Ctrl+T, Ctrl+N, Ctrl+B, Ctrl+Shift+N, Ctrl+Shift+B, Ctrl+Shift+O, or the names along the foot | `renderer/app`, `shared/keys` | |
| P6 | Keep a list of all your projects with other names, site, deploys and a description, and look one up | `project list`, `find`, `add`, `set`; `init` and `remove` have no tool; or edit `~/.dashboard/projects.yaml` | `main/projects` | |
| P7 | Set rules per project: base branch, worktree folder, setup line, auto-merge, version bump, memory cap | `project set` for the first two; the file by hand for the rest | `main/projects` | |
| P8 | Get everything back after a restart: projects, order, view, layout, conversations | Automatic | `main/app`, `main/actions/pane` | |
| P9 | Be asked before a quit; a second launch raises the window that is open | Automatic | `main/app` | |

### Board

Size: 5,539 lines, the largest area after the Claude screen. Docs: board, ship.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| B1 | See a project's cards in seven columns, and move the selection or a card | Arrows, Shift+arrows, drag; `board list`, `show`, `move` | `renderer/board` | |
| B2 | Add and open a card; edit its title, description, branch, pull request, assignee, priority | N, Enter, T, E, B, R, A, P; `board add`, `set` | `renderer/board` | |
| B3 | Make a card a subtask of another, or cut it loose | Tab, Shift+Tab | `renderer/board` | |
| B4 | Comment on a card; comments are only ever added | C; `board comment` | `renderer/board` | |
| B5 | Search every card, sort, and filter | /, S, F, Shift+F | `renderer/board` | |
| B6 | Plan cards into milestones (`v3/alpha`), show one, close one, set many cards at once | M, Shift+M, X, G; `--milestone` on `board add`, `set`, `list` | `renderer/board`, `shared/board` | |
| B7 | Cancel a card, delete a cancelled or Done one, undo the last change | D, U | `renderer/board` | |
| B8 | Ship a card: a branch, a worktree and an agent on it | Move into Ship; `board ship` | `main/ship` | |
| B9 | Have its pull request reviewed and fixed in a loop, and merged if you allow it | Automatic when the pull request opens; move into Review; `board review` | `main/ship` | |
| B10 | See the card follow its pull request to Review and Done, with the checks' state on it | Automatic, each minute | `main/board` | |
| B11 | Share the board through git, when git tracks it: each change goes to the default branch by itself | Automatic | `main/board` | |
| B12 | File a card from any Claude session, without touching your branch | `/create-task` | `main/board` | |
| B13 | See and remove the worktrees cards were shipped into | Ctrl+Shift+W, then D | `main/ship`, `renderer/ship` | |
| B14 | Have a worktree's packages installed, and finished worktrees removed | Automatic | `main/ship`, `main/actions/worktree` | |
| B15 | Do all of this on GitLab as well as GitHub | Automatic, by the remote's address | `main/app/forge.ts` | |

### Workers and their queue

Size: 4,717 lines, with 6,727 of tests. Docs: workers.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| W1 | Have main start a worker on a task, a card, a folder or a throwaway worktree, with its model, effort and mode | `pane start`, or `pane claim` then `pane run` | `main/workers`, `main/actions/pane` | |
| W2 | Cap the workers per project (4) and in all (8); the rest wait in a queue | Settings; `pane queue`, `unqueue` | `main/workers` | |
| W3 | Send a worker another message, or switch its model | `pane send`, `pane model` | `main/actions/pane` | |
| W4 | See each worker's state, card, pull request, CI and last message | Alt+W (D there withdraws a queued start); `pane list`, `status`, `report` | `main/workers`, `renderer/chat` | |
| W5 | Main hears by itself when a worker finishes, is blocked or dies | Automatic | `main/workers` | |
| W6 | Close a finished worker; its pane also goes when its pull request lands | `pane finish`, `release`; automatic on a land | `main/workers` | |
| W7 | Have workers and their conversations come back after a restart | Automatic | `main/actions/pane`, `main/workers` | |
| W8 | Have stuck work noticed: a silent worker, an unanswered request, a stalled workflow, a dead background task | Automatic; `workers.stallMinutes` in the file | `main/workers` (`stall.ts`, `watchdog.ts`) | |
| W9 | Have a turn retried after an API error, and waited out at the usage limit | Automatic | `main/workers` (`turn-failures.ts`, `usage-limit.ts`) | |
| W10 | Set the default model and effort for workers, or force one model on every session main starts | `workers` | `main/command`, `main/actions/settings` | |
| W11 | Leave language servers, claude.ai connectors and some plugins out of workers | Settings, two rows | `main/workers` | |
| W12 | Give every worker of a project standing rules, and a recipe for running its app | Write `.dashboard/worker-brief.md` and `.dashboard/preview.md` | `main/workers/project-brief.ts` | |
| W13 | Have a merge conflict sent to the agent on that branch, and a dead review restarted once | Automatic, from `pr land` and the review | `main/workers`, `main/ship` | |

### Claude screens

Size: 7,527 lines, the largest area, in 99 files. Docs: chat.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| C1 | Read a conversation as a page: a row per turn with the work folded, or everything | Alt+V, Alt+Up, Alt+Down, Alt+Shift+O | `renderer/chat` | |
| C2 | Open a Claude of your own beside main | Ctrl+Shift+A | `main/workers` | |
| C3 | Write a prompt with shell line editing, drafts, history search, a suggestion, `/` and `@` lists | Ctrl+W, Ctrl+U, Ctrl+K, Ctrl+Y, Alt+Y, Alt+S, Ctrl+R, Tab | `renderer/chat` | |
| C4 | Edit the prompt in nvim | Ctrl+G | `main/nvim` | |
| C5 | Attach images, and view images and PDFs | Paste, drop, Alt+D, Alt+I | `renderer/chat` | |
| C6 | Queue a prompt while Claude works, or stop it | Enter, Up, Escape | `renderer/chat` | |
| C7 | Copy a code block, a paste box as rich text or markdown, or a whole reply | Alt+C, Alt+Shift+C, Alt+Shift+M, `/copy` | `renderer/chat` | |
| C8 | Follow a link to a pane, a file or a web page | Alt+G, click | `renderer/chat` | |
| C9 | Answer a permission, a question, a plan or a form | The box over the prompt | `renderer/chat` | |
| C10 | Change model, permission mode, effort and fast mode | Alt+M, Shift+Tab, Alt+Shift+F, `/model`, `/plan`, `/effort`, `/fast`, or a click on the foot | `renderer/chat` | |
| C11 | Start over, resume, branch, rewind (code too) or rename a conversation | Alt+Shift+N, `/clear`, `/resume`, `/branch`, `/rewind`, `/rename` | `main/chat`, `main/actions/session` | |
| C12 | Review every file change of the conversation | `/diff` | `renderer/chat` | |
| C13 | Ask a side question that stays out of the conversation | `/btw` | `renderer/chat` | |
| C14 | Save or copy the conversation as text | `/export` | `renderer/chat` | |
| C15 | Reconnect, disable or enable MCP servers | `/mcp` | `renderer/chat` | |
| C16 | Follow agents and background tasks: open one, stop it, send it to the background | Alt+T, Alt+X, Alt+B, Alt+A | `renderer/chat` | |
| C17 | Follow a workflow by phase and agent, and stop it | Alt+P | `renderer/chat` | |
| C18 | See what fills the context window | Alt+U, `/context`, Alt+Shift+U to measure again | `renderer/chat` | |
| C19 | See a queued job as a live card in the conversation | Automatic | `renderer/chat/chat-job.ts` | |
| C20 | Read Persian, Arabic and Hebrew right to left | Automatic | `renderer/chat` | |
| C21 | Have a large idle conversation of main's compacted | Automatic; `main.idleCompactionTokens` in the file | `main/actions/session` | |
| C22 | See how long the prompt cache stays warm (`warm 42m`, then `cold`) | A Claude screen's foot; the workers popup, Alt+W | `renderer/chat`, `shared/usage` | |
| C23 | Have Claude in Chrome's tools on every Claude screen, when Claude Code's own config turns them on | Automatic; `claudeInChromeDefaultEnabled` or `CLAUDE_CODE_ENABLE_CFC` | `main/chat/chat-chrome.ts` | |

### Terminals

Size: panes 2,416 lines, processes 578. Docs: panes, processes.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| T1 | Work with main on the left and workers down the right, and move between them | Alt+1 to 9, Ctrl+Left, Ctrl+Right, Alt+H, J, K, L | `renderer/panes`, `shared/panes` | |
| T2 | Open a plain shell, or close a pane | Ctrl+Shift+T, Ctrl+Shift+X | `main/panes` | |
| T3 | Fold, zoom, resize and reorder panes | Alt+Z, Alt+F, Alt+=, Alt+-, Alt+Shift+J, Alt+Shift+K, drag | `renderer/panes` | |
| T4 | Name a pane; else it takes the card's title or the program's | Alt+N | `renderer/panes` | |
| T5 | Be told when a pane needs you: colour, dot on the tab, sound, desktop notice, and a jump to it | Automatic; Ctrl+Shift+J; one settings row for the sound | `renderer/panes`, `renderer/app` | |
| T6 | Copy, paste, and clear the line | Ctrl+Shift+C, Ctrl+Shift+V; clear is bound on a mac only | `renderer/panes` | |
| T7 | Open a file path a program printed, at its line | Click, or Alt+O and a letter | `main/nvim`, `renderer/nvim` | |
| T8 | Open a pane's scrollback in nvim to search it | Ctrl+` | `main/nvim` | |
| T9 | Quit the app, or have it crash, without ending what runs in the shells; an update does end it | Automatic | `main/panes` (the pane host) | |
| T10 | Cap each agent's memory and processes, and see what each pane uses (Linux only) | Automatic; settings, two rows | `main/processes` | |
| T11 | Give each pane its own ports and temporary folder | Automatic | `main/command` | |
| T12 | See the branch of the worktree the focused pane is in | Status bar | `renderer/app/status.ts` | |

### Manager and its pages

Size: manager 3,849 lines, pages 426. Docs: manager.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| M1 | Talk to a main that works across all projects, with workers of its own | The first tab, Ctrl+T | `main/manager` | |
| M2 | Walk the manager's tabs: terminal, browser, your pages, More | Alt+H, Alt+L, click; arrows and Enter in More | `renderer/manager` | |
| M3 | See everything waiting on you, oldest first, and answer or go to it | Overview: arrows, Enter, or type the answer | `shared/manager`, `renderer/manager` | |
| M4 | Snooze a waiting item for an hour | Z, Shift+Z | `renderer/manager` | |
| M5 | See each project in one line, and preview its panes and worktrees | Overview: Enter, Right, Left; Backspace removes a worktree | `renderer/manager` | |
| M6 | See what happened since you last looked | Overview, the "while you were away" line | `shared/manager/away.ts` | |
| M7 | See the week's usage, what holds the queue, and the queue itself | Overview, top line; Alt+Q | `renderer/manager` | |
| M8 | Work on every project's board from one place | Ctrl+B, Ctrl+Up, Ctrl+Down, Escape | `renderer/manager` | |
| M9 | Read pages an agent writes for you: progress, charts, checklists, live figures | `~/.dashboard/pages`; arrows, Enter; `page check` | `shared/pages`, `renderer/manager` | |
| M10 | Tick an item on a page, or press a button that asks the manager's agent | Enter, on the page | `main/actions/page` | |
| M11 | See, open and withdraw queued starts and jobs | Queues: arrows, Enter, D | `renderer/manager` | |

### Browser

Size: 2,734 lines. Docs: browser.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| BR1 | Browse the web in tabs inside a project, signed in apart from other projects, tabs kept | Ctrl+Shift+B | `main/browser`, `renderer/browser` | |
| BR2 | Go to an address, and open, close, walk, reload, go back and forward | Ctrl+L, Alt+T, Ctrl+W, Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+R, Alt+Left, Alt+Right | `renderer/browser` | |
| BR3 | Open a local page, an image or a folder of images | Type its path | `main/browser/local-files.ts` | |
| BR4 | Let an agent open and read pages: text, screenshot, clickable parts, errors, script | `browser open`, `go`, `read`, `screenshot`, `snapshot`, `eval`, `console`, `network` and the moves | `main/browser` | |
| BR5 | Let an agent click, type, press keys, upload files and set a phone's width | `browser click`, `type`, `press`, `upload`, `resize`, `reset` | `main/browser` | |
| BR6 | See which agent holds a tab, and take it back | Ctrl+Shift+E; `browser tabs`, `claim`, `release`, `close` | `main/browser` | |
| BR7 | Send chosen sites through a proxy | `browser proxy` | `main/browser` | |

### Drawer and files

Size: 1,857 lines. Docs: drawer, keys.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| D1 | Open a side panel of tools, and set its width | Ctrl+Shift+D, Alt+=, Alt+-, drag | `renderer/drawer` | |
| D2 | Walk the project's files as a tree, with ignored and dot files or without | Ctrl+Shift+F, Alt+Shift+I, Alt+. | `renderer/drawer`, `main/drawer` | |
| D3 | List the Claude conversations the app started; resume, rename or remove one | Ctrl+Shift+S; Enter, F2, Delete | `main/drawer`, `main/workers` | |
| D4 | Find removed conversations again, with what each last reported | Ctrl+Shift+M | `renderer/drawer` | |
| D5 | Read files in tabs: markdown, code, JSON and YAML that fold, images, PDFs | Ctrl+Shift+O; Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+W, Ctrl+Shift+T | `renderer/drawer` | |
| D6 | Open a file by part of its name | Ctrl+P | `renderer/app/quick-open.ts` | |

### Notes and nvim

Size: notes 578 lines, nvim 334. Docs: notes, nvim.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| N1 | Keep one page of plain text per project, saved as you type | Ctrl+Shift+N | `renderer/notes` | |
| N2 | Draw or write by hand on a second page, saved as an SVG | Ctrl+Shift+H, then P, E, C, W, Z, Shift+X | `renderer/notes` | |
| N3 | Edit in one full-window nvim per project, kept through a quit | Ctrl+N | `main/nvim` | |

### Settings, themes, keys and help

Size: settings 870 lines, keys 1,419. Docs: settings, keys.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| S1 | Change settings on a screen, or in a file that applies as you save it | Ctrl+, or `~/.config/dashboard/settings.json` | `renderer/settings`, `main/settings` | |
| S2 | Pick one of 7 themes with a live preview, or set any of 22 colours | Settings | `shared/app/themes.ts` | |
| S3 | Set the font, its size and the shell | Settings | `renderer/settings` | |
| S4 | Make the window see-through | `opacity` in the file | `main/app` | |
| S5 | Zoom the whole window | Ctrl+=, Ctrl+-, Ctrl+0 | `shared/app/zoom.ts` | |
| S6 | Rebind any of the 201 actions, and be told of a clash | Settings; X there unbinds one | `shared/keys` | |
| S7 | Read what the current screen is and its keys | Ctrl+H | `renderer/keys` | |
| S8 | Hold Ctrl or Alt to see what it can start here | Hold the key | `renderer/keys` | |
| S9 | Reset the keys, or everything | Settings, last two rows | `renderer/settings` | |

### Jobs

Size: 626 lines, plus the guard that sends runs here (G5). Docs: jobs.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| J1 | Queue whole test runs and builds, two at a time on the machine, and get the result typed back | `job run`; the guard also does it for an agent | `main/jobs`, `main/actions/job` | |
| J2 | See the queue, and cancel a job | `job list`, `job cancel`; Queues (M11) | `main/jobs` | |
| J3 | Set how many run, under what load and memory, and for how long | Settings, four rows | `shared/settings` | |

### Usage and budget

Size: 537 lines. Docs: usage, command.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| U1 | See tokens per project and per pane, read from Claude Code's own logs | Overview, status bar | `main/usage` | |
| U2 | See every plan limit and when it resets | Alt+Q on a Claude screen; meters on its foot | `renderer/chat` | |
| U3 | Hold the week's usage to a cap or a daily pace; at it, queued starts wait | `budget`; settings, three rows | `main/usage`, `main/command` | |

### Updates and releases

Size: 166 lines, plus 6 actions. Docs: updates, workflow.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| R1 | Be told of a newer release, then download it and restart into it | Automatic every six hours; Ctrl+Shift+G; one settings row | `main/update`, `main/actions/update` | |
| R2 | Read what changed: the pull requests merged into this build | Opens after an update; Ctrl+Shift+L | `shared/app/whats-new.ts` | |
| R3 | Replace terminals still running on an older build | Automatic at launch; else Ctrl+Shift+G | `main/actions/update` | |
| R4 | Restart onto a build you made yourself | `app restart`; no tool | `main/command` | |
| R5 | Build, install and release the app | `/rebuild`, `/release` in this repository | `scripts/` | |

### Remote host

Size: 603 lines, with 827 of tests. Docs: remote-host.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| H1 | Let another Dashboard connect to this one, by port and token | Settings, two rows; `host.bind` in the file | `main/remote-host` | |
| H2 | Use this window as a second screen of another machine's projects and shells | Ctrl+S, last row; `dashboard --remote` | `main/remote-host`, `renderer/remote-host` | |

### Markets

Size: 356 lines. Docs: markets.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| K1 | See the date in two calendars, weather, Bitcoin, Tether and gold along the manager's foot | Automatic every half hour; Alt+R; settings, one row for the place | `renderer/markets` | |
| K2 | See each price over a week, a month and a year | Alt+E, click | `renderer/markets` | |

### Hooks and guards

Size: workflow 1,220 lines and the shell reader 113, with 1,681 of tests. Docs: workflow, jobs,
board. A guard refuses an agent's call and says what to do instead. G1 to G4 reach every Claude
session on the machine, because the app adds them to `~/.claude/settings.json`. G5 to G10 are only
in sessions the app starts.

| | What it does for you | How it acts | Folder | Keep / change / drop |
|---|---|---|---|---|
| G1 | Agents cannot edit a card's file by hand | Refuses, names the command | `main/board/board-guard.ts` | |
| G2 | Agents cannot quit, kill or replace the running app | Refuses | `main/workflow` | |
| G3 | Agents install with the project's own package manager | Refuses the other ones | `main/workflow` | |
| G4 | An agent writes only in its own worktree | Refuses, names who is at work there | `main/workflow` | |
| G5 | Whole test runs and builds go to the job queue | Refuses, or queues the run itself | `main/workflow/heavy-runs.ts` | |
| G6 | Agents do not wait on a job the wrong way | Refuses | `main/workflow` | |
| G7 | A worker cannot change tools every session shares | Refuses, workers only | `main/workflow` | |
| G8 | An agent killed at its memory cap is told that is why | Adds a note to the failed call | `main/workflow` | |
| G9 | Subagents are told of the job queue as they start | Adds a line to their context | `main/workflow` | |
| G10 | The app knows each session's state: working, blocked, done, failed | Reporting hooks on each turn and tool call | `main/workers/dispatch.ts`, `main/chat` | |

### Skills

Size: 701 lines. Docs: skills. The installed app writes these to `~/.claude/skills` at every launch,
so every Claude session on the machine has them.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| L1 | Start any ticket (card, Jira, Notion, GitHub, GitLab) by a fixed method | `/start-task`; every shipped card uses it | `main/skills` | |
| L2 | Move a repository's docs into this project's pattern | `/adopt-docs` | `main/skills` | |
| L3 | Teach agents to use the project's browser | `dashboard-browser`, read by agents | `main/skills` | |
| L4 | Teach the manager's agent to write pages | `dashboard-pages`, read by agents | `main/skills` | |

The fifth skill is `/create-task` (B12). `/pr-loop`, which runs the review in B9, is not the app's:
it comes from another repository (ship-decision-4).

### The `dashboard` command and the MCP server

Size: 1,976 lines. Docs: command. The verbs of each area are in that area's rows. These rows are
what the command adds itself.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| A1 | Drive the app from any terminal; it starts the app when it has to | `dashboard <noun> <verb>`, `--help`, `--version` | `main/command` | |
| A2 | Give any Claude session the same verbs as tools | Automatic on Claude screens; `dashboard mcp` elsewhere | `main/command` | |
| A3 | Wait on a pull request's checks, then merge the commit they passed on | `pr wait`, `pr land`; no tool | `main/command` | |
| A4 | Open, mark ready and comment on a pull request, safe to run twice | `pr create`, `ready`, `comment`; no tool | `main/command` | |
| A5 | Get the next free number for a docs rule or decision | `docs next-id` | `main/command` | |
| A6 | Have main told of the verbs a new build added | Automatic | `main/command/command-surface.ts` | |

### Errors, log and feedback

Size: errors 179 lines, friction 566. Docs: errors, app, friction.

| | What you can do | How you reach it | Folder | Keep / change / drop |
|---|---|---|---|---|
| E1 | See a failure or a refusal in one line, and carry on working | Status bar; Escape clears it | `shared/errors`, `renderer/errors` | |
| E2 | Get errors as desktop notices while the window is away | Automatic; one settings row | `renderer/errors` | |
| E3 | Search what the app did and what went wrong | More, Log: type, arrows, Enter, Alt+C, Escape | `renderer/manager`, `main/app` | |
| E4 | See what got in the agents' way: their own words and every refusal | More, Feedback: arrows, Enter; L, K, P, T, Escape filter; `feedback`, `feedback list` | `main/friction`, `renderer/manager` | |
| E5 | Turn such an entry into a card, or tick it handled | C, H; `feedback link`, `handled` | `renderer/manager` | |

### Shared code

`main/actions` (3,940 lines, 4,218 of tests) is not a feature of its own. It holds 73 named actions,
one for each thing that can be asked of the app, so a key, a command and a timer all run the same
code (docs/actions). `main.ts`, `renderer.ts` and `preload.ts` are another 1,331 lines that connect
everything.

## 2. Today's architecture

An Electron app in TypeScript, with no UI framework: views build the page by hand. Whole size:
49,272 lines of code, 3,840 of CSS and 47,598 of tests.

### The processes

| Process | What it owns | Ends with the app? |
|---|---|---|
| Main (`src/main/main.ts`) | Every decision that changes something: projects, panes, cards, queues, git, settings, files | Yes |
| Window (`src/renderer/renderer.ts`) | Drawing, keys, and which pane or card is selected; no access to files | Yes |
| Browser tabs | One sandboxed page per tab, with no way to call the app (browser-decision-1) | Yes |
| Usage worker | A thread of main that counts tokens in Claude Code's logs | Yes |
| Pane host (`pane-host-entry.ts`) | Every shell, nvim, terminal worker and job (panes-decision-1) | No |
| Screen host (`screen-host-entry.ts`) | Workers drawn as Claude screens; none on Windows (workers-decision-6) | No |
| Claude Code | One process per main and per worker: main's under the app, a screen worker's under the screen host, a terminal worker's under the pane host | Only the mains |
| The command (`dashboard-cli-entry.ts`) | One short run per command; `mcp` stays for a session | Not part of it |
| Guard hooks (`board-cli-entry.ts`) | One short run before each file edit or shell call of an agent | Not part of it |

On Linux each shell, Claude and job runs in a systemd scope of its own, so its memory can be capped
and read (docs/processes).

### How they talk

- **Window to main:** Electron messages, through one typed list of 132 calls
  (`src/shared/app/bridge.ts`, `src/preload/preload.ts`).
- **Main to the pane host and the screen host:** a local socket each, one JSON message per line.
  Each has a protocol number, so an app and a host of different builds can still meet.
- **Command, hooks and MCP server to main:** another local socket. Many board and project verbs only
  edit files and work with the app closed.
- **Main to Claude:** the Agent SDK for a Claude screen; typed text and hooks for a terminal worker.
- **A second screen to its host:** a websocket carrying the same calls as the window's, on
  `127.0.0.1` unless the file says otherwise (remote-host-decision-3). Browser, settings, updates,
  notices and markets stay on the local machine (`remote-protocol.ts`).
- **By file:** main watches the board, notes, pages, settings and feedback files, so a change by an
  agent or an editor shows at once.
- **By timer:** main also looks again on its own: worktrees, reviews, memory and jobs every 5
  seconds; usage and queued starts every 30; pull requests, stalls and idle mains every minute.

### Where state is kept

| Where | What |
|---|---|
| The project, `.dashboard/` | The board, one file per card; notes and handwriting; worker brief; preview recipe |
| `~/.dashboard/` | `projects.yaml`; the manager's pages and its own board |
| `~/.config/dashboard/` | `settings.json`, `.env`, and which ports each pane holds |
| App data: what was open | `session.json`, `recents.json`, `chat-sessions.json`, `screen-workers.json`, `session-index.json`, `project-names.json`, `main-contexts.json`, `browser-tabs.json` |
| App data: work under way | `worktrees.json`, `pane-queue.json`, `jobs.json` and a log per job |
| App data: records | `dashboard.log`, `friction.log`, `friction-triage.json`, `usage-counts.json`, `whats-new.json`, `command-surface.json` |
| App data: the rest | Each project's browser sign-ins, the hosts' sockets, a copy of the command programs |
| The window's own storage | Board sort, filter, shown milestone and closed milestones per project; full or summary view per screen; drawer width; snoozed items; when you last looked at the manager |
| The project's git | The board's shared copy; which remote and base branch it uses |
| `~/.claude/`, Claude Code's own | The app writes its skills, the guard program and one hook entry, and shares `usage-7d.json`; it reads the conversation logs |
| `~/.config/systemd/user/` | Three slices, Linux only |
| `~/.cache/dashboard/tmp` | A temporary folder per pane and job (macOS: `~/Library/Caches`) |

Three things are worth knowing when you weigh a change. State in the window's storage is on one
machine and no command can read it: an agent cannot ask which milestone you are looking at
(docs/board). There is no database: every record but the logs is a file the app rewrites whole. And
the only copy of a conversation is Claude Code's own.

### What it depends on outside itself

| Kind | Programs or services | Needed for |
|---|---|---|
| Must have | Claude Code (the SDK brings its own; terminal workers use yours), `git`, a shell | Everything |
| Must have for agents | `node` on the PATH | The command, the hooks, the MCP server |
| For pull requests | `gh`, or `glab` on GitLab; `~/.claude/workflows/pr-loop.js` | Card following, review, landing |
| For the editor | `nvim` | The nvim view, file links, scrollback, the prompt editor |
| Linux only | `systemd-run`, `systemctl`, `journalctl` | Memory caps and what was killed |
| Per project | `pnpm`, `npm`, `yarn` or `bun` | Installing packages in a worktree |
| Small tools | `ps`, `lsof`, `du`, `unzip`, `ditto`, `xattr` | Free panes, sizes, updates |
| Network | GitHub's releases; CoinGecko, Wallex, Open-Meteo | Updates; the markets line |
| Main libraries | Electron, the Claude Agent SDK, xterm, node-pty, marked, highlight.js, Markdoc, Vega, ws, yaml | The app itself |

## 3. What looks doubtful

Observations only. Whether people use a feature was not measured: nothing here says "unused", only
what the code and docs show. The first group is where most decisions are.

### Several features for one job

1. **Four places show the queue.** The overview's fold (M7), the Queues section (M11), the workers
   popup (W4) and a page's live jobs block (M9). Two are kept on purpose: the fold cannot withdraw a
   start (manager-decision-8).
2. **Two manager home screens.** The pages (M9) are tabs of the strip, after terminal and browser,
   and the overview moved under More (manager-decision-11). Both can show usage, workers, jobs and
   pull requests.
3. **Three lists of past conversations.** Sessions (D3), Memory (D4) and `/resume` (C11). The first
   two list what the app started; `/resume` lists what Claude Code has on disk.
4. **A file opens in two different places.** Click a path in a terminal and it opens in nvim; click
   the same path on a Claude screen and it opens in the read-only viewer (docs/panes, docs/chat).
5. **Two kinds of worker.** A worker is a Claude screen or a terminal, each with its own host
   process, restore path and hooks. The terminal is the default only on Windows, where the screen
   host does not exist (`hasScreenHost`); elsewhere it needs `--terminal`.
6. **Two lists of what went wrong.** The log (E3) and feedback (E4) are separate files and screens.
   A job the queue refused is in the second only.
7. **Two worktree lists.** The dialog (B13) and the overview's preview (M5), each with its own
   remove key: D in one, Backspace in the other.
8. **Usage is shown in six places.** The overview, the status bar, a Claude screen's foot, its
   popup, a page's live block and `budget`. They mix two different figures: tokens counted from
   logs, and the plan's percentage.
9. **Three ways for an agent to use a browser.** The app's own, Claude in Chrome and Playwright.
   Every worker's instructions spend text on which to pick (browser-decision-12), and Google sign-in
   does not work in the app's own (docs/browser, open questions).

### Far from the app's main job

10. **Markets (K1, K2).** 356 lines and three outside services. No other feature reads any of it.
    Bitcoin and gold have no setting; only the weather's place has.
11. **Handwriting (N2).** About 380 of the notes area's 578 lines. No command or tool reads either
    notes page, so an agent sees them only by opening the file.
12. **Remote host (H1, H2).** 603 lines, but its cost is wider: every new call has to be sorted into
    "this machine" or "the host". The browser is this machine's, so the host's tabs are not seen,
    and the folder dialog is refused.

### Nothing points to it, or it does nothing

13. **Keys outside the key table.** These are written into the views, so the settings screen cannot
    rebind them: N, C, B, R, T, E and A in the open card's window (`board-detail.ts`); F2 and Delete
    in Sessions (`drawer-rows.ts`); D in the worktree dialog (`worktree-view.ts`); X on the settings
    screen (`settings-view.ts`); A, which folds everything, in the JSON and YAML viewer
    (`data-folds.ts`); and Delete and Backspace on a prompt's attachment
    (`chat-attachment-keys.ts`). Rebind "edit title" from T to Y and Y works on the board, but
    inside the open card only T does. Arrows, Enter, Escape and the paging keys inside dialogs
    and lists are fixed too, and are not counted here.
14. **Keys listed where they do nothing.** On a project's board, help lists three keys that only
    work on the manager's (keys-decision-1). Ctrl+Q is listed on manager screens where it does
    nothing (keys-decision-2).
15. **Ten settings with no row on the settings screen.** By file or a command only: `opacity`,
    `host.bind`, `browser.idleMinutes`, `browser.proxy`, `workers.stallMinutes`, `workers.model`,
    `workers.effort`, `workers.everyModel`, `main.idleCompactionTokens`. The tenth, `remote`, is
    saved when you connect. (`zoom` has no row either, but has keys.)
16. **Unused code: almost none.** Every one of the 132 window calls is used, and no source file is
    left without a user. Eight exported functions and constants are there for tests alone. Two read
    as live review logic and are not: `reviewFinishedAtHead` and `mergeRequestFinishedAtHead`
    (`review-finished.ts`); the app calls `reviewFinished` and `loopProgressOn`. The others are
    `isSelfMatched`, `editsOtherWorktree`, `readabilityFailures`, `PAGE_TAGS`, `BLURB_WORD_LIMIT`
    and `COMMAND_ONLY`. Types and styles were not checked.

### A lot of code for what it does

17. **Reading shell commands to guard agents (G2 to G9).** 1,333 lines and 1,681 of tests, the
    largest part being G5 (413 lines). It works out whether a typed command is a whole test run,
    through loops, `xargs`, subshells and heredocs. The docs call it routing, not security
    (jobs-decision-7).
18. **Workers.** 4,717 lines and 6,727 of tests, before the actions they use. Much of it exists for
    recovery: resume, stalls, retries, limits, dead hosts (W7 to W9).
19. **Landing a pull request (A3).** 333 lines in `pull-request-cli.ts` and 62 that read GitHub
    workflow triggers, around one `gh pr merge`.
20. **Old formats still read.** Two board layouts (`board.json` and `cards/<id>.json`, which
    `card-file.mjs` says is "read forever"; cards are now written as `cards/*.md`, and finished ones
    as `archive/<YYYY-MM>/*.md`), older hosts' messages, the `session` name for `pane`, and the
    removal of an old skill.
21. **Four separate command programs.** `board`, `session`, `dashboard` and `create-task` are built
    apart, though `dashboard` already contains the first two.
22. **Seven files at or near the 600-line limit.** `renderer.ts` 600, `chat.css` 599,
    `chat-view.ts` 598, `board-view.ts` 591, `main.ts` 583, `session-requests.ts` 583, `page.ts`
    542. A feature that would take one past 600 has to split it first.

### Docs that disagree with the app

23. **A shipped card's column.** docs/board says it "goes back to where it was"; docs/ship says it
    moves into Doing, which is what happens.
24. **Shells and restarts.** docs/settings says of the worktree list that "no shell outlives" the
    app; the pane host keeps them (T9).
25. **Shells and updates.** docs/panes and docs/projects say a shell outlives an update;
    docs/updates and panes-decision-3 say the new build ends it and starts the pane again.
26. **The closed drawer.** docs/projects says it "takes no room at all"; docs/drawer says its rail
    is always there.
27. **Old counts.** docs/chat says thirteen screen commands and the code has fourteen; docs/app has
    `main.ts` at 494 lines and it is 583; the verb table in docs/command leaves out `workers` and
    `page`.
28. **Volume.** The docs are about 325,000 words. `docs/superpowers/` holds plans and designs from
    September and October that its index calls "not the record".

## 4. Lists checked

Every entry of each list was matched to a row above.

| List | Where | Entries | Rows |
|---|---|---|---|
| Key actions, `ACTIONS` | `src/shared/keys/actions.ts` | 201 in 16 groups | Next table |
| Project views, `PROJECT_MODES` | `src/shared/keys/modes.ts` | 6 | P5 |
| Manager views, `MANAGER_MODES` | `src/shared/keys/modes.ts` | 6 | M2, M3, M9, M11, E3, E4 |
| Settings rows, `settingsRows` | `src/renderer/settings/settings-rows.ts` | 283 on Linux: 31 headings, 201 keys, 51 others | Below |
| Settings sections in the file | `src/shared/settings/settings.ts` | 20 | Below, and part 3, point 15 |
| MCP tools, `DASHBOARD_TOOLS` | `src/main/command/mcp-tools.ts` | 61 | Below |
| Verbs with no tool, `COMMAND_ONLY` | the same file | 15 | Below |
| Claude screen commands | `src/shared/chat/chat-commands.ts` | 14 | C7, C10 to C15, C18 |
| Drawer tools, `DRAWER_TOOLS` | `src/shared/drawer/drawer.ts` | 3 | D2, D3, D4 |
| Skills | `src/main/skills/install-skills.ts` | 5 | B12, L1 to L4 |
| Guards | `src/main/workflow/guard-program.ts` | 7 | G1 to G7 |
| Other hooks | `board-guard.ts`, `dispatch.ts`, `screen-workers.ts`, `main-hooks.ts` | 3 kinds | G8, G9, G10 |
| Actions in main | `src/main/actions/` | 73 | Every area; docs/actions lists them |
| Feature docs index | `docs/README.md` | 24 features, 2 cross-cutting | Each area's "Docs" line |

**Key actions by group:**

| Group | Entries | Rows |
|---|---|---|
| projects | 32 | P1 to P4, D1 to D4, D6 |
| app | 9 | S1, S5, S7, B13, R1, R2, T5 |
| modes | 6 | P5 |
| terminals | 30 | T1 to T4, T6 to T8, C2 |
| board | 32 | B1 to B7, M8 |
| manager | 9 | M3, M4, M5, M7 |
| sections | 4 | M2, K1, K2 |
| pages | 3 | M9, M10 |
| more | 3 | M2 |
| log | 5 | E3 |
| queues | 4 | M11 |
| feedback | 10 | E4, E5 |
| notes | 7 | N2 |
| claude | 34 | C1, C3 to C8, C10, C11, C16 to C18, W4, U2 |
| browser | 9 | BR2, BR6 |
| files | 4 | D5 |

**Settings rows that are not keys (51):** theme and colours 23 (S2); font and shell 3 (S3); weather
1 (K1); host 2 (H1); review 2 (B9); budget 3 (U3); workers 4 (W2, W11); jobs 4 (J3); agents 2 (T10);
Explorer 2 (D2); updates 1 (R1); errors 1 (E2); notices 1 (T5); reset 2 (S9).

**MCP tools (61):** board 8 (B1, B2, B4, B8, B9); pane 12 (W1 to W4, W6); project 7 (P1, P2, P4,
P6); browser 22 (BR4 to BR7); job 3 (J1, J2); feedback 4 (E4, E5); and one each for `budget` (U3),
`workers` (W10), `version` (A1), `docs` (A5) and `page` (M9).

**Verbs with no tool (15):** `pr` 5 (A3, A4); `project init` and `remove` (P6); `app restart` (R4);
and seven that only hooks or other commands call: `board guard` (G1), `pane notify`, `failed`,
`landed`, `conflicted`, `held` and `ci` (G10, W6, W9, W13, G4, W2).

**Entries that fit no feature:** none. Two sit oddly: the markets keys are in the group `sections`,
and the drawer's keys are in the group `projects`.

**Features that are on no list.** None of the app's own keys, settings, tools or skills is matched
to these, so they were found from the docs and the source: A2, A6, B10, B11, B14, B15, BR3, C9, C19,
C20, C22, C23, E1, M6, P8, P9, R5, S8, T9, T11, T12, U1, W5, W7, W9, W12 and W13. A plan made only
from the app's own lists would miss them.

**Not checked.** The app was not run for this study, and no usage was measured. Behaviour is as the
docs and the code say; part 3 lists where the two were found to disagree, but the docs were not
compared with the code line by line.
