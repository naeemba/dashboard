# Command

The `dashboard` command: one entry that drives the app from any terminal, for
you and for Claude sessions outside the app's panes. In a pane it is
`node "$DASHBOARD_COMMAND" <noun> <verb> ...`; anywhere else it is
`dashboard <noun> <verb> ...`, the launcher `scripts/rebuild.sh` installs in
`~/.local/bin` on Linux and macOS, and on Windows beside a `dashboard.cmd`
for cmd and PowerShell. Each noun is a program of its own and parses
its own verbs; this feature only picks the program.

| Noun | Program | Verbs |
|---|---|---|
| `board` | the `board` command ([board](../board/README.md)) | list, show, add, move, set, comment; any of them with `--project <name>` |
| `pane` | the `session` command ([workers](../workers/README.md)) | claim [--project], run [--card \| --worktree [--from <ref>] \| --in <folder>], list [--all] [--reports], send, release, finish, report, notify |
| `project` | the `project` program ([projects](../projects/README.md)) | list, find, init, add, set, remove, open, close, focus |
| `pr` | the `pr` program, here | land, wait, create, ready, comment; all but create with `--project` |
| `docs` | the `docs` program, here | next-id; with `--project` |
| `budget` | the `budget` program, here | none, --cap or --pace |
| `browser` | the `browser` program ([browser](../browser/README.md)) | open [--project], tabs, claim, release, go, back, forward, reload, resize, reset, read, screenshot, snapshot, click, type, press, console, network |
| `job` | the `job` program ([jobs](../jobs/README.md)) | run -- <command>, list, cancel |
| `message` | the `message` program ([messages](../messages/README.md)) | send <session> "<text>", from a session only |
| `feedback` | the `feedback` program ([friction](../friction/README.md)) | [--level] <text>, list [--since] [--level] [--kind] [--project] |
| `profile` | the `profile` program ([agents](../agents/README.md#profiles-and-rules)) | list, which <purpose> [--profile]; both with `--project` |
| `guide` | the `guide` program ([agents](../agents/README.md#instructions-and-guides)) | none, or a topic |
| `app` | the `app` program, here (`app-cli.ts`, `app-program.ts`) | restart: onto a build installed over the app, only on the person's yes ([updates](../updates/README.md#after-a-rebuild)) |

`agent` is a noun left out of the usage: a way to try agents over ACP while they have no screen
([agents](../agents/README.md#trying-it)).

`pr land <number|url|branch>` lands a pull request; a review worker with merging
on runs it to land its own (ship-decision-1). It notes the head commit, waits on
`gh pr checks --watch`, then reads the head again: the watch follows the pull request's head, so
a push during it would end the wait on the new commit's checks under the old commit's name. A
moved head is waited on from the start, after a line `the head moved from <old> to <new> during
the wait; waiting on <new>`, and the verdict names the commit whose checks it watched. Then it runs
`gh pr merge --merge --match-head-commit <sha>`. No checks reported, or checks that all skipped
(`SKIPPED` or `NEUTRAL`, which `gh pr checks` passes), is asked once more a minute later; a check
still queued or running once the watch ends is watched again a minute on, and so is a workflow run
on the head that reported no check yet (`gh run list --commit <sha>` says it is not completed): a
run queued behind a busy self-hosted runner reports none until a runner takes it, and was refused as
CI that never started. The minute after no
checks reported is skipped on a ready pull request where nothing is coming (`nothingToStart`): no
workflow would run on the change, no outside service reported on the merged pull requests, and the
head commit is over a minute old, so a service installed since those merged has had its minute. A
read that fails before the minute is asked for again after it. Still only skipped
checks is no run, judged as none is, except that skipped checks prove the repository has CI. Still
none on a draft is refused, and on a ready one
is merged only when the last twenty merged pull requests of the pull request's own
repository (read from its url, so a url target for another repository is judged by that one)
reported no check
(`gh pr list --repo <host>/<owner>/<repo> --state merged --json statusCheckRollup`), whatever
triggered them or whichever service ran them, or when every check they reported came from GitHub
Actions and no workflow file at the head commit or at the base branch (no `.github/workflows`
folder at a ref is no workflows there; `pull_request` runs the
merge commit's copy, `pull_request_target` the base's) would start on the change: its
`pull_request` or
`pull_request_target` trigger against the base branch, or its `push` trigger against the head
branch, through `branches`, `branches-ignore`, `paths` and `paths-ignore` (`workflow-triggers.ts`).
Anything else is refused, since CI that never started on the commit is not a pass
(command-decision-7, command-decision-14); a workflow that should have run is named in the
refusal. A merge call that fails is read back from the pull request: merged at the noted commit is
reported merged (the merge went through and only gh's answer was lost). One GitHub refused with
`Base branch was modified`, because another land or a board write committed to the base just
before the merge, starts the land over 10 seconds on, at most `BASE_MOVED_TRIES` times, after a line
`main moved under the merge of <sha>; waiting on 12 again`: the head read again, waited on (at
once, when its checks already passed) and merged, as for a moved head (`base-moved.ts`,
command-decision-18).
A network error on any gh call, `error connecting to api.github.com` and a TLS handshake timeout
among them, is tried again for about four minutes, each wait longer (`RETRY_WAITS_MS`), and is
never read as a failed check (only gh's own lines are read, never a check row's description); one
that outlasts them says gh's answer was lost, never that a check failed or the merge was refused. A
pull request GitHub calls `CONFLICTING`, at the first look, when no checks start, or when the merge
is refused, is not waited on, since CI does not run on it: the files come from `git merge-tree` on
the project's remote's base and the head commit, touching no checkout. A failed check, a conflict or
a refused merge exits 1 and merges nothing. The last line is always the
verdict, a failure's detail above it: `merged 12 at <sha>`, or `conflicts with main: <files> — merge
origin/main into the branch, …`. Before that verdict, a land hands the conflict on: it asks the app
`pane conflicted`, which sends `Run /pr-conflicts <n>.` to the first agent on the branch (never the
pane the land runs in; a prompt, since the report ask after a bare command would be its
arguments), prints `sent /pr-conflicts 12 to 2:1`, then reads the pull request every minute until
its head moves, and lands that, at most `HAND_OFFS` times. The minutes come from one budget
of 90 for the whole land (`NEW_HEAD_WAIT_MS`), not per hand-off, so the land prints its verdict
inside the two-hour background run instead of being stopped and rerun into a second
`/pr-conflicts`. With no agent on the branch, or the budget spent, the conflict line is the verdict
and main sends it on. A conflict `git merge-tree` merges cleanly is no conflict to git: GitHub
ignores `.gitattributes` merge drivers, so `docs/**/history.md`'s `merge=union` reads `CONFLICTING`
there. Both `pr wait` and `pr land` then resolve it without an agent (`pushCleanMerge`): the clean
tree is committed onto the head with the base as second parent (`git commit-tree`, no checkout
touched), pushed to the branch with a lease on the head it merged, so git refuses a branch anybody
pushed to since or a fork's branch the project's remote lacks, and the new head waited on as after
a hand-off, printing `merged origin/main into fix-it cleanly at <sha> and pushed it`. A land that
met the conflict only once the head's checks had passed (GitHub refused the merge) merges that
pushed merge without waiting on its checks, when its first parent is the head they passed on: its
verdict ends `its checks passed on <sha>, before main was merged into it`. Waiting on them again put
the head at the back of a one-runner queue each time main moved, and two lands ran out at two hours
(command-decision-18). A base whose rules require the checks on every head refuses that merge, and
the land waits on them. The verdict after it, a conflict's files too, ends
`a merge of main was pushed to fix-it, so pull fix-it before pushing to it again`, since it is the
only line the session reads. A clean merge that could not be pushed ends
`GitHub says it conflicts with main, but git merges it cleanly — …`, never
`git could not name the files`. `pr wait <n>` is the same wait, retries and conflict check without
the merge, ending `checks passed on <sha>`; both refuse a draft no checks start on, since a
repository's CI may skip one, and wait on a draft whose checks run, as this repository's do; a
worker waiting on its own pull request's CI runs it instead of a `sleep` and `gh run view` loop,
which died on a TLS timeout. The wait is as long as CI takes: main runs it in the background at the
longest timeout, and runs it again if that limit stops it. Once merged, the checkout on the base
branch, the project's folder or whichever worktree of its repository has it (`git worktree list`),
fetches the base's remote and merges `<remote>/<base>` `--ff-only`, as a ship does, when no tracked
file outside `.dashboard/` is changed there (`blockingChanges`, as a ship reads it); a second line
says it was fast-forwarded, or why not, naming the changed files, above the verdict, and never fails
the land, not even when git cannot run. A flag where the pull request goes (`pr land --help`) never
reaches gh as the pull request. It is a merge by whoever runs it, so `review.autoMerge` does not
gate it, and it is not in the rules the app allows every session (command-decision-5). It needs gh,
never the app.

`pr create`, `pr ready <n> [--undo]` and `pr comment <n> --body <text>` (or `--body-file <file>`,
`-F`, `-` for standard input, as gh reads it) are gh's verbs made safe
to run again (command-decision-11). `create` passes `gh pr create`'s flags through, and prints the
branch's open pull request instead when it has one (its `--head` branch, in its `--repo`); it runs
in the folder it is called in and refuses `--project`, whose folder is the main checkout's, and
`--repo` without `--head`, since `gh pr view --repo` needs a branch to look up. `ready`
says a pull request is ready already (a draft already, with `--undo`) without asking gh to mark it,
and refuses to mark ready a draft GitHub says conflicts with its base at that moment, printing
`conflicts with <base>: <files>` as `pr wait` does: the merge of the base is pushed while it is
still a draft, where a push to a ready one starts CI twice and was refused by a worker's auto
mode. A mergeability GitHub has not worked out yet (`UNKNOWN`) is read again a few seconds apart
before marking, since the first read after the base moves is the likeliest to get it; still
unknown when the reads run out, the draft is marked. Every mark ready or draft in
the app's prompts goes through `pr ready`, never gh's own, and `bypasses.test.ts` fails on a new
one.
On a lost answer or a 5xx, GraphQL's `non-200 OK status code: 502` and `Something went wrong while
executing your query` among them, each reads the pull request before trying again, as long as
`RETRY_WAITS_MS` lasts: open, as marked, or the body among the comments made since the post was
asked (counted before it) is done, and a read lost too waits another round instead of acting twice.
`comment` does not look first, since one body posted twice on purpose, a round apart, is two
comments. Workers retried `gh pr create` by hand after a 502 that had opened it, five times,
ending on `a pull request already exists`.

`page check <file>` checks a manager page (docs/manager#pages) against the page
format and prints each Markdoc error as `<file>:<line>: <message>`, exit 1, or
`<file>: ok`; a bare name is looked for in `~/.dashboard/pages`, and a
leading `~/` is the home folder. It needs no
app: the format is `shared/pages/page-schema.ts`, the same the screen draws with.

`docs next-id <feature> <decision|rule>` prints the next docs id free for a
feature, such as `board-decision-12`: one past the highest
`## <feature>-<kind>-<n>` heading under `docs/` on the project's base branch,
fetched first, or added by an open pull request's diff (`gh pr diff`, or
`glab mr diff --raw` on GitLab, eight at a time), less the pull request of the
branch it runs on, whose own ids it would otherwise step past on every run. The fetch writes no
`FETCH_HEAD`, which two workers fetching in one repository at once fought over
(one exit 128). A diff that cannot be read is named on stderr and left out; a
failed fetch or list exits 1, as does any git, gh or glab call still running
after a minute. `/start-task` names it where workers ran
`for n in $(gh pr list ...); do gh pr diff $n; done | grep`, 8 calls in 4 of 51
sessions swept.

`budget` reads the 7-day usage of the Claude account from
`~/.claude/usage-7d.json`, which the user's statusline writes each time it draws
and the app at most once a minute when a Claude screen is measured
(`{"usedPercentage": <number>, "at": "<ISO time>", "resetsAt": "<ISO time>"}`,
`resetsAt` the end of the 7-day window, when the writer has it), against the
limit in settings.json's `budget`. The limit is one of three
(command-decision-10): a fixed weekly cap (`budget.weeklyCap`); a pace, today's
cap being `budget.dailyShare` (a seventh of 100 when unset) for each local
calendar day begun since the weekly reset, so with a reset on Friday at 15:30
Tuesday is day 5 and its cap 71.4%; or none. It prints the share used, which
limit applies with today's figure, and how old the reading is, and exits 0
under, 1 at or over, saying how many points over and the limit that lets it go,
by the flag that sets the limit in force
(`3 points over the cap: a cap above 45% lets it go`: at 45 it still holds, as
1 is at or over; at 100 used it names the weekly reset, as no cap goes above
100), and 2 when it cannot say: no cap set, no file, a file that
does not read, a pace with no `resetsAt`, a reading older than 30 minutes, or
one dated more than 5 minutes ahead (a clock that was wrong when it wrote).
With none it exits 0 without reading. The file is written only while some
session is on screen, so a loop left overnight reads a stale figure, and stale
is never under. `budget --cap <n>` sets the cap (above 0, at most 100) and
`--cap none` turns the limit off; `budget --pace even` or `--pace <n>` sets the
pace; the settings screen's Budget rows set the same; a running app takes the
change at once. Main's prompt tells it to run `budget` before each round of a
long loop and stop on anything but 0, and reading it is allowed in every session
the app starts; `--cap` and `--pace` are asked (command-decision-6). It needs no
app and no gh.

`session` is another name for `pane`. `dashboard` with no words prints the usage, as
`dashboard --help` does, and `dashboard --version` the stamp built into the command, the installed
build's `<version>+<commit>`; neither starts or raises the app (command-decision-7). Main's prompt
names `--version` for the installed build, so main reads it rather than guessing, and it is allowed
in every session the app starts. Any other first word that is a flag (`--remote`) goes to the app,
which starts or comes to the front. `dashboard <noun> --help` prints a noun's usage, its verbs under
the noun's own name (`pane claim`, never `session claim`), written for someone who has never seen
the app: that is how a Claude session learns it.
Every flag a noun takes reads as `--name value` or `--name=value`, and a `--word` the verb does not
take is refused, an unquoted `--word` in a pane prompt included. `board add`/`set` and `project
add`/`set` take their own words before their flags; the other verbs read a flag anywhere
(command-decision-13).

## Which files a pane runs

The app copies its three command files out of its build into `commands` in its
userData folder at launch, and points `DASHBOARD_COMMAND`, `DASHBOARD_BOARD`
and `DASHBOARD_SESSION` there. A rebuild replaces the build under the running
app and leaves that folder alone, so every pane keeps running the app's own
build until the restart, which copies the new build over it. A copy that fails
is a warning in the app's log, and the panes run the build's own files. The
`dashboard` launcher in a terminal still runs the installed build, which a
rebuild changes; the app refuses it as another build, saying the app needs a
restart the person agrees to (command-decision-12, workers-decision-4), but for
`pane list`, `job list` and the other reads, and `app restart`, which it takes
from any build (updates-decision-2).

## When it starts the app

`pane ...`, `board ship`, `review` and `result`, a `board move` into Ship, Review
or a column with an instruction, and
`project open`, `close` and `focus` need the running app. They
ask the app the pane belongs to (`DASHBOARD_SOCKET`), else the one whose socket
path is in `session-socket` in the app's userData folder. When neither answers
they start the app detached and wait up to 30 seconds for it to write that file
and answer, then ask; past that they say so and exit 1. `pane notify` and
`pane failed`, which a session's hooks send (`HOOK_VERBS`), never start it
(command-decision-2).

The app starts in the home folder, with the caller's environment minus its
Claude session (`CLAUDECODE`, `CLAUDE_PID`, every `CLAUDE_CODE_*` but a sign-in:
`CLAUDE_CODE_OAUTH_TOKEN` and `CLAUDE_CODE_USE_*`; without `CLAUDECODE` they are the
person's own and all stay) and the pane
variables (`DASHBOARD_*`): every pane inherits the app's environment, and a
session started with another session's id is not saved. A pane that names a
userData folder (`DASHBOARD_USER_DATA`, set in a copy run with
`--user-data-dir`) starts the app with `--user-data-dir` on that folder, so it
writes `session-socket` where the command waits for it. Bare `dashboard` with a
`DASHBOARD_APP` that is gone says so and exits 1.

Every other `board` verb and move, `project find`, `init`, `add`, `set` and
`remove` work on files and never start it, `project list` asks it what is open
and never starts it either, nor does `profile`, which has it ask the agents what they have. `pr`
needs only gh, and `budget` and `guide` nothing: the app already watches each project's `.dashboard`
folder. Quitting or replacing the app is never the command's, and restarting it only
`app restart`'s, onto a build installed over it, on the person's yes; it never starts an app.

## From the sandbox

An agent of the runner is in a sandbox that hides the app's socket. Its commands reach the app over
a **line** instead (command-decision-19):

- The app listens on the machine's loopback address, on a port it keeps from one launch to the next
  where it can. The line is TLS with a key both ends already have, made for that one session.
- The session's environment has the port, the session's name and the key (`DASHBOARD_LINE`). The
  command uses it first. In a sandbox with a network of its own it goes through the sandbox's proxy,
  which lets it to this one port.
- With the app closed it says so and exits 1. It never starts the app from inside.
- A session gets a line only in a pane of an open project. One started by `dashboard agent`, in no
  pane, has none, and is told of nothing that needs one.

**Who asks is known by the key, never by the request.** The app puts in the pane, the project and
the folder itself, whatever the request says of them.

**What it may ask** is a list (`agent-rights.ts`). Anything not on it is refused, a new command too
until it gets a rule:

| Command | Main and the manager | A worker, and a session that only reads |
|---|---|---|
| `pane start`, `queue`, `list`, `status` | Yes. `--project` and `list --all` are the manager's | No |
| `pane report`, `finish`, `release`, `unqueue` | For workers and starts it asked for | No |
| `pane send` | To a worker it started in this conversation | No |
| `job run`, `list`, `cancel` | Yes | Yes |
| `browser` | Its own project's. The manager any project's | The same as main |
| `message send` | To an agent of the runner that may do no more than it | The same, in its own project |
| `feedback` | Yes | Yes |
| `profile` | No: the app starts each agent to ask it, with whatever switches the request names | No |
| `board comment` | It writes the board itself | A worker, on its own card, unless pushing is off |
| `board result` | No | A worker a column started, on its own card. Where pushing is off or the board is read-only, the reason is left out of the comment, and shown on this computer alone |
| `board ship`, `board review`, `board move` into Ship, Review or a column with an instruction | No: only the person starts these (for a review, workers-decision-26) | No |

- **`pane start` starts only an agent in a sandbox**, and it may do no more than the one that asks:
  a switch closed for that one is closed for the worker. `--screen` and `--terminal` are refused.
  The rest is in [workers](../workers/README.md#a-worker-an-agent-of-the-runner-starts).
- **A job runs in a sandbox like the agent's** ([jobs](../jobs/README.md#a-job-from-the-sandbox)).
- **The browser** is refused to a session whose internet or local servers are limited, as the app's
  browser is not. It opens no file of this machine and no tab that shows one. A file for an upload,
  a script and a saved picture go over the line, so an agent can send only what it can read itself.
- `queue` and `job list` name what waits in other projects too, as they do for today's sessions.

**What the command goes by.** The sandbox hides the settings, so the session is handed which
features are on (`DASHBOARD_FEATURES`), and the command prefers that: with the board turned off,
`board add` is refused inside as it is outside. The command itself is run from the app's
[kept copy](#which-files-a-pane-runs), which the sandbox shows read only, so a rebuild changes
nothing under an agent at work.

## Outside a pane

A pane knows its project; a plain terminal does not, and the command never
guesses one. Run in a pane from a folder in no project (`cd /tmp && …`),
`board`, `docs`, `pr`, `feedback` and the `pane` words take the pane's project
(`DASHBOARD_PANE_PROJECT`) as if run in its folder. `board` uses the project of the folder you are
in (the nearest `.dashboard` or git repository above it), else `--project`, else refuses.
`pane claim` needs `--project`. `run`, `send` and `release` act on the project the pane id names;
`list` needs `--all` unless the folder is in an open project, and `unqueue`, whose queue id names no
pane, is refused there for the folder. `browser` refuses outright: a tab is held by a pane, named by
the `DASHBOARD_PANE` and `DASHBOARD_PANE_PROJECT` the app gives each one.

Each pane is also given ports of its own, so two worktrees' dev servers never
meet on 3000: `PORT`, which most dev servers read, and `DASHBOARD_PORTS`, its
range of ten (`20030-20039`). A pane leases the first free range from 20000 up,
below every platform's ephemeral range, and holds it by its project and place,
the key the pane host keeps its shell by: a shell kept through a restart keeps
it, and a closed pane or project frees it. A crash closes none, so the launch's
`pane.reap` drops every lease of its own copy whose pane has no live shell.
The table, `pane-ports.json` beside the settings file, is shared by every copy
of the app, so a second copy skips the first's ranges; full, a pane gets no
range rather than a shared one. The start-task and dashboard-browser skills tell
workers to listen there.

Each pane, screen and main also gets a temporary folder of its own on disk:
`TMPDIR`, `TMP` and `TEMP` point at it, under the cache home
(`$XDG_CACHE_HOME/dashboard/tmp`, `~/Library/Caches/dashboard/tmp` on macOS)
in a folder for this copy's userData (command-decision-15). On Linux `/tmp` is
often a tmpfs, whose files are memory no pane's cap counts: jest's cache, node's
compile cache and tsx's all go where `TMPDIR` says. The folder is held by the
same project and place as the ports and goes when they do: the pane's close, its
project's, or the launch's prune of what a crash left. A job
runs in a folder of its own, removed when it ends, since it outlives the pane
that asked for it. Windows keeps its own
temporary folder, already on disk. Where the cache home can't be written, a
`~/.cache` left root-owned by an old `sudo` run say, every process keeps the
temporary folder it inherited.

## Security

The socket lets anything that reaches it start Claude in any project with any
prompt. It lives in a fresh `mkdtemp` folder (0700) and is chmod 0600 once
listening; the pointer file holds only its path and is written 0600. No TCP
and no world-readable path. On Windows it is the named pipe, as before.

The line for [agents in the sandbox](#from-the-sandbox) is the one TCP port, on loopback only. Any
program on the machine can connect to it, and without a session's key the greeting fails before a
word of a request is read. A key opens the app only for what that session may ask.

## MCP tools

`dashboard mcp` serves the command as MCP tools over stdio, one per verb, named
for its words: `board_show`, `pane_claim`, `browser_screenshot`, `version`
(command-decision-8). A call runs the command with those words, so it answers
and refuses exactly as the command line does; a refusal comes back as a tool
error with the command's text. `browser_screenshot` answers with the picture.
The hooks' verbs, `pane landed` (which `pr land` and a board move run themselves),
`project init` and `remove`, and the `pr` verbs have no tool; `pr land` and
`pr wait` stay a background Bash run, and `create`, `ready` and `comment` a Bash
run, since a GitHub outage holds each for minutes of tries.

Every Claude screen the app starts has the server as `dashboard`, and knows its
pane the way the command does, from the environment it was started in
(command-decision-9). A terminal worker (`pane run --terminal`) does not. Main's
prompt and `/start-task` point at the tools; the tools the command's Bash rules
allow are allowed unasked, and `project add`, `set`, `open`, `close` and `focus`,
`workers` and `browser_proxy` are asked (command-decision-17). Outside the app:
`claude mcp add dashboard -- dashboard mcp`.

A tool's description says how to use it, for a session that never reads the skill: `browser_eval`
takes `code` inline and a `file` only for a long script, `browser_read` takes `find` for one fact,
and `browser_click` and `browser_type` answer what changed, so no snapshot is needed after them.

When a project's page opens on a build whose tools differ from the one its main last opened on,
that main is told the verbs and parameters it added, once, as a held notice in front of the next
message that wakes it (command-decision-16). A project's first opening, a main starting a new
conversation, the same build again and an older one say nothing.

## Teaching Claude

The app does not edit your files. Copy this into your global `CLAUDE.md`:

    `dashboard --help` drives the Dashboard app from any terminal: open and
    switch projects, dispatch worker panes, move board cards. When you find
    something about a project that `dashboard project find <name>` does not
    show — a deployment and its address, the site, another name for it —
    record it:
    `dashboard project set <name> --deploy name=<n>,role=<r>,address=<a>`, `--site <url>`,
    `--aka <name>`.

## Files

Folders: `src/main/command/`.

- Which noun, and the usage: `dashboard-cli.ts`, `dashboard-cli.test.ts`
- `page check`: `main/pages/page-cli.ts`, `page-cli.test.ts`, run by `page-program.ts`
- The program: `dashboard-cli-entry.ts`, built by `vite.dashboard-cli.config.ts`
- Which socket, and starting the app when none answers: `reach-app.ts`,
  `reach-app.test.ts`, `start-app.ts`, `start-app.test.ts`
- Where the app says its socket is: `app-address.ts`, `app-address.test.ts`
- The line of an agent in the sandbox, in `src/main/line/`: the app's end `agent-line.ts`, the
  command's `ask-on-line.ts`, the variable both read `line-words.ts`, what each session may ask
  `agent-rights.ts`, what the app knows of it `agent-door.ts` and `app-agent-door.ts`, the browser's
  files `browser-line.ts`. `commands-in-sandbox.test.ts` runs every command the guides name in the
  real sandbox
- What every pane is handed to reach the app, and its ports: `pane-environment.ts`,
  `pane-environment.test.ts`, `pane-environment-doors.test.ts`, `pane-ports.ts`,
  `pane-ports.test.ts`, `pane-temporary.ts`, `pane-temporary.test.ts`
- Every noun's flag reading, either spelling, and the refusal of a `--flag` the verb does not take
  (command-decision-13): `flags.ts`, `flags.test.ts`
- The launcher: `scripts/rebuild.sh`
- What a program prints when it throws: `failure-line.ts`, `failure-line.test.ts`
- Ending quietly when the reader of the output goes away (`| head`):
  `closed-output.ts`, `closed-output.test.ts`, installed by every
  `*-cli-entry.ts`
- The `pr` noun: `pull-request-cli.ts`, `pull-request-cli.test.ts`,
  `pull-request-program.ts`; the one read of a pull request's head (its state, base, checks and
  whether GitHub says it conflicts) that `ready`, `wait` and `land` share, with a pull request's
  place from its url and the gh words for its changed files: `pull-request-head.ts`;
  a merge refused because the base moved under it, which starts the land over:
  `base-moved.ts`, `base-moved.test.ts`; a land's clean merge of the base merged without waiting on
  CI again: `clean-merge-land.test.ts`; whether a workflow would start on the pull request, when no
  check did: `workflow-triggers.ts`, `workflow-triggers.test.ts`; what a failed check prints (its
  name and link, its job's log lines naming a test, each test file in the diff or not):
  `failed-checks.ts`, `failed-checks.test.ts`; `create`, `ready` and `comment`:
  `pull-request-write-cli.ts`, `pull-request-write-cli.test.ts`; which gh answers are lost and how
  long they are tried again: `gh-answer.ts`; the fast-forward after a land, which a ship and a board
  sync share: `fast-forward-checkout.ts`, `fast-forward-checkout.test.ts`
- The `mcp` noun: the tool table `mcp-tools.ts`, `mcp-tools.test.ts` (every usage's verbs against
  it, and every flag on a verb's usage line a parameter of its tool); the protocol `mcp-server.ts`,
  `mcp-server.test.ts`; stdin, stdout and the child each call runs, `mcp-program.ts`.
  Given to every screen in `src/main/chat/chat-sessions.ts`
- The `docs` noun: `docs-cli.ts`, `docs-cli.test.ts`, `docs-program.ts`.
- The `app` noun: `app-cli.ts`, `app-cli.test.ts`, `app-program.ts`; the request the app takes
  from any build is `APP_RESTART_REQUEST` in `src/main/workers/app-handshake.ts`, answered by
  `restartRequests` in `src/main/actions/update/rebuilt.ts`.
- The `workers` noun: `workers-cli.ts`, `workers-cli.test.ts`, `workers-program.ts`;
  `workers.model`, `workers.effort` and `workers.everyModel` are written through settings.workers
  (`src/main/actions/settings/workers.ts`), its port `writeSettingsSection` in
  `src/main/settings/settings-store.ts`.
- What a main is told when the app comes back on a build whose tools differ: `command-surface.ts`,
  `command-surface.test.ts`, held for each main as its page opens (`src/main/core.ts`).
- The `budget` noun: `budget-cli.ts`, `budget-cli.test.ts`, `budget-program.ts`,
  and the cap it holds to today in `src/shared/settings/budget-cap.ts`; what counts as stale,
  dated ahead and over in `src/shared/usage/weekly-reading.ts`;
  the limit is written through settings.cap and settings.pace
  (`src/main/actions/settings/budget.ts`), their port `writeSettingsSection` in
  `src/main/settings/settings-store.ts`; the app writes `resetsAt` in
  `src/main/usage/weekly-usage-file.ts`

## Scenarios

- Given a pane, when `node "$DASHBOARD_COMMAND" board move <id> Done` runs, then
  the card moves exactly as `node "$DASHBOARD_BOARD" move <id> Done` moves it.
- Given a pane, when `node "$DASHBOARD_COMMAND" pane claim` or `session claim`
  runs, then a worker pane opens and its id is printed, as
  `node "$DASHBOARD_SESSION" claim` does.
- Given a skill or a worker hook calling `node "$DASHBOARD_BOARD"` or
  `node "$DASHBOARD_SESSION"` with the old words, when it runs, then it works unchanged.
- Given a noun it does not know, when the command runs, then it prints the nouns
  it takes and exits 1.
- Given a plain terminal and no app running, when `dashboard pane list --all`
  runs, then the app starts, and once it answers the panes are printed.
- Given a plain terminal and no app running, when `dashboard board list` runs in
  a project, then the cards print and no window appears.
- Given a plain terminal in `~/Downloads`, when `dashboard board list` runs,
  then it is refused naming `--project`, and
  `dashboard board list --project crm` prints crm's board.
- Given a plain terminal, when `dashboard pane claim` runs, then it is refused naming `--project`.
- Given main's pane, when `cd /tmp && dashboard pane queue` or `board list`
  runs, then it answers for main's project, not that /tmp is in no project.
- Given a worker's hook whose app has quit, when it runs
  `pane notify <id> done`, or StopFailure runs `pane failed`, then it says no
  Dashboard is running and nothing starts.
- Given a projects.yaml with a broken entry and a project open, when
  `dashboard project list` runs, then the file's error prints and it exits 1.
- Given a plain terminal, when `dashboard pane send 9:1 hi` runs and page 9 is
  not open, then it is refused naming `9:1`, not the folder.
- Given `dashboard`, `dashboard --help` or `dashboard pane --help`, when it
  runs, then the usage prints, the pane's verbs as `pane claim` and so on, it
  exits 0, and no window appears or comes to the front.
- Given a project whose main last opened on a build without `workers --model`, closed through a
  launch on one with it, when its page opens on that build and resumes its conversation, then the
  next message main gets carries a held notice naming `workers: --model, ...`; a second opening on
  the same build adds none.
- Given an installed build, when `dashboard --version` runs, then it prints
  `2.50.0+<12-digit commit>` and exits 0, with no app started or raised.
- Given a board of forty cards, when `node "$DASHBOARD_BOARD" list | head` runs,
  then ten lines print and it exits 0, with no `write EPIPE` stack; the same for
  `$DASHBOARD_SESSION`, `$DASHBOARD_COMMAND` and create-task.
- Given an open pull request whose checks pass, when `dashboard pr land 12`
  runs, then it merges the head commit it noted before the wait and prints
  `merged 12 at <sha>`; a push between the wait and the merge makes gh refuse it, and it
  says so and exits 1.
- Given `pr wait 12` watching abc123, when e6a9db4 is pushed and the watch ends, then it waits on
  e6a9db4's checks too and prints `checks passed on e6a9db4` or `a check failed on e6a9db4`,
  never a verdict under abc123; `pr land` merges only e6a9db4.
- Given `gh pr merge` fails with `Post https://api.github.com/graphql: unexpected EOF` and the
  pull request is merged at the noted commit, when `pr land` reads it back, then it prints
  `merged 12 at <sha>`; still open, it tries the merge again, waiting longer each time, as long as
  `RETRY_WAITS_MS` lasts.
- Given another land merges into main just before `pr land 12` merges, when GitHub refuses the
  merge with `Base branch was modified`, then it prints `main moved under the merge of <sha>;
  waiting on 12 again`, reads and waits on the head again, and prints `merged 12 at <sha>`.
- Given `pr land 12`'s checks passed and GitHub then calls it conflicting on a `history.md` that
  `merge=union` merges cleanly, when the land pushes that merge, then it merges it without waiting
  on CI again and prints `merged 12 at <merge>, its checks passed on <sha>, before main was merged
  into it`.
- Given a workflow run on the head is queued behind the only runner and no check is reported, when
  `pr wait 12` asks again a minute on, then it keeps waiting until the run reports, never `no
  checks reported … a minute on`.
- Given a check fails, when `pr land` waits on it, then nothing is merged and it prints each failing
  check's name and link, its job's log lines naming a test or an assertion, and `<file>: in the
  diff` or `not in the diff` for each test file they name, never gh's repeated status table; the
  verdict last.
- Given gh answers `error connecting to api.github.com` for a minute, when `pr land` asks, then it
  asks again 5, 10 and 20 seconds on and lands once GitHub answers.
- Given a pull request whose branch a worker pane is on conflicts with main, when `pr land 12`
  runs, then it prints `sent /pr-conflicts 12 to <pane>`, and once the worker pushes its merge it
  waits on that commit's checks and merges it, with no turn of main's.
- Given a pull request no agent's branch is on conflicts with main on `src/a.ts`, when `pr land`
  or `pr wait` runs, then it waits on nothing and its last line is `conflicts with main: src/a.ts
  — merge origin/main into the branch, resolve, push, and run it again`, exit 1.
- Given an open pull request whose checks pass, when `pr wait 12` runs, then it prints
  `checks passed on <sha>`, exits 0, and merges nothing.
- Given a repository whose merged pull requests reported checks (from a
  `pull_request` or a `push` workflow, or an outside CI service) and a pull
  request on which none started, when `pr land` has asked twice a minute apart,
  then nothing is merged and it exits 1; where none of the last twenty reported
  one (no workflows, or only Dependabot or Pages ones) it merges and says the
  repository has no CI. The minute between the two asks is skipped where no workflow would run on
  the change, no outside service reported on the merged ones and the head commit is over a minute
  old: nothing is coming.
- Given a docs-only pull request in a repository whose CI workflow has `paths-ignore: ['docs/**']`
  and whose merged pull requests' checks all came from Actions, when `pr land` finds no checks,
  then it merges at the head commit and says `no workflow runs on its changed files`; `pr wait`
  passes with the same words. With a workflow whose filters take the change, it is refused, naming
  that workflow.
- Given a head whose only checks were skipped, when `pr wait` runs, then it asks again a minute
  on: a draft still skipped is refused, a ready one is refused naming a workflow whose filters take
  its files (even when no merged pull request reported a check) and passes when none does, and
  one whose run started is waited on.
- Given a pull request with no checks, when `pr land` runs, then every workflow is read at the
  head and at the base: it is refused naming the workflow when any copy would run (one main gained
  after the branch was cut included), and merges when none does (a `push: tags` release one).
- Given the project's checkout is on main with nothing uncommitted, when
  `pr land 12` merges into main, then a second line says main was fast-forwarded in that folder;
  with an edited file there it says so and leaves the checkout as it was, and the land still
  exits 0.
- Given a worker pane whose worktree is on the merged branch, when `pr land 12`
  merges from a pane, then a line before the verdict says `released 2:3`, or the verdict
  ends `kept 2:3 (<why>); pane finish 2:3 once it is done` (workers-decision-1);
  `pr land 12 --keep` asks nothing.
- Given the manager's main in `~/.dashboard`, when it runs
  `pr land 12 --project crm`, then gh runs in crm's folder.
- Given a cap of 74 and a reading of 64% from three minutes ago, when
  `dashboard budget` runs, then it prints both and the age and exits 0; at 74% it exits 1.
- Given no statusline drawn and no Claude screen measured for an hour, when
  `dashboard budget` runs, then it says the reading is too old and exits 2.
- Given a turn ends on a Claude screen in the app, when `dashboard budget` runs,
  then it reads that screen's 7-day figure from under a minute ago.
- Given the app running, when `dashboard budget --cap 60` runs, then the
  settings screen shows 60 and the next save there keeps it.
- Given `budget --pace even`, a reset on Friday at 15:30 and a reading of 64% on
  Tuesday, when `dashboard budget` runs, then it prints today's cap 71.4% on day
  5 of 7 and exits 0; at 72% it exits 1.
- Given `budget --cap none`, when `dashboard budget` runs with no reading at all,
  then it says no limit is set and exits 0.

- Given a Claude screen, when it calls `mcp__dashboard__board_show` with `{ "ids": ["ab12"] }`,
  or `{ "id": "ab12" }`, then it gets what `board show ab12` prints; with an id no card has, a tool
  error saying so.
- Given a screen holding tab 3, when it calls `browser_screenshot` with `{ "tab": 3 }`, then the
  answer is the PNG and its path.
- Given a session outside the app with the server added, when it calls `browser_tabs`, then the
  tool error is the command's: browser runs only in a Dashboard pane.

## Adding to it

- A new verb belongs to its noun's parser (`board-cli.ts`, `session-cli.ts`,
  `project-cli.ts`), never to `dashboard-cli.ts`.
- A new verb is a row in `DASHBOARD_TOOLS` in `mcp-tools.ts` too, or a line in `COMMAND_ONLY`
  saying why it has no tool; `mcp-tools.test.ts` fails on one in neither.
- A new noun is a row in `NOUNS` and a line in `DASHBOARD_USAGE` in `dashboard-cli.ts`, a word of
  the feature that owns it in `FEATURES` ([features](../features/README.md)), a branch in
  `dashboard-cli-entry.ts`, and a program module beside its feature, like `board-program.ts`. The
  built file needs no packaging change: every `*-cli-entry.js` is unpacked.

## Open questions

- The `board` usage text still names its own command (`board list`); `dashboard board --help` says
  above it that the words after the noun are the same. The `pane` usage says `pane`, which is also
  what `node "$DASHBOARD_SESSION"` prints, since `session` is only its other name.
- The launcher needs `node` on PATH (command-decision-3). The card asked for Electron's own node;
  the fuse that allows it is off.
