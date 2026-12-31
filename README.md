# dashboard

Keyboard-first terminal dashboard for running Claude Code across several projects. Each project is a
page: its main Claude session on the left, always, and on the right the workers that session
dispatches, or a kanban board, a notes page, an nvim, a web browser or a file, each one key away.
The first tab, the manager, is every project at once. [docs/](docs/README.md) has a folder per
feature with the detail.

![The terminals view: acme-shop's main session on the left, three workers on the
right](docs/screenshots/terminals.png)

## What it does

- **A first launch that asks.** Seven short steps: which of your agents to use (Claude or OpenCode,
  with the command to install or sign in to one that is missing), a first project from the
  repositories you changed last, how much freedom agents get, how many work at once, and the look.
  Enter goes through them. First steps in the settings, or Ctrl+Shift+I, opens them again.
  [Welcome](docs/welcome/README.md)
- **Any agent in a pane.** New Agent under the + button, or Ctrl+Shift+Y, opens an agent that speaks
  [ACP](https://agentclientprotocol.com) in a worker pane, on the same screen with the same keys. It
  has the models, efforts and images the agent offers, and the help lists what it does not. It goes
  on while the app is closed and comes back with its conversation. It needs the agent's ACP program;
  Claude's is `npm install -g @agentclientprotocol/claude-agent-acp`; OpenCode and Google's
  Antigravity have it built in. Antigravity is [not tried yet](docs/agents/README.md#antigravity)
  with a sign-in.
  Claude is used unless you choose another, on the first launch or in the Agent row under New chats
  in the settings. What you choose is also each project's main session, the workers it starts, the
  cards you ship and the manager, so none of them needs Claude. A main you have already talked to
  changes when its project opens next. The model menu in the message box lists every agent's
  models. Pick another agent's there and the chat goes on in a new pane, with a summary and the
  whole conversation to read, while the first stays as it was. Agents need Node 22.12 or later as
  the `node` of your login shell. Not on Windows yet. It works in a sandbox, and from there its
  `dashboard` command starts more agents, runs jobs and uses the project's browser.
- **The Claude screen.** A project's main session is Claude Code drawn as a page rather than a
  terminal: tables as tables, highlighted code, diffs, images, slash commands and rewind. A worker's
  report is one line until you unfold it, and main's answers stand out from the notices around them.
  It opens on a summary: each turn is what you asked, one row folding its work ("worked 6m12s · 23
  tools", a click or Alt+O unfolds it), and main's last answer in full; Alt+V switches to the full
  transcript and back, remembered per screen, with the same message kept in view.
  Worker reports that arrive together share one row, a line for each, unfolding to the reports.
  While a job, background task or turn is still going, a live line ends the summary with a turning
  mark, what it is and how long it has run ("job j3379: pnpm check · running 2m14s"); a click opens
  its log or task.
  Over main's conversation, Needs you lists what waits on you in the project (main's open question
  or decision, failed checks), To check its cards with an open pull request and failed jobs, but a
  worker's, and Running counts the workers under them. Alt+Shift+Y walks the rows and Enter goes to
  one; Alt+Shift+Z folds it all to one line, which lights up when something new needs you. A file
  path in a message is a link: a click, or Alt+O's letters, opens it in a tab of the project's
  Files view, or in VS Code when Settings says so, on the line it names (`main.ts:42`). The button
  beside a web link or a file link, or Alt+Shift+G, chooses where to open that one: the editor, the
  project's browser, or copy it. Alt+Up and Alt+Down walk the conversation; Alt+H/J/K/L still move
  between panes from it, Alt+F still zooms its pane and Alt+N still names it. Alt+Shift+O unfolds
  the selected entry, Alt+Shift+N starts a new conversation and Alt+Shift+F turns fast mode on or
  off. Its running tasks sit in a panel over the box, a row each with what it is, how it stands and
  its clock; a background command is named by what its call says it does, or its command in a few
  words, with its exit code once it ends and its command line over its output. The ✕ at a running
  row's end, or Alt+X on the picked row, stops it; an agent or a workflow asks first. It runs with
  the project's own CLAUDE.md, settings, skills, hooks and MCP servers. A notice that only says
  something began or waits (a queued start started) wakes no turn of its own: main reads it with the
  next report, result or message you type. Text written for pasting elsewhere, a ticket's Summary or
  a QA guide, is a box of its own with Copy (rich text, pastes formatted into Jira) and MD
  (markdown, for Notion and Slack) on top, which Alt+Shift+C and
  Alt+Shift+M press on the selected message. A `mermaid` block in a finished message is drawn as a
  diagram, and stays code with the reason under it when it cannot be. A Persian, Arabic or Hebrew
  paragraph reads right to left, and such a box (```rtl) is drawn and copied that way.
  [Chat](docs/chat/README.md)
- **Workers.** Main hands tasks to workers with `node "$DASHBOARD_COMMAND" pane start "<task>"`,
  each in a pane of its own, and hears back when one is done: the worker's report, a long one cut to
  its start and end, and `pane report <id>` prints the whole of it, also after a release. A pool
  holds them to 4 running in a project and 8 in all (`workers.cap`, `workers.totalCap`); a start
  past either is queued and starts when a slot frees. When the usage cap holds the queue, main and
  the status bar hear it once, with the usage, the cap and the `budget --cap` that lets it go, and
  again when it does. A worker stopped on Claude's usage limit reads `usage limit until 4:40pm`,
  holds the queue until then, and is sent `continue` after the reset. `--model`, `--effort` and
  `--mode` on `pane start`, `pane run` and `board ship` choose what the worker runs on
  (`workers.model` and `workers.effort` are the defaults, set by
  `dashboard workers --model fable --effort high` with no restart, and `none`, typed or written in
  the file by hand, is Claude Code's own); `dashboard workers --every-model fable` puts every
  worker, resume and subagent on one model from the next start, and
  `--every-model none` hands each stage its own default back (a worker started under it resumes on
  it; `pane model` switches one). `pane model <id> <name>` (the `pane_model` tool) moves a running
  worker onto another model without losing its conversation; a restart puts it back on the model it
  started on. `pane start --worktree` gives a worker a throwaway worktree, removed with its pane,
  cut off the base (`dashboard project set <name> --base <remote>/<branch>` names one on any
  remote) or, with `--from <ref>`, at a branch to work on or a commit; every worktree the
  app makes runs the project's `worktreeSetup` from projects.yaml, else its frozen install, and goes
  in `<project>.worktrees/` unless `project set <name> --worktrees .worktrees` names a folder. A
  worker's pane is named for its task, on its bar, the status bar and `pane list`:
  `pane start --name <words>`, else a shipped card's title, else its prompt's first words. A worker
  starts without the language servers, claude.ai connectors, synced skills and plugins no worker
  used, about 15k tokens off each one's prompt (`workers.languageServers`, `workers.extras` give
  them back). Alt+W on the Claude screen lists main's workers and its queue, Enter goes to one, D
  withdraws a queued start. Each pane gets a range of ten ports of its own (`PORT`,
  `DASHBOARD_PORTS`), and on Linux each agent runs in a systemd scope capped at 4G of memory
  (`agents` in the settings), so one that runs away is killed alone and main is told why. A turn
  whose model request has had no answer for 15 minutes is interrupted and resumed. Work in another
  project goes to that project's main: `project open <name>` names it, and main sends it the task.
  Before `dashboard project init` writes `~/.dashboard/projects.yaml`, a project open or recent
  in the app is named by its folder. A pane, worker or main that needs you (a question, a
  permission, a finished worker's report) plays a short sound once and is named in the title row;
  a click, or Ctrl+Shift+J, goes there, and its project's tab carries a red dot
  while it asks or a green one once a worker is done. The settings' Sound row turns the sound off.
  [Workers](docs/workers/README.md), [Processes](docs/processes/README.md)
- **Jobs.** Every whole test suite, build, typecheck or lint an agent would run goes through one
  queue for the machine: a hook stops it in the agent's own call, `dashboard job run -- '<command>'`
  registers it, and the app runs a few at a time and types each result, leading with what failed,
  into the session that asked, how it ended its first line and its last. `job run --wait` waits in
  the call instead, never piped or in the background; a workflow subagent uses it in Bash, and is
  refused the `job_run` tool, whose result would go to its worker. Every subagent is told of the
  queue, in a project with a check the queue knows (a `package.json`, Cargo, Go, Maven, Gradle,
  pytest or compose file); elsewhere main, workers and subagents are told their checks run in their
  own call. A loop running the suite once per file counts as the whole run; test files, a filter or
  up to three folders (never `.` or `src`) still run in the call, and `job run` takes one alone or
  beside a whole run. Any other command that ends but is too heavy for the agent's own call, such
  as building a large index, goes to the queue too: a known check registers with no verdict,
  anything else waits on auto mode's, as it would run directly. A refusal names what tripped it
  and prints the line to queue. A job shows on the Claude screen as a live card.
  [Jobs](docs/jobs/README.md)
- **The board.** To do, Doing, Done and Cancelled, or any columns you like, one file per card under
  `.dashboard/board/`. Moving a card starts nothing until you set its column up: with an
  instruction, a card that enters it gets a branch, a worktree and an agent. `dashboard pr land`
  merges a pull request once CI is green, and starts over when another merge moved the base under
  it; a failed check is printed as the failing tests, each said to be in the diff or not. A card
  says who works it, the person and their agent, and another person's card is not shipped. A column
  says in `column-settings.json` whether its cards are not started, in progress, finished or
  cancelled, so a board can have any columns: one with Ideas, Building and Shipped counts the same,
  and the app adds none to it. A column can also have an instruction there: a card that enters it
  starts an agent on it, whose pass or fail moves the card on or back with the reason as a comment.
  The agent can also ask you a question and go on with your answer, and a card that fails twice in a
  column waits for you. An instruction you have not read, one that came by git or from an agent, is
  shown to you once (`I` on the card) before it runs. The card says which column's run it is in,
  whether that is at work, waits for a place or waits for you, and Shift+R, or a click on Run again,
  runs its column on it once more. Moving a card while its run is at work asks whether to stop it or
  let it finish. A column can name the agent and model its runs use, so one agent builds and another
  checks, and the column a card sits in while one works, as a card dropped in Ship can sit in Doing.
  `O`, or the gear on a column, opens all of that as a form; nothing needs writing in the file. The
  form also renames, moves and deletes the column, its cards and the settings that name it following
  a rename, and Shift+N, or the + after the last column, adds one: empty, or from an example for
  building a card, QA or review, whose text you then change as you like. Main can add, rename, move
  and set up a column when you ask it to, with `dashboard board column set`. A column can also say
  that cards come to it when their pull request opens, merges or is closed without merging, and no
  pull request moves a card before that, so merged cards can wait in a Ready to release until you
  release them. Agents edit the board only through the `board` command. Enter or a click opens a
  card's window, with its subtasks and comments, where a click or Enter on a field edits it. / finds
  a card: the live ones first, each with its column, priority, age and pull request, and its
  description beside the list. The top row searches, sorts and filters (`needs me`, `running`,
  `changed today`), its Display button picks the fields every card shows, and Done shows the last 14
  days. [Board](docs/board/README.md), [Ship](docs/ship/README.md)
- **Notes.** A page of free text and a page of handwriting per project, kept beside the board.
  [Notes](docs/notes/README.md)
- **The drawer.** A rail of tools on the left of every page, always there, Explorer on top; a
  tool's icon or key shows or hides its panel, Ctrl+Shift+D the last one shown:
  Sessions (Ctrl+Shift+S) lists the Claude conversations the app started, to resume or rename,
  each led by a dot for how it stands (yellow working, red asking, green done, grey idle or closed),
  Delete or a row's × moving a gone one into Memory (Ctrl+Shift+M), which keeps what each last
  reported and resumes it from there;
  Explorer (Ctrl+Shift+F) lists every file a folder at a time, the ones git ignores dimmed and dot
  files slanted, each hidden by its key or setting, its filter searching every file quick open
  finds, and opens any of them in the Files view (Ctrl+Shift+O): a tab per file, read only,
  markdown rendered, code highlighted, an image as itself, a PDF in Chromium's viewer, each
  project's tabs and places kept through a restart. It shows the checkout or any worktree (Alt+W,
  the focused worker's by default) with its branch, pull request and checks, and colours what the
  branch changed (Alt+C lists that alone); Alt+V opens VS Code, and a
  Settings row opens every file there instead of in Files and nvim. The panel's edge or Alt+= and
  Alt+- resize it, and the width is kept. [Drawer](docs/drawer/README.md)
- **The changes panel.** Cmd+D (Ctrl+Shift+R off a mac), or the branch button on a worker, opens its
  branch's changes to the right of it: the changed files in a list, a click jumping to one, and
  every diff under it, old and new side by side or in one column. A line's + comments on it, and
  each comment is a chip on that worker's message box, or main's, that goes with what you send.
  [Drawer](docs/drawer/README.md#the-changes-panel)
- **The terminal panel.** Cmd+J (Ctrl+Shift+` off a mac) slides a shell of the project up over any
  view, and hides it again; it runs on while hidden and through a restart. Its top edge, or Alt+=
  and Alt+-, resizes it. [Panes](docs/panes/README.md#the-terminal-panel)
- **The browser.** A web browser per project with its own sign-ins, so a site signed in once stays
  signed in for that project, with back, forward and reload buttons beside the address bar. Your
  tabs come back after a restart, the first time the project's browser is shown. Agents
  drive the same tabs with `dashboard browser`: `open` and `go` answer once the page loads, and
  open a file too (an .html with its relative images, an image, a PDF, or a folder of images as a
  gallery),
  refuse a load that failed with why, and with `--read` print the page too; `snapshot` lists a
  page's controls by section, iframe forms included, with the required fields still empty; `click`,
  `type` and `press` answer what changed, and `type` with no ref types into the focused element;
  `read --find` prints only the matching blocks; `eval --code` runs inline code, each call in a
  scope of its own, `--until` waits on it, `--timeout` bounds the waits and the script, up to 120
  seconds, and an answer prints inline up to 10,000 characters; `upload` answers a button's file
  chooser. `browser.proxy` in the settings sends the sites it lists through a proxy; `browser proxy`
  shows, sets and clears it. Turned off in the settings, your tabs and sign-ins are kept.
  [Browser](docs/browser/README.md)
- **The manager.** Its tabs are its own terminals, its own browser, your pages, then More, which
  lists the rest; Alt+H and Alt+L walk them. The overview, under More, has a status line led by the
  week's usage against the budget cap (its age when the reading is stale), then while they hold
  Claude's usage limit and the starts a gate holds (`3 starts held: budget`), under it the starts
  and jobs waiting and running, unfolded with Alt+Q to say why each waits, what needs you across
  every project (a red pull request, a failed job, a pane near its memory cap among them), longest
  waiting first, each one snoozed with Z until it changes or for an hour, then a line per project
  (its workers by state, cards not started and in progress, open pull requests with their checks,
  five-hour tokens, its last event; Enter walks its terminals and worktrees in the preview beside
  the list), what merged, failed, asked and finished while you were away, each walkable to its
  events, a board of every open project and its own, and the log. Its queues section is every
  project's queued pane starts and the machine's jobs; its feedback section is what the app recorded
  getting in its agents' way (every guard refusal, every failed command) and what agents sent with
  `dashboard feedback`, each entry linked to a card or ticked handled, the new ones first. Your
  pages are Markdoc files in `~/.dashboard/pages` the manager's agent builds (`dashboard page check`
  checks one), with task items that tick in the file and ask the agent, Vega-Lite charts, live
  milestone, usage, worker, pull request and job blocks, reminders and buttons.
  [Manager](docs/manager/README.md), [Friction](docs/friction/README.md)
- **Usage.** Tokens per project and per pane, from Claude Code's own logs: this five-hour window,
  this week and all time. Alt+Q on a Claude screen, or a click on the status bar's plan meters,
  opens every plan window by model with the budget and each project's tokens.
  [Usage](docs/usage/README.md)
- **Guides.** `dashboard guide` lists short texts on how to use a part of the app, and `dashboard
  guide board` prints one. They are written for any coding agent.
  [Agents](docs/agents/README.md#instructions-and-guides)
- **Settings and updates.** Ctrl+, edits every key, the theme, the font and the shell and turns the
  browser off or on, in sections with a search over every row; the window's opacity is set in the
  file. A newer release is named on the status bar and installed with Ctrl+Shift+G; alphas and betas
  are offered only once the Update channel row in Settings is on.
  [Settings](docs/settings/README.md), [Updates](docs/updates/README.md)

| Board | Notes |
|---|---|
| ![A project's kanban board](docs/screenshots/board.png) | ![A project's notes page](docs/screenshots/notes.png) |

![The workers popup: two workers running and a third start queued behind the cap of
2](docs/screenshots/workers.png)

![The manager: the week against the budget, what needs you, every open project and the selected
line's preview](docs/screenshots/manager.png)

## Setup

    cp .env.example .env   # optional: SHELL_COMMAND
    corepack enable        # pnpm, at the version packageManager pins
    pnpm install
    pnpm start

On Windows, [docs/app/windows-setup.md](docs/app/windows-setup.md) walks through it step by step,
folder by folder.

While the installed app is running, `pnpm start` on its own only brings that app's window to the
front and exits: one app runs per userData folder. "One app at a time" in `docs/app/README.md` says
how to run a development copy beside it.

## Install

Download the build for your system from [Releases](https://github.com/naeemba/dashboard/releases): a `.dmg` or `.zip` for a mac with Apple silicon, the `Setup.exe` for Windows, a `.deb`, `.rpm` or `.zip` for Linux. The builds are not signed, so each system warns once before the first launch:

- macOS: Control-click Dashboard.app in Applications and choose Open, then Open again. On macOS 15
  and later, open it once, then go to System Settings → Privacy & Security and click Open Anyway.
- Windows: SmartScreen says "Windows protected your PC". Click More info, then Run anyway.

The `.deb` and the `.rpm` bring git and the three programs of the agents' sandbox with them. On
RHEL, Rocky or Alma, turn on EPEL before you install the `.rpm`: `ripgrep` is only there. With the
Linux `.zip`, install them yourself: `git`, `bubblewrap`, `socat` and `ripgrep`. Without
the last three an agent can change any file you can.

After that the app keeps itself up to date: when a newer release is out the status bar says so, and
Ctrl+Shift+G downloads it and restarts into it when you pick Restart. The status bar says how much
is down, and a download cut off by a drop or a quit carries on from there when you pick Update again
(not on Windows). Terminals kept running across the restart are started again on the new version as
it opens: an agent pane resumes its conversation, a shell pane starts its shell, and a running job
ends. Ones it could not stop stay on the older version until the last of them ends or you replace
them from the same dialog. A Linux zip install updates in place wherever you unpacked it.
[Updates](docs/updates/README.md) has the rest.

To build and install from this checkout instead:

    scripts/rebuild.sh

It packages the app and installs it to `/Applications/Dashboard.app` on a mac,
`~/.local/opt/dashboard` on Linux or `%LOCALAPPDATA%\Programs\Dashboard` on Windows (from Git Bash;
[Windows setup](docs/app/windows-setup.md)). A running copy keeps running the build before it: the
agent that ran the script asks you whether to restart now, naming the workers and jobs a restart
ends, and on your yes runs `dashboard app restart`, which saves what the next launch resumes and
opens the new build, its terminals with it. On a no nothing restarts. On Linux nothing adds a
launcher: run `~/.local/opt/dashboard/Dashboard`, or point a desktop entry of your own at it.

To cut a release, on main with CI green: `scripts/release.sh alpha` (or `beta`, or `major` for the
stable release; `/release alpha` in Claude Code). It runs the Release workflow, waits for it, then
installs the new version here the way `scripts/rebuild.sh` does. It stops first when a pull request
since the last release changed a key, a setting, a screen, a command or the install and this README
did not change: update it, or run again with `--readme-ok`. A patch of 2.x is cut from the `2.x`
branch with `scripts/release.sh patch`, and is not installed here.
[Workflow](docs/workflow/README.md#how-to-release) has the rest.

On a mac, building signs the app with a self-signed certificate named `Dashboard Local` in the login
keychain, and fails without it. Create it once in Keychain Access → Certificate Assistant → Create a
Certificate…, Identity Type *Self Signed Root*, Certificate Type *Code Signing*. Recreating it makes
macOS ask for folder access once more.

Every launch of the installed app also installs the `/create-task` and `/adopt-docs`
skills for Claude Code, rewriting a file only when this build's copy differs. With no folder of
Claude's on the machine it writes none of this, until you have Claude:

- `~/.claude/skills/create-task/SKILL.md`: the `/create-task` command
- `~/.claude/skills/create-task/create-task.js`: the program it runs, at a path that does not move.
  Point `PR_LOOP_CARD_SCRIPT` at it; it takes `--title`, `--notes`, `--priority` and, for a board on
  a remote other than `origin`, `--remote <name>`. It works outside a Dashboard pane.
  [Board](docs/board/README.md#create-task) has the rest.
- `~/.claude/skills/create-task/package.json`: `{"type":"commonjs"}`, so a `"type": "module"`
  package.json above it cannot make node read the program as ESM
- `~/.claude/skills/adopt-docs/SKILL.md`: the `/adopt-docs` command, which moves a repository's docs
  into the `docs/<feature>/` pattern and opens one pull request. [Skills](docs/skills/README.md) has
  the rest.

The `/work-card` skill an older build wrote there is removed, and the `/start-task` one a 3.0 alpha
wrote, unless you edited it. A `/start-task` from 2.x is left: delete `~/.claude/skills/start-task`
to be rid of it.

The installed app reads `$XDG_CONFIG_HOME/dashboard/.env` (falling back to
`~/.config/dashboard/.env`) instead of the repo `.env`.

The window opens on the projects the last run was left on — the same order, each on the view it was
showing, with the same pane focused and the panes sized and ordered as you left them (drag the
lines between panes to resize them, a worker's grip to move it); the layout lives in
`~/.dashboard/dashboard.sqlite` with the queue, the session list and the token counts, read in once
from the files a 2.x version left, which stay as they were (`docs/records/README.md`). A project
whose folder has since gone away comes back once as a dead tab and is then forgotten, so it costs
you the tab on one launch rather than every launch. With nothing saved the window opens empty.
Ctrl+S lists the projects you opened before and offers a folder dialog for a new one.

Closing the window asks first, because it kills every shell in every project and there is no getting
a long-running task back. Cancel is the default, so Enter and Escape both mean "I hit that by
accident".

## Shortcuts

Mod is Cmd on macOS, Ctrl on Linux and Windows.

| Action | Keys |
|---|---|
| Shortcuts for the screen you are on | Ctrl+H |
| Terminals mode | Ctrl+T |
| Nvim mode | Ctrl+N |
| Board mode | Ctrl+B |
| Notes mode | Ctrl+Shift+N |
| Browser mode | Ctrl+Shift+B |
| Files mode | Ctrl+Shift+O |
| Between main and the view beside it | Ctrl+Shift+Space |
| Collapse main, or bring it back | Ctrl+Shift+\ |
| Open the project list | Ctrl+S |
| Find a project file by name | Ctrl+P |
| Settings | Ctrl+, |
| Jump to project N | Ctrl+1..9 |
| Zoom the whole window in, out, back to 100% (kept across restarts) | Mod+=, Mod+-, Mod+0 |

Every other key is in Ctrl+H, printed from the one table in `src/shared/keys/actions.ts`, so that
dialog is always current where this file might not be: the screen in front of you first, then the
modes, then the projects. Each section opens with a sentence saying what that screen is. Escape or
Enter closes it. It is the one shortcut no mode passes through, so Ctrl+H no longer reaches a shell
or nvim as a backspace.

Every dialog, this one included, has the same frame: its title on top, what it shows in the middle,
which scrolls, and its keys on the line under it. A question is narrow, a list or a search wider, a
card or a conversation wider still, and an image, a PDF or a doc takes most of the window.

## Settings

The gear at the foot of the drawer's rail, or Ctrl+, opens a settings screen for every key, the
theme, the font, the shell and the place the weather on the manager's foot line reads. Type to
search every row by its name, what it does or its line in the file, or walk the sections down the
left. A changed row shows its default, `r` puts it back, and each section ends with a row that
resets it. Features turns off what you do not use: Board, Workers, Browser, Files, Notes, nvim,
Manager, Jobs, Usage, Remote host, and Markets and weather. Its tab, its keys and its commands go at
once and come back the same way, nothing on disk lost, and `features` in a project's
`~/.dashboard/projects.yaml` entry differs for one project. The screen writes to
`~/.config/dashboard/settings.json` (or `$XDG_CONFIG_HOME/dashboard/settings.json`), which you can
also edit by hand. Every field is optional — leave one out and it falls back to what the app ships
with. The file holds only what you changed; anything you left alone follows the app's default,
including when that default moves. The app tidies the file each time it starts, so a line you write
that already matches the default is taken out again.

A `settings.json` with a mistake in it, a comma too many say, stops the app from starting: a box
names the file, the line and the mistake, and the file is left as it is. To have your editor mark
one as you type, make `"$schema": "./settings.schema.json"` the first line of the file. The app puts
that schema beside it at each start, so it needs no network and is always your version's.

A key binding is written the way you would say it, `Ctrl+Shift+K`, matching the physical key rather
than whatever character the keyboard reports for it, so Option+H is Option+H on any layout. `null`
means no key at all. Delete the file and everything — keys, theme, font, shell — goes back to how it
shipped.

A row you type into shows Save (Enter) and Cancel (Escape). The Font row lists the monospace fonts
installed on this machine, the default first, and draws the terminals in each as you walk it; type a
name to use one that is not listed.

The settings screen's Theme row lists the built-in themes: Default, Near Black, Catppuccin
Mocha and Latte, GitHub Dark and Light, One Light and Solarized Dark. Walking the list paints the
whole app in each, Enter keeps it and Escape puts the one before back; the file keeps its name,
`"theme": "catppuccin-mocha"`. A map of colours instead, `"theme": { "background": "#000000" }`, is
laid over the Default theme and shows as Custom. Text, bars and dialogs are mixed from a theme's
background and foreground, so one whose black is lighter than its background, as Catppuccin Mocha's
is, stays readable on every screen.

The New look row, `"appearance": { "v3": true }` in the file, draws the app in its new look, off
until you turn it on. It is not finished: screens move to it one at a time, and today it brings the
Near Black theme, unless you chose a theme yourself, the board's card window and popups, the Claude
screen with its popups, the search lists, questions, help, notices, updates and worktree list, and a
row that shows the parts it is built from.

`"opacity": 0.7` in the file lets the desktop show through behind the text, from 0.2 up; it takes
effect at the next launch, and on Linux it needs a compositor.

`"main": { "idleCompactionTokens": 150000 }` is the context over which a page's main is compacted
after 50 idle minutes, while its cache is still warm, or before the next notice once it is cold; its
screen says when and why. `0` turns it off.

`"profiles"` and `"rules"` say which agent does what, here or in a project's entry of projects.yaml,
where the project's win: `"profiles": { "quick": { "agent": "claude", "effort": "low" } }` and
`"rules": { "worker": "quick" }`. A profile in projects.yaml can only make a start stricter; to
loosen one project, put its profiles and rules in settings.json:
`"projects": { "~/crm": { "rules": … } }`. `dashboard profile list` names each one and any mistake
in it, and `dashboard profile which worker` says what a start would use, and why, while the app is
open: it asks the agents. A project's main and a New Agent pane start by the rule for `main`,
workers by `worker` and the manager by `manager`, or with none by the Agent row under New chats in
the settings. With `"profiles": { "open": { "agent": "opencode", "model": "openai/gpt-5-nano" } }`
and `"rules": { "main": "open" }` it is OpenCode. Name its model: a start with none is refused, as
OpenCode would take a free one that its makers host. Workers on Claude screens run on
`workers.model` and `workers.effort`. The fields are in
[docs/agents](docs/agents/README.md#profiles-and-rules).

## Second screen

One Dashboard can show another's session. On the machine that holds the work, open the settings
screen and set a port under Advanced, in the Host group's `Port` row; the port is
read at the next launch. Copy the token from the `Token` row under it. On the other machine, open
the project list (Ctrl+S) and choose Connect to a host, then type `address:port` and paste the
token. From then on that window is a second screen of the first: the same shells, boards and notes,
with its own selected pane and mode. Each shell is sized to the smaller of the two windows. Choose
Disconnect in the same list to come back to the machine's own projects. Launch with `--remote` to
connect to the last host straight away; launched that way while the app is already running, the
running app connects instead of a second one opening.

The wire is plain text, guarded by the token. It is meant for a home network; a token in the wrong
hands is a shell as you. The host must not sleep on lid close; that is the operating system's
setting.

## Modes

Each project remembers its own mode, so Ctrl+2 lands on project 2 in whatever view you left it in:
terminals, nvim, board, notes, browser or files. The six are icons at the right end of the title
row, each with its name and key on hover. Main stays on the left of all six, with its place in the
conversation and what you were typing; drag the line beside it, or press Alt+= and Alt+- in it, and
the width is the project's in every view. Ctrl+Shift+Space moves the keyboard between main and the
view, and a view's key pressed in main goes into that view. Ctrl+Shift+\, or main's button at the
top of the icon strip on the left, collapses main so the view has the full width. Main goes on
working, its dot on the button says how it stands, and going to it brings it back. The project keys
work from all six.

Inside a view, the key naming it is passed through to whatever is running there, so Ctrl+N
still completes a word inside nvim and Ctrl+T still transposes characters in a shell. You leave a
mode by naming a different one. Nvim starts the first time you press Ctrl+N for that project, not at
launch.

The board is a folder in the project, `.dashboard/board/`, one file per card, with a `README.md` and
a `CLAUDE.md` describing the format; the notes sit beside it in `.dashboard/notes.md`. Committing
them is your call — nothing touches `.gitignore`. Every change is written straight to disk; there is
no save key. A card is a Markdown page with YAML front matter that reads on GitHub, named by its
short id and title, with finished ones under `archive/<YYYY-MM>/`; a card kept as JSON by an older
build is read, and converted on the next write. A card file that no longer parses is
set aside under its own name plus `.broken` and the status bar says so.

A `.dashboard/worker-brief.md` you write is added to the instructions of every worker started in the
project, for the rules each brief would otherwise repeat (the shell, the package manager, what
never to run). It is read at each start, so an edit reaches the next worker.

A `.dashboard/preview.md` you write says how the project's app runs in a worktree: the files to
copy in, the start command on the pane's `$PORT`, how to get a signed-in tab. A shipped card's
worker is handed it in its prompt, and checks a change to what the app shows
in a browser by it before opening the pull request.

Every pane the app opens carries `DASHBOARD_BOARD`, the path to a command that edits the board of
the project you are in through the same code the app does. `node "$DASHBOARD_COMMAND" board
<command>` is the same program.

    node "$DASHBOARD_BOARD" list
    node "$DASHBOARD_BOARD" show 0f6a2c5e
    node "$DASHBOARD_BOARD" show 0f6a2c5e 3d81b7a0 --brief
    node "$DASHBOARD_BOARD" add "Fix the resize race" --priority high --notes "what goes wrong"
    node "$DASHBOARD_BOARD" ship 0f6a2c5e
    node "$DASHBOARD_BOARD" comment 0f6a2c5e "what was found"
    node "$DASHBOARD_BOARD" set 0f6a2c5e --title "Fix the resize race on reattach"
    node "$DASHBOARD_BOARD" set 0f6a2c5e --milestone v3/beta
    node "$DASHBOARD_BOARD" list --column Todo --milestone v3
    node "$DASHBOARD_BOARD" column set "code-review" --instruction "/review-pull-request" --pass QA

Run it with no arguments for the whole usage, or `<command> --help` for one command's. It is the
only way an agent changes the board: a hook refuses a hand edit of the files. The app
moves a card for its pull request only where a column says so. A worktree with no `.dashboard/` of
its own works on its checkout's board. A card may name a milestone, `v3/beta` under `v3`, and the
board's top row shows one milestone's cards at a time with how it goes: M walks them, Shift+M picks.
An edit of a file in another worktree is refused too, naming the agent at work there, if one is, to
hand the change to with `pane send`. [Board](docs/board/README.md) has the rest.

The same command carries the rest of what an agent asks the app: `pane`, `message send <session>
"<text>"`, which writes to any other session, of this project or another, `pr` (`create`, `wait`,
`land`), `job`, `browser`, `feedback` and `docs next-id <feature> <decision|rule>`, the next docs
id free on the base branch and in every open pull request. Each but `pr` is an MCP tool of the
`dashboard` server too. [Command](docs/command/README.md) has every verb.

## Known limitations

In the project list, type to filter, Up and Down move, Enter opens, Escape closes. Its last row,
"Open a new project…", is a row like any other, so the folder dialog is reachable without the
mouse — it is the only way in, there is no separate shortcut for it.

Ctrl+O returns to the project you were on before this one, so two projects toggle back and forth.
Ctrl+Shift+1..9 reorders the projects: the one on screen takes that position and the rest shift
along. Dragging a tab with the mouse does the same: a line shows where it lands, and the manager
stays first. The project's shells keep running throughout; only the order you cycle and jump
through changes.

Ctrl+S and Ctrl+O are plain Ctrl on every platform, macOS included, so the shell never receives
them: no XOFF, no emacs reverse search, no readline operate-and-get-next inside a pane.

Cmd+Backspace sends Ctrl+U to the shell, which clears the whole line, not just the part before the
cursor — zsh binds ^U to kill-whole-line. It is macOS only: on Linux and Windows Ctrl+U already
reaches the shell on its own.

On Linux and Windows, the Ctrl modifier used for shortcuts also intercepts Ctrl+[ (Escape in
terminals and vim) and Ctrl+Left/Right (word movement), making them unavailable inside the shell.
A Claude screen's box being typed in keeps Ctrl+Left/Right, which jump a word there (Cmd+Left/Right
on a mac go to the line's start and end), so from it use Option+HJKL to move between panes;
Mod+Left/Right still switch terminals from a shell. Ctrl+1..9 belongs to the projects everywhere, so
on those platforms Mod+1..5 cannot reach the terminals — use Mod+Left/Right or Option+HJKL instead.
macOS keeps both, since its shortcuts use Cmd.

## Tests

    pnpm test
