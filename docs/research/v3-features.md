# Every feature for v3, in one list

2026-12-24: a point-in-time list, not a rule. It joins [what we have](v3-what-we-have.md),
[what we want](v3-what-we-want.md) and the agent design on card 529a58b7. Those two studies
keep the keys, folders and sources behind each row. [The plan](v3-plan.md) came after it and wins
where they differ; [its feature map](v3-plan-details.md#11-every-area-and-who-serves-it) says which
stage serves each row.

| State | Meaning | Rows |
|---|---|---|
| Have | In the app today, and other agents do not affect it | 111 |
| Change | In the app today, and other agents over ACP change it | 39 |
| New | To build | 64 |
| Fix | A fault or limit to remove | 32 |
| | **All** | **246** |

**How to use it.** Fill in the last column: `keep`, `change` or `drop` for what we have, and `v3`,
`later` or `no` for the rest. Or answer in a message by code: "K1 drop, 12 v3".

**What is filled in already.** `v3` is on the `v3` milestone or agreed. `needed` follows from
letting another agent run main or the workers. `to shape` is proposed and not yet talked through.
`optional` can wait. An empty cell is yours to decide.

Codes such as `B8` and plain numbers are those of the two studies. Rows 1 and 4 of the second are
split up here: 1 is the agents section, 4 is the new look, which redraws every screen below.
"Works on Claude only" comes from reading source, not from running anything; the prototype (AG7)
checks it.

## Agents, all over ACP

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| AG1 | Choose which agent runs main and which runs the workers: Antigravity (Gemini), Codex, Claude, Grok, OpenCode | New |  | v3 |
| AG2 | Claude has a direct connection too, as an extra, so nothing it does today is lost | New |  | v3 |
| AG3 | Every agent connects over ACP, Claude included | New |  | v3 |
| AG4 | One shared message format that the screen, board, workers and budget read | New |  | v3 |
| AG5 | Each agent says what it can do; the app hides or refuses the rest ahead of time | New |  | v3 |
| AG6 | You sign in to the agent itself; the app never holds the login | New |  | v3 |
| AG7 | A trial first: Antigravity, Codex and Claude in one small screen, each as main, in the sandbox | New |  | v3 |
| AG8 | Profiles: a name for agent, model, effort and permissions, such as "Research" on Gemini | New |  | to shape |
| AG9 | Rules: a profile per purpose (main, coding, research, review), changed per project, card or task | New |  | to shape |
| AG10 | Use a model that runs on your own machine, through an agent that can drive it | New |  | to shape |
| AG11 | The app's own messages between mains, in place of Claude's SendMessage | New |  | needed |
| AG12 | The protection holds on every agent, through a sandbox by the operating system | New |  | needed |
| AG13 | Review runs on any agent, as a workflow its owner writes | New |  | needed |
| AG14 | Instructions to agents that name no Claude-only tool | New |  | needed |
| AG15 | `/btw` on other agents, as a temporary copy of the conversation | New |  | optional |
| AG16 | Rewinding files on other agents, through git | New |  | optional |

## The new look, Linear as the reference

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| 7 | Shared parts to build screens from, behind `appearance.v3` (#744) | Have |  |  |
| 8 | App frame, side rail, status bar and pane headers | New |  | v3 |
| 9 | The board and its filter dialog | New |  | v3 |
| 10 | The card window | New |  | v3 |
| 11 | The Claude screen, its dialogs and popups | New |  | v3 |
| 13 | The settings screen, with an on/off switch | New |  | v3 |
| 15 | Shared dialogs, help and notices | New |  | v3 |
| 16 | The manager | New |  | v3 |
| 17 | Drawer, browser, notes and the nvim frame | New |  | v3 |

## Projects and the window

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| P1 | Open a project: search recent ones, type a path, or use the folder dialog | Have |  |  |
| P2 | Move between tabs: next, previous, last used, or by number | Have |  |  |
| P3 | Reorder the tabs | Have |  |  |
| P4 | Close a project; refused while a worker runs something | Have |  |  |
| P5 | Switch a project between six views, and find it in the one you left | Have |  |  |
| P6 | Keep a list of all your projects with other names, site, deploys and a description, and look one up | Have |  |  |
| P7 | Set rules per project: base branch, worktree folder, setup line, auto-merge, version bump, memory cap | Have |  |  |
| P8 | Get everything back after a restart: projects, order, view, layout, conversations | Have |  |  |
| P9 | Be asked before a quit; a second launch raises the window that is open | Have |  |  |
| 12 | Main stays on the left of every view; board, files and browser open beside it as tabs; main can collapse | New |  | v3 |
| 3 | Turn whole features off, and have the screen, the command and the agents' tools all follow | New |  |  |
| 6 | Run without its window: as a server, or seen from a browser, over an encrypted connection | New |  |  |
| 5 | A record of what happened, shown as a timeline | New |  |  |
| 76 | Search every open project at once (cancelled 2026-11-09) | New |  |  |
| 73 | A test that can draw the app; today focus and layout are checked by hand | Fix |  |  |
| 74 | Hand checks never made: relaunch on macOS and Windows, jobs across a restart | Fix |  |  |

## Board

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| B1 | See a project's cards in seven columns, and move the selection or a card | Have |  |  |
| B2 | Add and open a card; edit its title, description, branch, pull request, assignee, priority | Have |  |  |
| B3 | Make a card a subtask of another, or cut it loose | Have |  |  |
| B4 | Comment on a card; comments are only ever added | Have |  |  |
| B5 | Search every card, sort, and filter | Have |  |  |
| B6 | Plan cards into milestones (`v3/alpha`), show one, close one, set many cards at once | Have |  |  |
| B7 | Cancel a card, delete a cancelled or Done one, undo the last change | Have |  |  |
| B8 | Ship a card: a branch, a worktree and an agent on it | Have |  |  |
| B9 | Have its pull request reviewed and fixed in a loop, and merged if you allow it | Change | A Codex worker's pull request is still reviewed by Claude until row AG13 is built |  |
| B10 | See the card follow its pull request to Review and Done, with the checks' state on it | Have |  |  |
| B11 | Share the board through git, when git tracks it: each change goes to the default branch by itself | Have |  |  |
| B12 | File a card from any Claude session, without touching your branch | Have |  |  |
| B13 | See and remove the worktrees cards were shipped into | Have |  |  |
| B14 | Have a worktree's packages installed, and finished worktrees removed | Have |  |  |
| B15 | Do all of this on GitLab as well as GitHub | Have |  |  |
| 2 | A workflow per column: an agent picks up a card that enters it, then passes it on or sends it back | New |  | v3 |
| 19 | Add, rename or remove a column | New |  |  |
| 18 | Choose which fields every card shows, from a Display button | New |  | v3 |
| 20 | A roadmap view, one column per release | New |  |  |
| 21 | `board add` is safe to run twice | New |  |  |
| 22 | An agent schedules its own follow-up | New |  |  |
| 78 | Throw away a card's worktree with one key (cancelled 2026-11-09) | New |  |  |
| 79 | Read a worktree's diff in tig (cancelled 2026-11-09) | New |  |  |
| 23 | Setting the priority a card already has no longer marks it as edited | Fix |  |  |
| 24 | The subtask box keeps its text when you switch apps | Fix |  |  |
| 40 | A card moves to Done when its pull request merged while the app missed it | Fix |  |  |
| 44 | Opening a board no longer freezes: 330 to 500 ms today, up to 4.1 s on the manager's | Fix |  |  |

## Workers and their queue

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| W1 | Have main start a worker on a task, a card, a folder or a throwaway worktree, with its model, effort and mode | Change | Also takes an agent or a profile |  |
| W2 | Cap the workers per project (4) and in all (8); the rest wait in a queue | Have |  |  |
| W3 | Send a worker another message, or switch its model | Change | Model names come from the agent, not from a Claude list |  |
| W4 | See each worker's state, card, pull request, CI and last message | Have |  |  |
| W5 | Main hears by itself when a worker finishes, is blocked or dies | Change | A report must reach an agent of any kind while its turn runs |  |
| W6 | Close a finished worker; its pane also goes when its pull request lands | Have |  |  |
| W7 | Have workers and their conversations come back after a restart | Change | Over ACP the agent picks the session id, so the app has to store it |  |
| W8 | Have stuck work noticed: a silent worker, an unanswered request, a stalled workflow, a dead background task | Have |  |  |
| W9 | Have a turn retried after an API error, and waited out at the usage limit | Change | ACP has no standard message for "retrying after an API error" |  |
| W10 | Set the default model and effort for workers, or force one model on every session main starts | Change | Defaults become a profile per purpose |  |
| W11 | Leave language servers, claude.ai connectors and some plugins out of workers | Have |  |  |
| W12 | Give every worker of a project standing rules, and a recipe for running its app | Change | The brief reaches every agent, not only Claude |  |
| W13 | Have a merge conflict sent to the agent on that branch, and a dead review restarted once | Have |  |  |
| 32 | Wake a card's worker when its pull request needs it: failed check, comment, conflict | New |  |  |
| 33 | Comment on a line of a worker's diff and send it back as the next prompt | New |  |  |
| 34 | More than one subscription, so work goes on when one reaches its limit | New |  |  |
| 35 | Stop the review loop when a round finds only nits | New |  |  |
| 47 | Stop a Claude session that has been idle for long, and resume it when you return | New |  |  |
| 57 | "Always deliver" for messages held between sessions | New |  |  |
| 36 | `board review` makes the worktree when there is none | Fix |  |  |
| 37 | `pane start --from` finds a branch that is only on another remote | Fix |  |  |
| 38 | Workers stop for each other only over the same functions, not the same files | Fix |  |  |
| 41 | A worktree never starts with half its packages | Fix |  |  |
| 46 | Folded or hidden worker screens stop repainting while you type | Fix |  |  |
| 58 | "No process left" is no longer said while a background server runs | Fix |  |  |
| 66 | Workers survive the app closing on Windows | Fix |  |  |
| 67 | Sessions left by a killed screen host end at once, not at the next start | Fix |  |  |

## Claude screens

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| C1 | Read a conversation as a page: a row per turn with the work folded, or everything | Change | Draws from the shared message format |  |
| C2 | Open a Claude of your own beside main | Have |  |  |
| C3 | Write a prompt with shell line editing, drafts, history search, a suggestion, `/` and `@` lists | Have |  |  |
| C4 | Edit the prompt in nvim | Have |  |  |
| C5 | Attach images, and view images and PDFs | Have |  |  |
| C6 | Queue a prompt while Claude works, or stop it | Change | Taking back a queued prompt rarely works in time on Codex |  |
| C7 | Copy a code block, a paste box as rich text or markdown, or a whole reply | Have |  |  |
| C8 | Follow a link to a pane, a file or a web page | Have |  |  |
| C9 | Answer a permission, a question, a plan or a form | Have |  |  |
| C10 | Change model, permission mode, effort and fast mode | Change | Shows the models, modes and effort levels the agent says it has |  |
| C11 | Start over, resume, branch, rewind (code too) or rename a conversation | Change | Rewinding the files works on Claude only, unless AG16 is built |  |
| C12 | Review every file change of the conversation | Have |  |  |
| C13 | Ask a side question that stays out of the conversation | Change | Claude only, unless AG15 is built |  |
| C14 | Save or copy the conversation as text | Have |  |  |
| C15 | Reconnect, disable or enable MCP servers | Change | Over ACP it is text; Codex cannot turn a server on or off |  |
| C16 | Follow agents and background tasks: open one, stop it, send it to the background | Change | Moving a running task to the background works on Claude only |  |
| C17 | Follow a workflow by phase and agent, and stop it | Change | Claude only: it follows Claude's Workflow tool |  |
| C18 | See what fills the context window | Change | Over ACP only the total, no breakdown |  |
| C19 | See a queued job as a live card in the conversation | Have |  |  |
| C20 | Read Persian, Arabic and Hebrew right to left | Have |  |  |
| C21 | Have a large idle conversation of main's compacted | Have |  |  |
| C22 | See how long the prompt cache stays warm (`warm 42m`, then `cold`) | Change | Unchecked on other agents |  |
| C23 | Have Claude in Chrome's tools on every Claude screen, when Claude Code's own config turns them on | Change | Claude only |  |
| 25 | A strip at the top of main listing what needs you | New |  |  |
| 26 | "To check" and "Running" rows in that strip | New |  |  |
| 82 | See and edit permission rules (waits on the Agent SDK) | New |  |  |
| 83 | Add a note to a permission "yes" (waits on the Agent SDK) | New |  |  |
| 49 | Long conversations cost less to draw | Fix |  |  |

## Terminals

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| T1 | Work with main on the left and workers down the right, and move between them | Have |  |  |
| T2 | Open a plain shell, or close a pane | Have |  |  |
| T3 | Fold, zoom, resize and reorder panes | Have |  |  |
| T4 | Name a pane; else it takes the card's title or the program's | Have |  |  |
| T5 | Be told when a pane needs you: colour, dot on the tab, sound, desktop notice, and a jump to it | Have |  |  |
| T6 | Copy, paste, and clear the line | Have |  |  |
| T7 | Open a file path a program printed, at its line | Have |  |  |
| T8 | Open a pane's scrollback in nvim to search it | Have |  |  |
| T9 | Quit the app, or have it crash, without ending what runs in the shells; an update does end it | Have |  |  |
| T10 | Cap each agent's memory and processes, and see what each pane uses (Linux only) | Have |  |  |
| T11 | Give each pane its own ports and temporary folder | Have |  |  |
| T12 | See the branch of the worktree the focused pane is in | Have |  |  |
| 42 | A plain shell comes back after a restart; a terminal worker gets the app's tools | New |  |  |
| 75 | Find a pane by what is in it (cancelled 2026-11-09) | New |  |  |
| 77 | A project remembers what its panes run (cancelled 2026-11-09) | New |  |  |
| 80 | Search a pane's scrollback in place (cancelled 2026-11-09) | New |  |  |
| 61 | `pnpm` works in a fresh pane, with no corepack signature error | Fix |  |  |

## Manager and its pages

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| M1 | Talk to a main that works across all projects, with workers of its own | Change | Can run on any agent |  |
| M2 | Walk the manager's tabs: terminal, browser, your pages, More | Have |  |  |
| M3 | See everything waiting on you, oldest first, and answer or go to it | Have |  |  |
| M4 | Snooze a waiting item for an hour | Have |  |  |
| M5 | See each project in one line, and preview its panes and worktrees | Have |  |  |
| M6 | See what happened since you last looked | Have |  |  |
| M7 | See the week's usage, what holds the queue, and the queue itself | Have |  |  |
| M8 | Work on every project's board from one place | Have |  |  |
| M9 | Read pages an agent writes for you: progress, charts, checklists, live figures | Have |  |  |
| M10 | Tick an item on a page, or press a button that asks the manager's agent | Have |  |  |
| M11 | See, open and withdraw queued starts and jobs | Have |  |  |
| 27 | Open a row's pull request with a key | New |  |  |
| 28 | Your pages come first in the tab order | New |  |  |
| 29 | A small, cheap model call judges what a worker's report means | New |  |  |
| 30 | Group notices by pull request | New |  |  |
| 31 | Clear sessions that are gone without being asked | New |  |  |
| 45 | Stop re-reading every board while idle (15 MB every 20 s) | Fix |  |  |

## Browser

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| BR1 | Browse the web in tabs inside a project, signed in apart from other projects, tabs kept | Have |  |  |
| BR2 | Go to an address, and open, close, walk, reload, go back and forward | Have |  |  |
| BR3 | Open a local page, an image or a folder of images | Have |  |  |
| BR4 | Let an agent open and read pages: text, screenshot, clickable parts, errors, script | Have |  |  |
| BR5 | Let an agent click, type, press keys, upload files and set a phone's width | Have |  |  |
| BR6 | See which agent holds a tab, and take it back | Have |  |  |
| BR7 | Send chosen sites through a proxy | Have |  |  |
| 48 | Put idle tabs to sleep | New |  |  |
| 62 | Date fields, number fields and scroll events work for agents | Fix |  |  |
| 63 | Google sign-in works; a reopened tab keeps its history; two hosts do not share sign-ins | Fix |  |  |

## Drawer and files

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| D1 | Open a side panel of tools, and set its width | Have |  |  |
| D2 | Walk the project's files as a tree, with ignored and dot files or without | Have |  |  |
| D3 | List the Claude conversations the app started; resume, rename or remove one | Change | Lists every agent's conversations, not only Claude's |  |
| D4 | Find removed conversations again, with what each last reported | Have |  |  |
| D5 | Read files in tabs: markdown, code, JSON and YAML that fold, images, PDFs | Have |  |  |
| D6 | Open a file by part of its name | Have |  |  |
| 81 | Read a file with right-to-left text (cancelled 2026-11-09; the Files view covers it) | New |  |  |
| 68 | List a Claude started by hand in a shell (left out on purpose today) | New |  |  |
| 69 | Links between files work, and the filter finds folders not opened yet | Fix |  |  |

## Notes and nvim

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| N1 | Keep one page of plain text per project, saved as you type | Have |  |  |
| N2 | Draw or write by hand on a second page, saved as an SVG | Have |  |  |
| N3 | Edit in one full-window nvim per project, kept through a quit | Have |  |  |

## Settings, themes, keys and help

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| S1 | Change settings on a screen, or in a file that applies as you save it | Have |  |  |
| S2 | Pick one of 7 themes with a live preview, or set any of 22 colours | Have |  |  |
| S3 | Set the font, its size and the shell | Have |  |  |
| S4 | Make the window see-through | Have |  |  |
| S5 | Zoom the whole window | Have |  |  |
| S6 | Rebind any of the 201 actions, and be told of a clash | Have |  |  |
| S7 | Read what the current screen is and its keys | Have |  |  |
| S8 | Hold Ctrl or Alt to see what it can start here | Have |  |  |
| S9 | Reset the keys, or everything | Have |  |  |
| 14 | Redesign the settings screen | New |  |  |
| 51 | Rebinding a key onto one in use takes it and says so | Fix |  |  |
| 52 | The settings screen stops scrolling sideways | Fix |  |  |

## Jobs

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| J1 | Queue whole test runs and builds, two at a time on the machine, and get the result typed back | Have |  |  |
| J2 | See the queue, and cancel a job | Have |  |  |
| J3 | Set how many run, under what load and memory, and for how long | Have |  |  |
| 70 | A script named `verify` or `ci` goes to the queue; a job left in the background counts as busy | Fix |  |  |

## Usage and budget

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| U1 | See tokens per project and per pane, read from Claude Code's own logs | Change | Reads Claude's logs today; other agents need their own source |  |
| U2 | See every plan limit and when it resets | Change | Per provider; the ACP message for it is still a draft |  |
| U3 | Hold the week's usage to a cap or a daily pace; at it, queued starts wait | Change | One cap per provider |  |
| 60 | Main can ask for a fresh usage reading | Fix |  |  |

## Updates and releases

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| R1 | Be told of a newer release, then download it and restart into it | Have |  |  |
| R2 | Read what changed: the pull requests merged into this build | Have |  |  |
| R3 | Replace terminals still running on an older build | Have |  |  |
| R4 | Restart onto a build you made yourself | Have |  |  |
| R5 | Build, install and release the app | Have |  |  |
| 50 | Alphas and betas from `main`, fixes from `2.x`, and a setting for early versions (#743) | Have |  |  |
| 53 | The screenshot script can press punctuation keys | Fix |  |  |

## Remote host

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| H1 | Let another Dashboard connect to this one, by port and token | Have |  |  |
| H2 | Use this window as a second screen of another machine's projects and shells | Have |  |  |
| 65 | A pane is never blank until its next print | Fix |  |  |

## Markets

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| K1 | See the date in two calendars, weather, Bitcoin, Tether and gold along the manager's foot | Have |  |  |
| K2 | See each price over a week, a month and a year | Have |  |  |

## Hooks and guards

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| G1 | Agents cannot edit a card's file by hand | Change | Must also hold on other agents (AG12) |  |
| G2 | Agents cannot quit, kill or replace the running app | Change | Same |  |
| G3 | Agents install with the project's own package manager | Change | Same |  |
| G4 | An agent writes only in its own worktree | Change | Same |  |
| G5 | Whole test runs and builds go to the job queue | Change | Same |  |
| G6 | Agents do not wait on a job the wrong way | Change | Same |  |
| G7 | A worker cannot change tools every session shares | Change | Same |  |
| G8 | An agent killed at its memory cap is told that is why | Change | Same |  |
| G9 | Subagents are told of the job queue as they start | Change | Same |  |
| G10 | The app knows each session's state: working, blocked, done, failed | Change | Read from the agent's state updates when it is not Claude |  |
| 55 | A guard that breaks refuses the action instead of letting it through | New |  |  |
| 72 | The guard reads two more PowerShell spellings (left out on purpose today) | Fix |  |  |

## Skills

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| L1 | Start any ticket (card, Jira, Notion, GitHub, GitLab) by a fixed method | Change | Must also be installed where the other agents read skills |  |
| L2 | Move a repository's docs into this project's pattern | Change | Same |  |
| L3 | Teach agents to use the project's browser | Change | Same |  |
| L4 | Teach the manager's agent to write pages | Change | Same |  |
| 43 | Move your other projects to the docs pattern (not confirmed finished) | New |  |  |
| 56 | Skills over MCP, a hook before a skill's shell command, our command in the resume hint | New |  |  |
| 64 | A merge request skill runs a `glab` command that fails (another repository) | Fix |  |  |

## The `dashboard` command and the MCP server

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| A1 | Drive the app from any terminal; it starts the app when it has to | Have |  |  |
| A2 | Give any Claude session the same verbs as tools | Change | Other agents get the same tools |  |
| A3 | Wait on a pull request's checks, then merge the commit they passed on | Have |  |  |
| A4 | Open, mark ready and comment on a pull request, safe to run twice | Have |  |  |
| A5 | Get the next free number for a docs rule or decision | Have |  |  |
| A6 | Have main told of the verbs a new build added | Have |  |  |
| 39 | `pr land` stops waiting for CI that never starts after a base change | Fix |  |  |
| 59 | `pr create --body-file -` no longer hangs | Fix |  |  |

## Errors, log and feedback

| | Feature | State | What v3 changes | Decision |
|---|---|---|---|---|
| E1 | See a failure or a refusal in one line, and carry on working | Have |  |  |
| E2 | Get errors as desktop notices while the window is away | Have |  |  |
| E3 | Search what the app did and what went wrong | Have |  |  |
| E4 | See what got in the agents' way: their own words and every refusal | Have |  |  |
| E5 | Turn such an entry into a card, or tick it handled | Have |  |  |
| 54 | Warn before a Claude sign-in expires | New |  |  |
| 71 | A progress notice stays while the work goes on | Fix |  |  |
| 84 | Correct the docs that contradict the app or each other | Fix |  | v3 |
