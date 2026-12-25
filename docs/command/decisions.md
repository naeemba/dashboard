# Command: decisions

Settled questions. Read the entry before re-litigating it.

## command-decision-1: Three built files, not one

`board-cli-entry.js` and `session-cli-entry.js` keep being built beside `dashboard-cli-entry.js`.
Every running shell holds `DASHBOARD_BOARD` and `DASHBOARD_SESSION` as paths to those two files, and
skills and worker hooks call them with no noun in front. Pointing either variable at the new entry
would turn `node "$DASHBOARD_BOARD" list` into "no such noun: list". The three entries share one
program per noun (`board-program.ts`, `session-program.ts`), so they cannot disagree.

## command-decision-2: The app is started only by commands that need it

`pane ...` and `project open`, `close` and `focus` start the app when none
answers; `board` and `project list`, `find` and `init` never do. Otherwise a
Claude session in another repo running `dashboard board list` pops a window up.
`pane notify` and `pane failed` never start it either: they are a session's
hooks (`HOOK_VERBS` in session-cli.ts), and an app one started would be one
nobody asked for. Starting it is the user's ask in the
moment, so workflow-rule-1 holds; quitting, restarting or replacing stays out
of the command. One name, `dashboard`, for the launcher and the command: no
words opens the app as the old launcher did.

## command-decision-3: The launcher runs the command under node

The card asked for the app's own binary with `ELECTRON_RUN_AS_NODE=1`, so no
system node is needed. The `RunAsNode` fuse is off in `forge.config.ts`, so the
binary ignores it and starts a second app instead, and turning the fuse on lets
anything on the machine run code as the signed app (panes-decision-1 turned it
down for the pane host). The app already needs node for its
pane host, so the launcher runs `node` on the entry and passes the app's
executable as `DASHBOARD_APP`, which the command starts when no app answers.

## command-decision-4: The socket's path is in a file, not fixed

The socket stays in a fresh 0700 folder per launch (session-socket.ts), and the
app writes its path to `session-socket` in its userData folder, 0600, removed at
quit. A fixed path would let a second build take over the first's socket; the
file only names one, and reaching it still takes the 0700 folder.

Since 2026-12-25 that folder is made in `sockets` in userData, and no longer in the
temporary folder: an agent in the sandbox may see `/tmp`, and one that outlived the
app would find the next launch's socket there. Where the path is too long for a socket
it is still the temporary folder.

## command-decision-5: `pr land` is a command, and not allowed unasked

Managers kept the land steps in a `/tmp` script (land.sh ran 130 times in one
retro, and was lost when `/tmp` filled). The steps were the review worker's
(`reviewPrompt`, ship/review.ts): note the head, wait on the checks, merge that
commit with `--match-head-commit`. As a verb they cannot be copied out wrong,
and since 2026-11-17 the review worker runs the verb too (ship-decision-1).

It is not added to the `permissions.allow` rules every session starts with
(workers-decision-9), unlike `pane` and `board`: a merge is outward-facing, and
#290 was merged by a prompt with nobody's go-ahead. A session asked to land runs
it under its own permissions.

A `budget` verb (the seven-day usage against a cap) was asked for with it and
left out: the only source is the Agent SDK's
`usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET`, which needs a live
SDK session and is named not to be relied on. The Claude screen's status line
shows it; a gate built on it says nothing the day it changes. Built since on
another source: command-decision-6.

## command-decision-6: `budget` reads the statusline's file, and stale is unknown

The user's statusline writes `~/.claude/usage-7d.json` each time it draws
(dotfiles 37d4807), the figure Claude Code hands it. That is the source
command-decision-5 lacked: a file, read with no SDK session. It is written only
while some session is on screen, so a reading over 30 minutes old exits 2, as a
missing or broken one does: a new-crm manager ran a hand-made budget script 59
times overnight, and a stale "under" is the loop running past the cap. A
reading dated more than 5 minutes ahead exits 2 too: a clock three hours fast
when it wrote would otherwise make it fresh for three and a half hours.

The cap is `budget.weeklyCap` in settings.json, set once with `budget --cap` or
on the settings screen, so a loop never has to be told it again. `--cap` writes
the file with the app possibly running, so main watches the file and takes any
change it did not write itself (settings.adopt); without that, the next save from
the settings screen put the old cap back. Exit 2, not 1, for a refused word too,
since 1 means over. Reading it is allowed in the settings every session starts
with (workers-decision-9); `--cap` is not.

The statusline alone was not enough: the user works almost entirely in the
app's Claude screens, which run through the SDK and never draw a statusline, so
the file went a week unwritten and every reading was unknown. The app writes the
same file from the 7-day figure the status line's measure already reads
(`usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET`, no model request),
at most once a minute (`src/main/usage/weekly-usage-file.ts`). The SDK's
`rate_limit_event` was not used: it names only the limit currently binding.
If the experimental call changes, the file goes stale and budget exits 2; it
never says under.


## command-decision-7: Bare `dashboard` prints the usage, and `pr land` needs checks where CI exists

Bare `dashboard` opened the app as the old launcher did (command-decision-2). An
agent learning the command runs it with no words, and each time the app came to
the front over the user's work. It prints the usage now; the app is opened from
its desktop entry, by any command that needs it, or with one of its flags.
`--version` is answered from the stamp built into the command file, the same one
the app checks the command against (app-handshake.ts): agents unpacked app.asar
22 times in one retro to read it, and asking the running app would say what is
running rather than what is installed.

`pr land` merged any pull request whose checks had not registered a minute on,
taking it for a repository with no CI. CI that never started on a commit (a
workflow whose trigger missed, a GitHub outage) merged unchecked. Only a
repository whose last twenty merged pull requests reported no check is merged so
now; one whose pull requests report checks is refused, and a workflow filtered
by `paths` that skips the change is landed by hand. Twenty, not five: a run of
docs-only or `[skip ci]` merges as long as the sample reads as no CI, and five
such in a row is common where twenty is not; the larger sample is still one
call. It asks the merged pull requests, not workflow files or Actions runs: the
file count took Dependabot, Pages and CodeQL default setup for CI and refused
every land in a repository with no CI on pull requests, and counting
`pull_request` runs missed CI on a `push` trigger or from an outside service,
merging unchecked there again. The fast-forward after a merge is `--ff-only` in
a checkout with nothing uncommitted, so it never merges or overwrites anything
of the user's: 19 git pulls and 7 `gh pr view`s followed lands in the retro.

## command-decision-8: The tools are the command, run once a call over stdio

Agents learned the command from prompt lines and `--help`, and in the three days
after v2.53.0 none ran `dashboard browser` once while other projects' workers
kept using Claude in Chrome: a tool in the session's list is found where a
command in a prompt is not. So `dashboard mcp` serves the command's verbs as MCP
tools, one per `<noun> <verb>`, with typed parameters (`mcp-tools.ts`).

Stdio through the command, not HTTP on the app's socket: Claude Code starts the
server per session in that session's environment, so a tool knows its pane the
way the command in its Bash does (command-decision-9), and board, project and
budget work with no app running, as the command does. The socket would
need a second protocol in main and a way to tell which pane is calling.

Each call runs the command file again as a child with the tool's words, rather
than the program in the server's process: every program writes to stdout, which
is the protocol's there, and sets the exit code. A refusal is the command's own
line as a tool error; the server decides nothing about any verb. A child is a
node start a call.

The usage texts stay hand-written. `mcp-tools.test.ts` reads every noun's usage
and fails on a verb with no tool and no line in `COMMAND_ONLY`, and on a tool
naming a verb or flag the usage lacks: one table, held against the usages,
instead of generating usage prose from it. `COMMAND_ONLY` is the two hooks
(`board guard`, `pane notify`), `project init` and `remove`, and `pr land`, which
waits on CI as long as it takes and is run in Bash in the background; the
server's instructions say so.

`browser screenshot` answers with the PNG itself as well as its path. The tools
allowed unasked are the verbs the command's Bash rules allow, plus `project list`
and `find`, which only read.

## command-decision-9: Every Claude screen gets the server, from its own environment

The app adds the server to every session it starts through the Agent SDK (main's
screen, a worker's, a card's agent) as `mcpServers.dashboard`, beside the user's
own servers. Claude Code hands a stdio server its own environment (checked with
a probe server that dumped it), and a screen's environment is
`leasedPaneEnvironment`'s, so the server needs nothing passed: `DASHBOARD_PANE`,
the project and the socket are already there.

A worker run with `--terminal` (Windows' default) does not get it: its flags go
through PowerShell's quoting, which already needs the settings JSON bent to
survive (`workerSettings`), and it keeps the command. A session outside the app
can add it with `claude mcp add dashboard -- dashboard mcp`; board, project and
budget work there, and pane and browser refuse as the command does with no
pane. The app does not register it in the user's own config.

Claude Code defers MCP tools behind its tool search (this machine's sessions
list them as deferred), so 42 tools cost their names in the list, not their
schemas. Descriptions are kept to a line.

## command-decision-10: The limit is a cap, a daily pace or none, and the pace reads the reset from the reading

One weekly cap was the wrong shape for the way the user spends the week: about a
seventh of it a day from the Friday 15:30 reset, so the figure they want moves
every day ("the cap is daily, it is 71 percent today"), and a new-crm main held
work twice against a cap of 25% set days before. So `budget.limit` picks one of
three. The cap is the fixed figure it was. The pace is `budget.dailyShare` (a
seventh of 100 when unset) for each day begun since the reset, at most 100.
None is for a user who wants no limit, and exits 0 rather than 2: 2 tells a
loop to stop, and stopping is not what no limit means. An unset limit is the
cap, so a file written before this reads as it did, and an unset cap still
exits 2. Setting a figure picks its limit, from either door: `budget --cap 60`
or 60 typed into the settings screen's cap row makes the limit the cap, and the
same for the pace. Emptying a row on the screen leaves the limit alone.

Days are local calendar days, not 24-hour blocks from the reset: the user's 71%
was a Tuesday after a Friday afternoon reset, the fifth day begun, where 24-hour
blocks give the fourth. The window's last morning, before the reset, is day 7
and 100%.

The reset time is not a setting. Both writers of the reading are handed it: the
SDK's usage call has `rate_limits.seven_day.resets_at`, and the statusline's
input has `rate_limits.seven_day.resets_at` (the installed CLI builds it as
`seven_day:{used_percentage, resets_at}`), in epoch seconds like the
`five_hour` one the user's statusline already prints. So the app writes
`resetsAt` into the reading, and a pace with no `resetsAt` exits 2 rather than
guessing: a reading the statusline wrote without it, until the statusline adds
it, says so. A weekday-and-time setting would be a second copy of a time the
account already says, and wrong for every user whose reset is elsewhere.

## command-decision-11: A gh call that changes a pull request looks before it tries again

`pr wait` and `pr land` only read until the merge, so a lost answer is safely
asked again. `gh pr create`, `gh pr ready` and `gh pr comment` change the pull
request, and a 502 from GitHub often means the change went through and only the
answer was lost: a worker's `gh pr create`, retried by hand five times, ended
on `a pull request already exists`. So each of the three, as a `pr` verb, reads
the pull request after a lost answer and tries again only when the change is not
there, and a read that is lost too waits another round rather than act on a
guess. `create` and `ready` look first as well, since running either again is
always a mistake; `comment` does not, since the same words posted a round apart
on purpose are two comments. They are Bash runs, not MCP tools: a GitHub outage
holds each for about four minutes of tries.

## command-decision-12: A pane's commands are copied into one folder under userData

**At launch the app copies its board, session and dashboard command files into `commands` in its
userData folder and hands the panes those paths** (2026-11-28). The panes used to run the files in
the installed build, which a rebuild replaces under the running app: in one day, 16 commands were
refused with "this command is vX and the running Dashboard is vY — restart the app", and the last
land of a session could not release its pane until a restart.

The folder is one per userData, not one per build. The pane host keeps shells through a restart
(panes-decision-1), and their environment cannot change: a folder named for the old build would
keep those shells on the old commands against the new app, the same refusal the other way round.
One folder, rewritten at each launch, matches the running app in both cases: a rebuild does not
touch it and a restart rewrites it where every kept shell already points. Each file is written
through `replaceFileIfChanged`, so a command started mid-copy reads the old file or the new one.

The version refusal stays (workers-decision-4): the `dashboard` launcher in a terminal runs the
installed build, and a shell from before this change still points into it.

## command-decision-13: Every flag a person or an agent types is read by flags.ts, either spelling, anywhere

**Each noun's flags go through `readFlagWords`: `--name value` and `--name=value` both, and a
`--word` the verb does not take is refused** (2026-11-29). `pane run`/`start`, `pr`, `browser` and
the board's actions read a flag in any position among the other words; `board add`/`set` and
`project add`/`set` take their own words first and read only the words after them as flags.
`pane claim` takes `--project` first, the name being every word after it.
`pane run`, `pane start`, `pane claim`, `board --project` and `pr land`/`ready`/`comment` once
matched their flags by the exact word, so `pane start "fix the login" --card=6392d997` ran the
worker in the project's main checkout with the flag in its prompt, and `board list --project=crm`
was refused. An agent writes either spelling, and nothing tells it which one a verb takes.

The cost: an unquoted prompt word starting with `--` is refused instead of joining the prompt.
Quoting the prompt keeps it whole, and a flag the verb does not know is a typo far more often than
a word of the task. `flags.test.ts` counts the exact-word matches left in the `*-cli.ts` parsers,
each one a word no person types a value for: the app's own `pane landed` and the hooks' flags,
`--help` and `--version`. A flag name holds no whitespace and starts with no dash, so a quoted
prompt (`"--- review the login page"`) is a prompt, not a flag, and a mistyped `--Worktree` is
refused.

## command-decision-14: No checks pass a change no workflow's filters take, and skipped checks are no run

command-decision-7 left a workflow filtered by `paths` that skips the change to a merge by hand. In
the 2.62.0 retro that was new-crm #1351 and #1352, docs only, in a repository whose CI ignores
docs: one merged with `gh pr merge` by hand, the other left open when auto mode refused the raw
merge. So a pull request with no checks a minute on, in a repository whose merged pull requests'
checks all came from GitHub Actions (each has a `workflowName`), reads the workflow files at its
head commit and its changed files through `gh api`, and merges when no `pull_request`,
`pull_request_target` or `push` trigger's `branches` and `paths` filters take the change. A
repository with any check from an outside service or a commit status is refused as before: what
starts those is in no file here. A workflow file that does not parse, a glob that is no regular
expression, a trigger in a shape not read, or more than 300 changed files (past which GitHub stops
reading paths) counts as a workflow that runs: it is only ever the reason to refuse. A `push`
trigger's paths are read against the pull request's files, not the push's own diff.

The other half: a head whose checks are all `SKIPPED` or `NEUTRAL` is no run yet, never a pass
(`onlySkipped` in `pull-request-status.ts`). new-crm #1328's draft pushes ran only skipped jobs,
and an older wait called that green; `gh pr checks --watch` passes it too. The wait asks again a
minute on. Still skipped then is judged as no checks at all: a draft is refused, and a ready one
passes only when no workflow's filters take its files, else it is refused naming that workflow,
even in a repository whose merged pull requests reported no check, since a skipped check is CI. A
skipped check never passes on its own: a ready pull request's may be left from its draft days,
under a `pull_request` trigger whose types lack `ready_for_review`, so `pr ready` starts no run.
A check still queued or running once the watch ends (`pr ready`, then `pr land` at
once) is watched again a minute on rather than passed: gh's watch can end at once on the skipped
check a queued run replaces, and an unpaused re-watch spun on the API. Pane status's `passed`
likewise never counts a skipped check as one that passed.

Every workflow is listed and read at the head commit and at the base branch, and counts as running
when any copy would: `pull_request` runs the merge commit's copy and `pull_request_target` the
base's, so a `paths-ignore` the head adds, or a workflow main gained or changed after the branch was
cut, would otherwise pass a change the run takes. A ref with no `.github/workflows` folder (the
contents API answers 404) has no workflows there. A pull request that edits a release or cron
workflow still passes, since neither copy starts on a pull request.

## command-decision-15: Each pane's temporary folder is on disk, its own, and goes with the pane

Measured 2026-11-30: memory pressure at 75-80% with 8G of swap used while no scope was near its
cap. `/tmp`, a 16G tmpfs, held 9.4G: jest's cache 4.6G, node's compile cache 1.9G, tsx's 790M.
A tmpfs file is shared memory, charged to no pane's scope, so the caps never saw it; deleting the
two caches dropped pressure from 48% to 0.6%.

So every process the app starts for work is handed `TMPDIR`, `TMP` and `TEMP` at a folder under the
cache home, one per pane. Per pane rather than one shared folder, so a cache goes when the work that
built it does, and a closed pane's gigabytes do not wait for anyone to clear them. Its lifetime is
the port lease's (`paneLeases` frees both at every release), so no second set of release points
exists to drift. Removal renames the folder aside and deletes it in the background: a cache of
gigabytes would hold the main process, and a pane taken again at once gets a fresh folder.

A job gets its own folder, not the asking pane's: it outlives that pane (#497), and a pane's close
would delete the folder under a running build.

What follows `TMPDIR`: jest's default `cacheDirectory` (`os.tmpdir()/jest_<uid>`), node's
`module.enableCompileCache()` default, and tsx's `tsx-<uid>`, each checked against the installed
package. mongodb-memory-server makes its data folders with `os.tmpdir()` in its source; it was not
installed here to check. What `TMPDIR` does not move: a tool that names `/tmp` itself, and
`NODE_COMPILE_CACHE` or a jest `cacheDirectory` set to a path by hand.

Folder names are hashes of the pane's key, not readable names, so a socket a tool makes inside
(tsx's `<pid>.pipe`, ssh-agent's) stays under the 104-byte socket path limit on macOS.


## command-decision-16: A new build's note to main is read off the tools, not the release notes

2026-12-08. A main whose conversation began on 2.69.1 told the person for an hour it had no way to
set the workers' model; the build it ran under had `--model` on `pane start` and a settings field,
and a session on 2.70.0 used 5 of 21 browser tools, never the verbs the new build added. So when a
project's page opens on a build whose tools differ from the one its main last opened on, that main
is told what was added, once, as information only (chat-decision-19): it rides in front of the next
message that wakes main, costing no turn of its own.

What was added is the difference between the tool table (`DASHBOARD_TOOLS`) this build carries and
the one recorded for the project in userData's `command-surface.json`: each new verb with its
description, each new parameter of an old one with its own. The release notes were the card's first
idea and were passed over: they are pull request titles, which name a feature, never a flag, and a
local build (`rebuild.sh`) has none. The tool table holds every verb a session uses, each flag a
parameter, and `mcp-tools.test.ts` already fails a verb on a usage that is missing from it.

The record is kept per project path, not once for the app, because what a main knows is its own
conversation's: with one record moved at launch, a project closed through that launch opened a week
later on its old conversation and heard nothing. It is compared and moved as the page opens. A
project with no record yet records the table and says nothing, having no build before it to compare
with; so does a main that starts a new conversation, whose prompt is this build's. An older build
installed over a newer one adds nothing. A page opening again finds the record moved and says
nothing. The record moves when the note is held, not when it is read: a main never woken before the
app quits, or a project closed before then, drops the note with its other held notices and is not
told again.

## command-decision-17: A session is asked before it writes the settings file

2026-12-09. The app's commands are allowed in every session it starts, but a verb that writes the
settings file is asked: `budget --cap` and `--pace` are left out of the allow list, the `workers`
tool is not allowed, and `browser proxy set` and `clear` are ask rules beside the `browser *` allow,
with the `browser_proxy` tool not allowed. A setting reaches past the session that changes it: a
worker that read a page telling it to set the proxy would send every project's signed-in browser
through a host nobody chose, and one that cleared it would send work sites direct
(browser-decision-11). A worker, denied rather than prompted, reports the refusal. A new settings
command gets the same treatment.

## command-decision-18: A land takes in what main gained since its checks, in a race or a clean merge

2026-12-20. A land already merges a head whose checks ran against an older main: main moves during
the wait, and `gh pr merge` takes in what it gained untested. Two cases that differ from that only
in timing are treated the same way now.

A merge GitHub refuses with `Base branch was modified` starts the land over (the head read again,
waited on, merged), whatever the base gained. Before, it merged again only when the base had gained
`.dashboard/` files, and stopped for anything else: with six lands side by side on new-crm, each
merge moved main under the others, and four of six died, though a few seconds earlier the same
merges would have gone through.

A clean merge of the base that a land pushes after the head's checks passed (GitHub calls a
`merge=union` file conflicting, git merges it) is merged without waiting on its own checks, when
its first parent is the head they passed on. It adds only what main gained and the union of lines
in files git merges by rule. Waiting on its checks put the head at the back of new-crm's one-runner
queue each time main moved, so #1578's lands ran out at two hours twice. A head that conflicts
before any check ran is still waited on, and a base whose rules require checks on every head
refuses the merge, after which the land waits on them. Serializing lands in the app was the
alternative for the first case and was passed over: it slows every land to one at a time to avoid a
refusal that a retry handles.

## command-decision-19: An agent in the sandbox asks over a line with a key of its own

2026-12-25. An agent of the runner could not reach the app at all: the sandbox hides the socket, as
that door lets anything that opens it start Claude with the person's rights. So main on the runner
could not start a worker, and a worker could not say what it found.

- **Loopback and a key for each session**, where the other way was one more request on the
  [door](../sandbox/README.md#the-door) of git and `gh`. The door is the runner's, and goes on with
  the app closed. These requests are the app's own, and the runner would only have passed them on,
  with the name of who asks as its word for it.
- **The key is used for TLS, not sent.** Port numbers are used again: with the app closed, another
  program could take the port, and a key sent to it would be its to use.
- **The key is worked out from one kept secret and the session's name.** So nothing is written per
  session, and an agent that outlives the app is known to the next launch.
- **What may be asked is a list, refused by default.** The app has the person's full rights and does
  what a request says. A list of what is forbidden would let through the command added next month.
- **What was checked is what is passed on.** The app reads the words again after the check, so the
  rights look at the very words it gets.
- **`message send` only to a session that may do no more.** Whoever gets a message works on it, so
  one to today's main, which has the person's full rights, would be a way out. An agent of the
  runner therefore cannot write to a main that is a Claude screen. A main may write to another
  project's main on the runner, which is how work is asked for there: that one is held by its own
  sandbox. That it may merge, where the sender may not, is not compared.
