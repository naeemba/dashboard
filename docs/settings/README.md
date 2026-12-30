# Settings

One file, one screen: `settings.json` beside the `.env` main reads, holding the
key bindings, theme, font, shell and the rest, and edited from the settings
screen: sections down the left, a search over every row, and a key row that is
armed so the next keystroke becomes its key.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

Features has a row for every optional feature (`features.<name>`, default on): Board, Workers,
Browser, Files, Notes, nvim, Manager, Jobs, Usage, Remote host, and Markets and weather. Each says
what goes and what stays, and turns it off or on in every project at once. A project's own
`features` in projects.yaml wins over it, but for what is the whole app's
([features](../features/README.md#turning-one-off)).

### The settings screen

A list of sections stands on the left: Appearance (Theme first), Features, Keys, Terminals and
shell, Workers and jobs, Review, Explorer, Budget, Updates and Advanced (notices, weather, host,
reset everything). The open one is on the right, its rows in groups with a divider between them. The
structure and the keys are the same with `appearance.v3` on or off; `settings-look.ts` says what a
look draws, `settings-classic.ts` and `settings-v3.ts` are the two.

In the v3 look each group is a box of rows, and a row ends in what Enter does on it (`controlOf`): a
switch, a list's select control, the value in a box to type over, keycaps, the host token beside a
Copy button, or an Open or Reset button. A value too long for one line wraps, never cut short. The
control is the row's drawing: a click on it is a click on the row. The stronger fill is where the
keyboard is, the fainter keeps the place in the other list. Turning New look over redraws the open
screen at once.

The search box over both has the keyboard when the screen opens. Every word typed must be in a row's
name, its sentence, the line it writes in settings.json (`jobs.slots`) or the titles over it. Rows
that match, from every section, are shown under their section's name, and the side list keeps only
those sections. A reset row is found by its name alone. Escape puts the search away and opens the
section of the row you were on, still on it; deleting what you typed goes back to the section that
was open.

| Where | Key | Does |
|---|---|---|
| The box | Down, Enter | On to the sections, or to the rows a search found |
| The sections | Up, Down | Opens the one above or below; in a search, goes to its first match |
| The sections | Right, Enter | On to its rows |
| The rows | Up, Down, Page keys | Walk them |
| The rows | Enter | Changes the row: a list, a box to type in, on or off, or a key to press |
| A row's box | Enter, or its Save | Keeps what was typed |
| A row's box | Escape, or its Cancel | Puts the old value back |
| The rows | `r` | Puts the row's default back |
| The rows | `x` | Unbinds a key |
| The rows | Left | Back to the sections |
| Either list | `/`, or Up from the top | Back to the box |
| Anywhere | Escape | Puts a search away, then closes the screen |

A row you type into opens a box with Save and Cancel under it, each beside its key
(settings-decision-4). Clicking away from the box keeps what was typed too. A row with a known set
of values lists them instead: Theme, Font, Agent and the budget's Limit.

A click on a row does what Enter does there, and one on a section opens it. A row that is not as
shipped shows its default under its value, or beside its name in the v3 look; the keys line names
the selected row's line in the file and its default either way. Each section ends with a row that
resets it whole, and it and Reset everything ask first. A key that another action holds is asked
about before it moves, `r` on a key row included. The host token has no default and no reset touches
it. Colours have one only in a map of your own; a built-in theme's are the theme's, and Theme's own
reset brings back the look's.

### Keys, the file and the host

There is a second way to find a key, for when you know you are reaching for one
and not which. Hold Ctrl, Cmd or Alt without pressing anything else and a panel
near the bottom names every key that modifier can still start on the screen you
are on, each row saying what is left to press. Add a second modifier and the
list narrows to what that one reaches; let it go and the list widens again.
Press the key and it does the thing, as though the panel had never been there.
Shift on its own does not open it — Shift is how you write a capital.

Every key the settings screen lists can be changed, and so can the theme, the
font, the shell and the place the manager's weather is for. They are kept in
~/.config/dashboard/settings.json (`$XDG_CONFIG_HOME/dashboard/settings.json` when that is set),
in the same folder as the installed app's `.env`, so moving one moves both. You can also edit the
file by hand, or keep it as a
symlink into a dotfiles repo: every write replaces the link's target whole, so a
crash mid-save leaves the old file, not half of one. A link whose end is in a
folder not there yet (dotfiles not cloned) is not written, rather than the folder
made in the clone's way: the settings screen says so and that the change holds
until the file changes or the app restarts, a launch's own save warns in the log, and
`dashboard budget` prints it. The board guard follows the same rule (`src/main/app/link-chain.ts`).
It holds only what you changed; anything you left alone follows the app's default, including when
that default moves. The app tidies the file each time it starts, so a line you write that already
matches the default is taken out again. Delete it and everything is back to how it shipped. A change
to the file while the app runs — by hand, or `dashboard budget --cap` — is taken at once
(settings.adopt): a file that does not read, as one half-saved in an editor, is ignored until it
does, and no save writes over it meanwhile (settings-decision-5); a deleted one is put back by the
app's next save, and a file with no host token keeps the one the app holds. A save the app makes on
its own, as the host a `--remote` join remembers, reaches the window the same way, so its next save
(a zoom key) does not put the old host back. An open settings screen starts its next change from the
new copy, the selection still on its row.

### A file that does not read

A settings.json that is there and is not JSON, or holds no object, stops the launch
(settings-decision-5). A box names the file, the line and the mistake, such as `line 12: a comma
with nothing after it`, and the app ends with the file as it was. Agents left running by the last
run go on, and their panes are found again by the next launch that starts. With the app open, the
settings screen shows the same line instead of saving, and so does each command that writes the
file. A file that reads and holds a wrong value, a word for a number say, starts as before on the
default for that line, and the line stays.

### A schema, so an editor marks a mistake

Each launch puts `settings.schema.json`, the JSON schema of the build that starts, beside
settings.json (settings-decision-6). It needs no network. Name it in the first line of the file:

    {
      "$schema": "./settings.schema.json",
      "font": { "size": 14 }
    }

An editor that knows JSON schemas (VS Code as it comes, nvim with the `jsonls` language server)
then marks a comma too many, a name that is no setting, a value out of range and an agent the app
does not know, and offers the names and what each does. The app keeps the line through every save
and the launch tidy, and never adds it. Where settings.json is a link and you open the file it
leads to, `./` is that file's folder: write the schema's whole address there,
`"$schema": "file:///home/you/.config/dashboard/settings.schema.json"`. A launch that stops has put
the schema there too, so another program can be given both files and asked for the correction.

### Appearance and the rest

The New look row under Appearance (`appearance.v3`, default off) draws the app in the v3 look, whose
screens move onto it one at a time (conventions-decision-1). Turning it on moves the
theme from Default to Near Black, and off moves it back; any other theme stays.
While it is on, a row under it opens the look's base parts, live.

The First steps row, last under Look, closes the settings and opens the
[welcome screen](../welcome/README.md). A person with no settings, projects or records starts on
Near Black or GitHub Light, as the computer is dark or light.

The Theme row, first under Appearance, names the theme the colours are: a built-in
one (`src/shared/app/themes.ts`, each palette from a theme file Ghostty ships,
named on its row where the names differ, but for Near Black, the app's own) or
Custom. Enter opens the list of
built-ins, the one on now marked and highlighted; a map of your own is a Custom
row at the top while it is on, so Enter straight away keeps it. The arrows walk
the list, typing narrows it, and each row the highlight lands on paints the
whole app (chrome and every pane's palette) without saving, with neither
dialog's sheet dimming or blurring it. A change to the file meanwhile leaves
the highlighted theme painted. Enter keeps it; Escape paints the one before
back. The file keeps a built-in by its id, `"theme": "github-light"`, and the
look's own theme as an empty map: Default, or Near Black with v3 on, where Default is
kept as `"default"`. A map of colours is laid over Default on either look, and one the launch
tidy empties is written the same way, so it stays Default.
Settings carry the colours either way, and the name is worked back out of them
(`src/shared/settings/theme-choice.ts`): colours that match a built-in's exactly
are that theme, anything else is Custom, so editing one colour row makes the
theme Custom. An id that is no theme, as `"dark"`, reads as the look's own theme.
Solarized Light is left out: its foreground falls short on its own background.
The system's light or dark setting is not followed.

The Font row (`font.name`) lists the default first, then the font on now, then the monospace fonts
installed on this machine, read each time it opens. The arrows walk it, and each font the highlight
lands on is drawn in every terminal and in a sample beside the list, without saving. Enter keeps it,
Escape puts the one before back. A name typed that is in no row gets one of its own, last. The
terminals are measured again only once the list closes, so the shells and agents are not resized at
each step; until then a wider or narrower font can leave a gap or be cut off at the edge.

A theme's `background` and `foreground` are what every screen outside a
terminal is drawn from: its text, muted text, and the bars, cards and dialogs
under them are mixed out of those two (`src/renderer/app/theme-tokens.ts`), never
out of the named palette. A terminal theme's `black` may be lighter than its
background, as Catppuccin Mocha's is, and its `brightWhite` dimmer than its
`white`; drawn from those, the bars and dialogs came out lighter than the page
with dim titles on them. The bars sit a step darker than the page, a small
one on a light theme; body and muted text step toward the foreground until they
read on every surface, so a low-contrast theme such as Solarized Dark gets
brighter text. `theme-tokens.test.ts` holds every text colour to 4.5:1 (muted
text to 3:1) on every surface, under every built-in theme. The accent colours (`blue`, `yellow`,
`red`, ...) are still used by name.

The Review loop row (`review.autoLoop`, default on) says whether a shipped card whose
pull request opens starts its review loop by itself. Enter turns it over. Off,
the card waits in Review until you move it into Review or run
`dashboard board review <id>` (docs/actions). On, a card that an agent in the
sandbox worked on still waits for you (workers-decision-26).

The Review section's second row, Merge (`review.autoMerge`, default off), says
whether that review loop merges the pull request once it and CI are green. Off,
the review stops there and reports to the project's main, and you merge. A
project's `autoMerge` in `~/.dashboard/projects.yaml` wins over this row
(ship-decision-1, [projects](../projects/README.md)).

The Check for updates row (`updates.check`, default on) says whether the app reads
GitHub's newest release on launch and every six hours. Enter turns it over; off,
the updates key still checks when pressed (docs/updates). The Update channel row
under it (`updates.preReleases`, default off) says whether a check offers alphas
and betas as well as stable releases.

The Explorer rows (`explorer.showIgnored` and `explorer.showHidden`, both
default on) say whether the drawer's Explorer lists what git ignores and dot
files. Enter turns either over, as do Explorer's own keys (docs/drawer).

The Open files in row under them (`editor.code`, default off) says which editor files open in, nvim
or VS Code. Enter lists the two. With nvim turned off for every project it reads VS Code, and Enter
says why it stays so (nvim-decision-3).

The Errors row (`errors.notify`, default on) says whether an error on the status
bar raises a desktop notification while the window is not in front. Enter turns
it over (docs/errors).

The Sound row, under Advanced's Notices (`notices.sound`, default on), says whether a pane, worker
or main newly needing you plays a short sound with the notice in the title row.
Enter turns it over (docs/panes).

`browser.idleMinutes` (default 30, written in the file by hand only, `null` for
never) is how long a main's browser tab goes unused before that main is asked
whether it may close it (docs/browser).

`browser.proxy` (default none, written by hand or with `dashboard browser proxy
set` and `clear`, never by the app) is the proxy
server and the hosts the project browser sends through it, everything else
direct (docs/browser). It is used as soon as the file is saved. A save from the
app writes back the file's own block as typed, so one that does not read (a typo
in the server) is kept for you to fix, not dropped. Reset everything to
defaults leaves it as it is.

The Budget rows say what `dashboard budget` holds the 7-day usage to. The limit
row (`budget.limit`, default the weekly cap) lists the weekly cap, the daily pace
and no limit on Enter. The weekly cap (`budget.weeklyCap`, default not set) is
the share, in percent, it calls over: above 0 and at most 100, or empty for not
set, which under the weekly cap makes `budget` exit 2. The
daily pace (`budget.dailyShare`, default a seventh of the week) is the share
added for each day begun since the weekly reset, in the same range. A figure
typed into either row also makes its row the limit; emptying a row does not.
`dashboard budget --cap` and `--pace` set the same lines
([command](../command/README.md), command-decision-6, command-decision-10).

`workers.cap` (default 4) is how many of main's workers run at once in one
project, and `workers.totalCap` (default 8) how many across every project; a
start past either waits in the pane pool's queue (docs/workers,
workers-decision-11). Each is a whole number, or `"none"` for no cap; on the
screen they are the two Workers rows, a number from 1 or empty for no cap. A
change is taken at once, and a lower cap stops nothing running.
`workers.stallMinutes` (default 20) is how long one of them at work goes with
no hook before it is shown stalled and main is told (docs/workers,
workers-decision-13); any number above 0, written in settings.json by hand.
`workers.languageServers` (default off) is whether a worker starts Claude
Code's language-server plugins, its tsserver among them; main always does
(docs/workers, workers-decision-17). The Language servers row, in the Workers
group under Workers and jobs.
`workers.extras` (default off) is whether a worker starts the claude.ai
connectors, the skills synced from claude.ai and the Playwright and
product-tracking plugins; main always does (docs/workers, workers-decision-20).
The Connectors and extras row below it.
The Agent row, under New chats there, is the agent and the model a New Agent pane starts with
([docs/agents](../agents/README.md#on-another-agent)). Enter opens the menu of the message
box. It is the everyday profile the welcome screen writes, saved through settings.profile
(welcome-decision-4), so it is no setting of this table and is not reset here. A rule for
`main` written by hand wins over it, and the row says so once it is saved.
`workers.model` and `workers.effort` (default none, Claude Code's own) are what a
worker main starts runs on when its `pane start`, `pane run` or `board ship`
names no `--model` or `--effort` (docs/workers); a model's name or alias, and
one of low, medium, high, xhigh or max, set by `dashboard workers --model <name>
--effort <level>` (`none` clears one; the next start takes it, no restart) or by
hand. One that does not read is none, and so is `none` written by hand.
`workers.everyModel` (default none) is the model every session a main starts,
its resumes and each of their subagents run on, past a typed `--model`
(docs/workers, workers-decision-22); `dashboard workers --every-model <name>`
sets it and `--every-model none` clears it, and the next start takes it with no
restart.
`main.idleCompactionTokens` (default 150000) is the context over which a page's
main is compacted by the app after 50 idle minutes, or before the next notice
once its cache is cold (docs/chat, chat-decision-18); 0 never compacts, written
in settings.json by hand.

`jobs.slots` (default 2) is how many of the job queue's heavy runs run at once
on the machine, a heavy run outside the queue counted as one; `jobs.loadPerCore`
(default 1) and `jobs.memoryGigabytes` (default 6) hold a further one until the
1-minute load is under that per core and that much memory is available
(docs/jobs, jobs-decision-2). `jobs.ceilingMinutes` (default 60) stops a job still
running after that long (jobs-decision-6). On the screen they are the four Jobs rows, empty for the
default; a change holds or frees the next start at once.

`agents.memoryMaxGigabytes` (default 4) and `agents.tasksMax` (default 1024)
box each agent and main on Linux: the memory at which the kernel kills its
largest process, with no swap and no slowing before it, and the processes and
threads it may run (docs/processes, processes-decision-1 and 11). A project's
`agents` entry in projects.yaml wins field by field. On the screen they are the
two Agents rows, empty for the default; a change applies to the next agent
started, never to one running. An `agents.memoryHighGigabytes` left from before
is ignored. Off Linux a note under the Agents heading says
there is no cap and the job queue is the only limit (processes-decision-9).

`profiles` and `rules` (default none, by hand only) say which agent does what,
and `projects` the same for one project, under its folder
([agents](../agents/README.md#profiles-and-rules)). A save from the screen puts
the file's own back as typed, a profile with a typo in it too, as with the proxy;
`dashboard profile list` names the typo, and Reset everything leaves all three. No screen shows them
yet.

The window's opacity (`opacity`, default 1) is written in the file by hand only:
0.7 lets the desktop show through behind the text, from 0.2 up; anything else
reads as 1, and stays in the file as you wrote it. Text stays solid and only the
background thins. Electron makes a window transparent only as it opens it, so
turning it on waits for the next launch; turning it back to 1 takes at once. On
Linux it needs a compositor. Electron lists more limits of a transparent window:
on Windows double-clicking the title bar does not maximize it, on macOS it has
no shadow, and on some platforms a resizable one can stop being transparent. The
title and status bars, dialogs, the ink page and a zoomed pane stay opaque, and
so does the project's browser, a native view the page cannot paint through.

The window's zoom (`zoom`, default 1) is what the zoom keys step, from 0.8 to 2
(docs/keys, keys-decision-5); a hand-written level in that range holds, anything
else reads as 1.

The Host rows make this Dashboard reachable from another: a port, read at the
next launch, and the token the other machine pastes once. The port opens on
127.0.0.1 only, so the other machine reaches it through an SSH tunnel (ssh -L
7777:127.0.0.1:7777 host) and connects to 127.0.0.1:7777. To open it to the
network instead, write "bind" under "host" in settings.json — 0.0.0.0 for every
interface, or one address such as a Tailscale one; the wire is not encrypted,
and the token is the only thing between that network and your shells. Reset
everything to defaults keeps that token and the host this window last connected
to. The laptop must not sleep on lid close; that is the operating system's
setting.

The worktree list — its key is on this page — holds every card that has been
shipped, its branch, how old the worktree is, whether it has uncommitted
changes, and which pane its agent is in — no pane if every pane was already
taken when it shipped, or if the app has restarted since, because no shell
outlives it. Enter on a row goes to that pane; a row with no pane, and one whose
project has been closed since it shipped, say so rather than doing nothing. A
row leaves the list on its own only when its worktree has gone — removed in a
pane, or deleted by hand; nothing is ever removed for you. d removes one, asking
twice — the second question names the files if the worktree is dirty, and says
why git refused if it refused for some other reason. The folder and everything
in it goes, gitignored files included, and the pane its agent was in goes back
to being a plain shell in the project. The branch is left behind on purpose —
the pull request it came from may still be open.

## Files

Folders: `src/main/settings/`, `src/shared/settings/`, `src/renderer/settings/`.

- `settings.ts`, `settings-store.ts` (`configFolder`, the one folder settings.json and the packaged
  `.env` are in)
- a file that does not read: `settings-at-launch.ts`, the launch's check, and `json-mistake.ts`, the
  line and the mistake; in `settings-store.ts`, `settingsIn` decides whether a text reads, and
  `storedSettings` refuses one that does not to every writer
- `settings-schema.ts`, the JSON schema. A new setting is a line there, and its test fails without
- the screen: `settings-sections.ts`, what each section lists and what is shipped;
  `settings-place.ts`, the search, the walking and what each key does; `settings-view.ts` and
  `settings.css`, the frame, the lists of sections and what a row does. A new setting is a row in
  `settings-sections.ts`
- how a row is drawn: `settings-look.ts`, what a look answers and the description of a row it is
  given (`drawingOf`; a board column's form gives its own); `settings-classic.ts`, the look with
  `appearance.v3` off, and `settings-v3.ts` with `settings-v3.css`, the one with it on. A change to
  a row's drawing is made in both
- `font-choice.ts`: the Font row's list, and which installed fonts are monospace
- `rebind-notice.ts`: what the screen says after a rebind when the Claude screen or its box answers
  that key first;
- `settings-rows.ts`: a row's kinds, its line in the file, its reset and the control it
  ends in (`controlOf`);
  what a row's typed box makes of the settings, or the sentence refusing it, is
  `editedSettings` in `settings-rows.ts`
- the app's writes go through settings.write and `budget --cap`'s and `--pace`'s
  through settings.cap and settings.pace, the welcome screen's through settings.profile,
  `src/main/actions/settings/` (docs/actions); a change on disk comes in through settings.adopt

## Scenarios

- Given a row is armed, when you press a key with modifiers, then that keystroke
  becomes the binding.
- Given the settings screen opens, when you type `ceiling`, then only the Longest job row is left,
  under Workers and jobs, and Down, Enter opens its box.
- Given the Agent row under New chats, when you pick an agent's model, then the next New Agent pane
  starts on it, and one that is open keeps its own.
- Given a search, when you press Escape, then the screen stays, on that row in its own section.
- Given a section open, when you type a search and delete it again, then that section is open.
- Given a row's box with something typed, when you press Enter, then it is kept; when you press
  Escape, then the row shows its old value and nothing is saved.
- Given the Font row's list, when you walk it and press Escape, then the terminals are back in the
  font they had.
- Given a section's reset row, when you press Enter, then nothing changes until you press Enter on
  the question too.
- Given a key row that is not as shipped, when you press `r` and another action holds the default,
  then you are asked before it takes the key.
- Given a setting left at its shipped default, when the file is saved, then the line is left out.
- Given an old file holding a shipped default, when the app launches, then the
  launch tidy removes the line.
- Given a comma too many in settings.json, when the app launches, then a box names the file and the
  line, the app ends, and the file is the same bytes.
- Given the app running and a mistake typed into settings.json, when you change a setting, then the
  screen names the line and the file is the same bytes.
- Given a `$schema` line in the file, when the app saves or tidies it, then the line is still there.
- Given an opacity under 0.2 or over 1, when the file is read, then the window
  is opaque.
- Given a font size the screen accepts, when the file is read back, then the
  same range check keeps it (errors-decision-1).
- Given the app running, when `dashboard budget --cap 60` writes the file, then
  main and the window take it, and the next save keeps it.
