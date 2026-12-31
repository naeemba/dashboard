# Workflow

How a change is made and shipped here: never touch the running app, a decision gets a module and a
test, and the build stamps its commit instead of every card bumping the version. Owns
`.gitattributes`, the CI and release workflows (the release notes and download links in
`scripts/release-notes.mjs`, tested beside it), `scripts/release.sh` (its decisions in
`scripts/release-checks.mjs`, tested beside it), the pre-commit hook (`.githooks/pre-commit`, turned
on by the `prepare` script; its decision in `scripts/pre-commit.mjs`, tested beside it, run by
`scripts/pre-commit-step.mjs`; workflow-rule-5), `scripts/version-unchanged.mjs`, CI's refusal of a
pull request that moves the version (tested beside it; `scripts/version-unchanged-step.mjs` is its
entry), `scripts/board-unchanged.mjs`, CI's refusal of a pull request that changes the board's files
(tested beside it; `scripts/board-unchanged-step.mjs` is its entry; workflow-rule-7), both
comparing with main's merge base (a maintenance branch's, for a pull request into one) from
`scripts/main-base.mjs`, the one place that finds it, for
`pnpm check` and `pnpm readme` too (tested beside it with a stacked pull request),
`scripts/command-bundles.mjs`, the refusal of a command bundle that requires electron, asked by CI
and `scripts/rebuild.sh` (tested beside it; `scripts/command-bundles-step.mjs` is its entry) and the
`/release` command (`.claude/commands/`, beside `/rebuild`), the pnpm setup and the build hooks, the
test run's temporary-folder guard and its eslint rule (`vitest.config.mts`,
`vitest.temporary-folder-guard.ts`, tested beside it, its count in
`vitest.temporary-folder-leftovers.ts`, tested beside it, and
`src/main/testing/temporary-folder.ts`), `src/main/testing/source-files.ts` (every non-test `.ts`
file under a folder, for the tests that read the source, and `codeOf`, the file without its
whole-line `//` comments, which `callsOf` counts in and every text scan reads through; tested beside
it, which fails a new scan reading raw text), `src/main/testing/key-handlers.ts` (the key handlers
and key reads the two key tests share), the running-app guard
(`src/main/workflow/running-app-guard.ts`, tested beside it, run by `board guard`;
workflow-decision-7), the package-manager guard (`src/main/workflow/package-manager-guard.ts`,
tested beside it, run by `board guard`; workflow-decision-9), the worktree guard
(`src/main/workflow/worktree-guard.ts`, tested beside it, run by `board guard`;
workflow-decision-10), the shared-tooling guard (`src/main/workflow/shared-tooling-guard.ts`, tested
beside it, run by `board guard --jobs --worker`, a worker's entry only; workflow-decision-16),
`src/main/workflow/guard-program.ts` (`board guard` itself: the guards in order and what they read
of the machine, `/proc` and `git worktree list`, tested beside it, and as `board guard --jobs` the
heavy-run guard of docs/jobs), `src/main/workflow/hook-answer.ts` (what the guards share, a
hand-written bash reader, workflow-decision-19, tested beside it; its line and word cutting lives in
`src/shared/shell/shell-words.ts`, which the chat's task rows read too),
`scripts/node-pty-built.mjs`, `scripts/node-pty-exec-bit.mjs` and `scripts/no-running-app.mjs` (its
rule in `scripts/running-app.mjs`, tested beside it), written in Node so the same hook runs on a
mac, Linux and Windows; `pnpm check` (its summary and reasons in `scripts/check.mjs` and its
coverage line in `scripts/coverage.mjs`, each tested beside it, run by `scripts/check-step.mjs`;
workflow-decision-13) and the markdown half of `pnpm lint`, run by `scripts/markdown-step.mjs`: the
width (`scripts/markdown-width.mjs`, tested beside it; workflow-decision-11), whose failure line
names `node scripts/markdown-step.mjs --fix <file>`, which refills each paragraph from its first
line over 100 columns on, code spans whole, and leaves code, headings, tables, URLs, HTML and each
list item's marker where they are, and leaves a paragraph as it was when its refill would render
differently (checked with `marked`); `pnpm lint --fix` runs it on every file. Then the docs ids
(`scripts/docs-ids.mjs`, tested beside it), which refuses a heading id that heads a second entry in
its file and an id left as `<feature>-<kind>-next`; `CLAUDE.md` carries each rule a check does not
hold in one line and points at its id here (workflow-decision-8).

`claude-md-audit.md` is the 2026-11-09 audit of every CLAUDE.md rule, global and this repo's: which
stay, which a tool or hook should carry, and the cards that moved them.

## Checks

The four in `CLAUDE.md`, or all four at once with `pnpm check`. It runs `pnpm test`,
`pnpm typecheck`, `pnpm lint` and `pnpm readme` in turn, writes everything they print to `check.log`
at the checkout's top (ignored as `*.log`), and prints one line each, the first five reasons under a
failed one, a coverage line and the log's path. The same summary opens `check.log`, so `head` on it
reads the summary, not vitest's preamble:

    test       FAIL  1 failed | 3831 passed | 1 skipped (3833)
        src/a.test.ts > outer > adds: AssertionError: expected 1 to be 2 // Object.is equality
    typecheck  pass  0 errors
    lint       FAIL  1 problem
        src/a.ts:1:7  error  'unused' is assigned a value but never used  no-unused-vars
    readme     pass  README.md follows the change
    coverage   3 changed files, 1 not fully tested
        src/a.ts  2 of 4 branches, 9 of 10 lines
    Full output: /…/dashboard/check.log

It exits non-zero when one failed. The reasons are vitest's `FAIL` lines with the error under each,
tsc's `error TS` lines, and eslint's and the markdown check's problems as `file:line`; a check that
died before printing any of them shows its error lines (`TypeError` too), without stack frames.
Past five it says how many more are in the log: there is no need to run a check again to see the
end of it.

`pnpm readme` (`scripts/readme-step.mjs`) is the README workflow's check asked before the push
(workflow-decision-20): `pullRequestReadmeRefusal` on the files the branch changes against main,
committed or not (`filesChangedAgainstMain`, the coverage line's list too), and the labels
`gh pr view` finds on its pull request, so a `readme-ok` label passes it here too. With a pull
request found, it asks, as CI does, only of the files its own commits change and its uncommitted
ones (`branchReadmeRefusal`), so a stacked branch is neither refused for its base's key nor passed
for its base's `README.md`. It fails with the message CI would print.

The coverage line counts the code under `src/` and `scripts/` that the branch changed against
main (its merge base with `origin/main`, else `main`, plus untracked files), tests aside, and lists
each one a test leaves partly unrun, or that no test runs. It rides on the check's own `pnpm test`
(`vitest.config.mts` turns coverage on when `CHECK_COVERAGE` names the files) and never fails the
check: a view has no test environment, so a view always reads `no test runs it`
(workflow-decision-13). A check that died before counting anything (a missing module, a broken
config) says `no test count`, `no error count` or `no problem count` instead of a count of 0, and
an eslint that died while the markdown check counted lines says `no eslint count, 3 markdown
problems`.

`pnpm lint` (`scripts/lint-step.mjs`) is eslint and, even when eslint fails, a line-width check of
every tracked markdown file but `CHANGELOG.md` and `.dashboard/`: no line over 100 characters, apart
from code blocks, headings, table rows, front matter and lines holding a URL
(workflow-decision-11). The pre-commit hook runs the same check on the staged
markdown. A file wraps at 80 or at 100; rewrap to the width around the change.

`pnpm test` runs in a temporary folder of its own: the guard points
`TMPDIR` (`TEMP` and `TMP` on Windows) at a fresh `vitest-…` folder before any test file starts, so
every `os.tmpdir()` (a test's, the code under test's, a git or node it spawns) lands inside it. Off
Windows that folder is in `/var/tmp`, not the inherited `TMPDIR`: a pane's own temporary folder is
54 bytes long, and the suite's sockets under it passed the 108-byte path limit and timed out. When
the run ends it removes that folder, and fails the run naming what was left in it by the name it was
made with, `dashboard-review- ×62`. A run stopped by Ctrl-C or a cancelled job removes it on exit
too. A test that needs a folder takes it from
`temporaryFolder(prefix)` in `src/main/testing/temporary-folder.ts`, which removes it after the test
file (workflow-rule-4). A leftover the code under test made is that code's bug, not the test's: it
would stay in a user's `/tmp` too, so fix the code rather than wrapping it. Node's own compile
caches are not counted. Before the guard, a test run left about 200 folders in `/tmp`, and on
2026-11-08 they filled its 16G and stopped every worker.

A test never sleeps to wait: it waits with `until(condition)` from `src/shared/testing/until.ts`
(`neverWithin` there watches for what must not happen, and lint refuses a sleep in a test file),
and a test that runs real git calls `useGitTestEnvironment()`, which gives it 60 s, not vitest's 5.
On Windows every test and hook gets 60 s.
Under vitest `electron` is a stub that does nothing, so no test starts the Electron download
(workflow-decision-15).

## The clean machine

The CI job `clean-machine` makes the `.deb` on Ubuntu 22.04, as the release does, installs it in a
container with Node and no Claude, and uses it by keys, as a new person would.
`scripts/clean-machine/`:

| File | What it is |
|---|---|
| `run.sh` | Builds the machine from the newest `.deb` in `out/`, and runs it once for each version of ACP, side by side |
| `Dockerfile` | The machine. What the app needs beyond a desktop has to come with its package |
| `opencode` | The [stand-in agent](../agents/README.md#tests-and-the-stand-in-agent), under the name of an agent the app has a recipe for |
| `drive.mjs` | The steps, over Chromium's DevTools port |

The steps: the welcome screen, a chat with main, a write outside the project that the sandbox
refuses, a worker in a worktree of its own, a chat with the manager, a quit, and a reopen where main
and the worker are back, the worker's report arrives and the chat goes on. After each no program of
Claude's may run. At the end `~/.claude` and `~/.claude.json` may not exist, and no runner is left.
A run that fails leaves pictures and the window's text in `out/clean-machine/`, an artifact in CI.

By hand it needs Docker, and `dpkg` and `fakeroot` for the `.deb`:

    pnpm run make --targets deb && scripts/clean-machine/run.sh

A `.deb` made on a system with a newer glibc than Debian 12's does not start there: its `pty.node`
asks for the newer one. The stand-in proves the app, not a real agent: OpenCode and Claude were run
by hand ([recipes](../agents/README.md#recipes)).

## Screenshots

A card that changes what the app shows puts pictures of it in the pull request's body, under the
default theme and Catppuccin Mocha. One command takes them from a demo instance, never the running
app (workflow-rule-1), and pushes them to the orphan branch `screenshots/<name>`:

    node scripts/performance/screenshot.mjs shots/<state>.png <key> ... --push <card's branch>

It prints the image lines to paste. Each run picks its own DevTools ports and compositor, so
workers in several worktrees take screenshots at the same time. Its options and what it starts and
stops are in [performance](../performance/README.md#a-pull-requests-screenshots).

## Branches and versions

- `main` carries v3. All new work lands there, and its alphas and betas are tags on it. There is no
  v3 branch.
- `2.x` is a maintenance branch cut from `v2.86.0`. It takes only fixes copied from `main`, and is
  never merged back.

| On | Bump | Makes | GitHub |
|---|---|---|---|
| `main` at 2.86.0 | `alpha` | `v3.0.0-alpha.1`, then `alpha.2` and on | pre-release |
| `main` at an alpha | `beta` | `v3.0.0-beta.1`, then `beta.2` and on | pre-release |
| `main` at either | `major` | `v3.0.0` | latest |
| `main` at 3.0.0 | `minor`, `patch` | `v3.1.0`, `v3.0.1` | latest |
| `2.x` | `patch` | `v2.86.1`, `v2.86.2` and on | latest until 3.0.0 is out |

Any other pairing is refused with the reason (`nextVersion` in `scripts/release-checks.mjs`,
workflow-decision-21): a patch from `main` while it is at an alpha would release 3.0.0.

### Copy a fix from main to 2.x

Once the fix's pull request is merged into `main`, copy its merge commit onto a branch of `2.x`, in
a worktree so the checkout stays on `main`:

    git fetch origin
    git worktree add -b <fix>-2.x ../dashboard-<fix>-2.x origin/2.x
    cd ../dashboard-<fix>-2.x && pnpm install
    git cherry-pick -x -m 1 <the merge commit on main>
    git push -u origin <fix>-2.x
    gh pr create --base 2.x

`-m 1` copies the whole pull request as one commit, and `-x` names the commit it came from. CI runs
as on a pull request into `main`, comparing the version and the board with `2.x`. One that merged
`main` in is refused for the merge itself (`mergedMainRefusal` in `scripts/main-base.mjs`), whatever
its version and board say: it would bring all of v3 along.

## How to release

    scripts/release.sh alpha        # or beta, major, minor or patch; /release alpha runs the same

Run it on main, or on `2.x` for a patch of it, clean and equal to its copy on origin; it refuses
otherwise and says which. A release from `2.x` is published but not installed on this machine, which
may run a newer build from main: an install takes it from its update check. It stops
too when a pull request merged since the last release tag, an alpha's or beta's included, changed a
key or action, a setting, a screen or manager tab, the help dialog, a command verb or MCP tool, or
the install, and nothing in that range touched `README.md`: it lists those pull requests and what
made each one user-facing.
Update the README in a pull request, or run `scripts/release.sh <bump> --readme-ok` to say it needs
nothing (workflow-decision-18). The README workflow asks the same of each pull request, on the
files its own commits change, those on neither main nor its base branch, merges left out
(`filesCommittedOnlyOnHead`) and still changed against main and its base branch, so a stacked one
answers for its own files, not its stack's, and a change a later commit put back does not count. The
README is written before the merge: add the `readme-ok` label to one that needs none
(workflow-decision-20). It waits while CI is still running on that commit, and stops as soon as a
run has failed. CI never runs on a release's own commit, so right after one it asks about the commit
before it: a beta found good is released unchanged with `major`. It dispatches Release with the
bump, watches the run, and once the release is
published stops if an app is running out of this checkout (`scripts/no-running-app.mjs`, before
anything there is rewritten), then pulls main, runs `pnpm install --frozen-lockfile`, the three
checks and `scripts/rebuild.sh`, which stops unless the installed `app.asar` carries the new
`<version>+<commit>` stamp and has its `app.asar.unpacked` beside it, and prints the version, the
release URL and that the running app still runs the build before it: the agent asks the person,
naming the workers and jobs a restart ends, and runs `dashboard app restart` only on their yes
(updates-decision-2). A leg GitHub gave no runner (cancelled with no step run, as the macOS leg was
in four releases to 2026-12-03) does not hold the release back: the publish job publishes without
it, its download line says "coming shortly", and release.sh installs and names the leg still
retrying. The Release retry workflow re-runs such a leg every few minutes until a runner takes it,
capped by the repository variables `RELEASE_RETRY_ATTEMPTS` (10) and `RELEASE_RETRY_HOURS` (6), and
the re-run uploads its files and rewrites the download list (workflow-decision-17). A mac's update
check finds the release only once its zip is there; Linux and Windows update at once. Any other
failed leg stops it with the leg's name and leaves the release a draft; re-run the failed jobs in
the Actions tab, then `scripts/release.sh --resume <run id>` watches that run and installs it; a
resume expects `origin/main` to be ahead by the release commit the run pushed and fast-forwards to
it. It polls the run rather than trusting `gh run watch`, retries every GitHub read, and every stop
prints `Stopped:` with what to run next (workflow-decision-6). Release → Run workflow in the Actions
tab still works by hand; the install afterwards is then yours.

The notes open with "What's new": the titles of the board cards (subtasks left out) that are in
`Done` now and were not at the last release tag, read from `.dashboard/board/` in either card format
(board-decision-11). GitHub's pull request list follows. The workflow writes them, so they are the
same whichever way the run was started (workflow-decision-5).

An alpha's or beta's notes start from the release before it, of either kind; a stable release's
start from the last stable one, so 3.0.0's cover every alpha and beta. A `2.x` patch has no "What's
new", since the board is on main: its notes are GitHub's list of the pull requests into `2.x`.

## Scenarios

- Given the `.deb` without `bubblewrap` in its dependencies, or a launch that writes a skill with no
  `~/.claude`, when CI runs, then `clean-machine` fails and names it.

- Given a code change is done, when the checks pass, then the installed app is left running and the
  change is reported as needing a rebuild.
- Given a rule with branches, when it is written, then it lives in its own module beside a
  `.test.ts`.
- Given a card's pull request, when it merges, then `package.json` `version` has not moved in it,
  and the build it makes shows the merged commit.
- Given a pull request whose diff against main's merge base, stacked or not, changes a file under
  `.dashboard/board/` or the old `.dashboard/board.json`, when CI runs, then it fails naming the
  files and giving the `git restore` from the merge-base that leaves the branch with no board
  change; `.dashboard/CLAUDE.md` and `README.md` go through.
- Given a fresh checkout on Windows, when `pnpm start`, `pnpm run package` or `pnpm run make` runs,
  then node-pty's prebuilt binary is copied into `build/Release`, nothing is compiled, and the
  package carries conpty and winpty beside `pty.node`.
- Given a pull request, when CI runs, then `windows-latest` installs, type-checks, runs the tests
  and makes the Squirrel installer without publishing it, and a test that needs POSIX paths, file
  modes, unix sockets or a half-open socket is skipped there with its reason beside it.
- Given a pull request whose build has a `*-cli-entry.js` command bundle requiring electron, when
  CI runs, then the Ubuntu job (after `pnpm run package`) and the Windows job (after the make) fail
  naming the bundle; so does `scripts/rebuild.sh`, before it installs.
- Given a pull request that changes a key or action, a setting, a screen or manager tab, the help
  dialog, a command verb or MCP tool, or the install, and not `README.md`, when the README workflow
  runs, then it fails naming what made it user-facing; with the `readme-ok` label it passes. So
  does `pnpm readme`, and the `readme` line of `pnpm check`, before the push.
- Given `pnpm install` in a checkout, when a commit stages a `.ts` or `.js` file that eslint or tsc
  refuses, then the commit is refused with their errors; a commit staging only `.dashboard/` or docs
  goes through without running either, with or without `node_modules`.
- Given a checkout with no `node_modules`, when a commit stages code or the type or lint settings,
  then it is refused and says to run `pnpm install`.
- Given Release → Run workflow on main with a bump, when it runs, then `package.json` and a new
  `CHANGELOG.md` section (GitHub's generated notes since the last release) are committed to main and
  tagged `vX.Y.Z`, Linux, Windows and macOS (Apple silicon) each build and upload to a draft
  release, and the release is published with one download line per platform and a link to
  README.md's unsigned first-launch steps. Started from any branch but main and a maintenance
  branch, it fails and says so.
- Given main at 2.86.0, when Release runs with `alpha`, again with `alpha`, then `beta`, then
  `major`, then it tags `v3.0.0-alpha.1`, `v3.0.0-alpha.2`, `v3.0.0-beta.1` and `v3.0.0` on main,
  the first three as pre-releases that are never GitHub's latest.
- Given Release runs on `2.x` with `patch`, when it publishes, then the bump and the changelog are
  committed to `2.x`, main is untouched, and `v2.86.1` is GitHub's latest unless a higher version
  (3.0.0) already is.
- Given a late leg of `v2.86.1` that builds after 3.0.0 is out, when its publish job runs again,
  then 3.0.0 stays GitHub's latest.
- Given main at 3.0.0-alpha.3, when `scripts/release.sh patch` runs, then it stops before
  dispatching; so do a minor or patch from main while `2.x` holds that line, and any bump but
  `patch` on `2.x`.
- Given `scripts/release.sh patch` on `2.x`, when its run publishes, then it prints the release and
  installs nothing.
- Given a pull request into `2.x` after `v2.86.1`, when CI runs, then its version and board are
  compared with `2.x`'s, so an unmoved version passes; one that merged main in is refused, also
  once its version and board are put back.
- Given main at `v3.0.0-beta.1`'s own commit, when `scripts/release.sh major` runs, then it asks for
  CI on the commit before it.
- Given a key added after `v3.0.0-beta.1` with `README.md` last changed before it, when
  `scripts/release.sh major` runs, then it stops before dispatching and lists that pull request.
- Given a Linux release build, when the rpm is made, then rpmbuild strips nothing, so the bundled
  Claude binary is byte for byte the SDK's and `--version` answers as Claude Code, not as bare Bun.
  The .deb never strips.
- Given `scripts/release.sh <bump>` on a branch other than main or a maintenance branch, with
  uncommitted changes, behind or ahead of `origin/main`, or with no CI run on that commit or one
  that failed, when it runs, then it stops before dispatching and says which.
- Given `scripts/release.sh <bump>` with a merged pull request since the last tag that changed
  `src/shared/keys/actions.ts` and no change to `README.md` since that tag, when it runs, then it
  stops before dispatching, lists that pull request with "a key or action", and names
  `--readme-ok`; with `--readme-ok` it goes on.
- Given `scripts/release.sh <bump>` while CI is still running on that commit, when it runs, then it
  says it is waiting, polls every 15 seconds until every run has finished, and dispatches only if
  all are green.
- Given `scripts/release.sh <bump>` whose run publishes, when it finishes, then main is
  fast-forwarded, the checks have passed, the installed `app.asar` carries `<version>+<commit>`, and
  the running app is still running.
- Given `scripts/release.sh <bump>` whose run publishes while an app runs out of this checkout, when
  it reaches the install, then it stops before fast-forwarding main or running `pnpm install`, the
  checkout is unchanged, and the last line names `--resume <run id>`.
- Given `scripts/release.sh --resume <run id>` on a run with a failed job, when it runs, then it
  names the failed jobs, installs nothing, and the release stays a draft.
- Given a Release run whose only failure is a leg GitHub gave no runner (cancelled with no step
  run), when the publish job runs, then the release is published, that platform's download line says
  "coming shortly", and `scripts/release.sh` installs it and names the leg still retrying.
- Given a finished Release run whose only failures are legs GitHub gave no runner, when Release
  retry runs, then it waits five minutes and re-runs the failed jobs, again after each attempt that
  ends the same way, until the legs build, the run reaches `RELEASE_RETRY_ATTEMPTS` attempts or is
  `RELEASE_RETRY_HOURS` old, or a job other than a runnerless build leg fails; each attempt and
  the stop are annotations on its run.
- Given a late leg's re-run builds, when its publish job runs again, then its files are in the
  published release and the download list links them.
- Given `scripts/release.sh --resume <run id>` on a clean main that `origin/main` is ahead of by the
  run's release commit, when it runs, then it watches the run and fast-forwards main to install it.
  With a commit `origin/main` lacks, or uncommitted changes, it stops and says which.
- Given a GitHub read fails with `failed to get run: ... EOF` while the run is still going, when
  `scripts/release.sh` is waiting on it, then it tries the read again and keeps waiting; a run that
  finishes green is installed.
- Given GitHub stays unreachable through four tries of a read, when `scripts/release.sh` needs it,
  then it stops with `Stopped:`, says the run may still be going and names the `--resume <run id>`
  to try.
- Given any step of `scripts/release.sh` fails, a check after the release is published included,
  when it exits, then the last line is `Stopped:` and says where things stand: nothing dispatched,
  the run may still be going (or the id is wrong), the run finished but reading its release failed,
  or the release is out and `--resume <run id>` finishes the install.
- Given cards that reached `Done` since the last release tag, when Release writes the notes, then a
  "What's new" list of their titles comes before GitHub's pull request list, in the release body and
  the `CHANGELOG.md` section alike.
- Given a build leg, when it checks out the tag, then it fetches the whole history and stops if the
  clone is shallow, so the changelog bundled from `git log` lists every merge.
- Given a build leg fails, when the publish job runs, then the release stays a draft and the run
  names the leg; re-running the failed jobs finishes it. A prepare job that failed after its push
  re-runs the same way, skipping the commit.
- Given a second Run workflow while one is running, when it starts after the first finishes, then it
  works out the version the first one released and fails before committing, saying to dispatch
  again.
- Given a pushed pre-release tag (`v2.42.0-rc.1`) on a commit whose `package.json` says that
  version, when the workflow runs, then it builds and publishes a pre-release the same way and
  commits nothing to main.
- Given a checkout installed before a dependency was added, when `scripts/rebuild.sh` runs, on any
  of the three platforms, then it runs `pnpm install --frozen-lockfile` before packaging and the
  build carries the new dependency. With a lockfile out of date it stops with pnpm's message and the
  installed build is untouched; with an app running out of the checkout it stops before installing.
- Given an app running out of this checkout, on any of the three platforms, when `pnpm run package`
  runs, then it stops before deleting the files that app is executing.
- Given an agent in any Claude session the board guard reaches, when it runs `pkill -f Dashboard`,
  `killall node` while the app's pane host runs, `kill` of the running app's pid or group,
  `osascript -e 'quit app "Dashboard"'`, `open -a Dashboard`, an `rm`/`cp` over
  `~/.local/opt/dashboard` or the Squirrel install `%LOCALAPPDATA%\Dashboard`, or on Windows
  `taskkill /IM Dashboard.exe` or `Stop-Process -Name Dashboard`, then the call is refused with a
  message saying to report that a rebuild is needed; `scripts/rebuild.sh`, `scripts/release.sh`,
  `rm -rf out .vite`, `pkill -f vitest`, a kill that hits only a copy started on a
  `--user-data-dir` of its own (the performance demo: `pgrep -f user-data-dir=/tmp/qd | xargs
  kill`) and a commit message naming any of these go through (`running-app-guard.test.ts`). From
  a pane of a copy, the installed app's processes on the default folder are still refused.
- Given an agent in any Claude session the board guard reaches, in a project whose lockfile is
  `pnpm-lock.yaml`, when it runs `npm install`, `npm ci` or `yarn add`, then the call is refused
  naming the lockfile and saying to install with pnpm; `pnpm install`, `npm test`, `bun test`,
  `npm version --no-git-tag-version`, `npx`, `npm i -g x`, `pnpm dlx x`, and a commit message naming
  `npm install` go through; in a monorepo package with its own lockfile, that one names the manager,
  also when a `cd` earlier in the line moved there (`cd storefront && pnpm install`); outside a
  repository nothing is refused (`package-manager-guard.test.ts`).
- Given an agent in any Claude session the board guard reaches, when it runs `git worktree remove`
  of the folder it runs in (`.`, `"$PWD"`, its path, `cd .. && git worktree remove <name>`), or an
  Edit or Write of a file in another worktree of its repository, the main checkout included, then
  the call is refused saying why; removing another worktree, a file outside the repository and a
  commit message naming the command go through (`worktree-guard.test.ts`). When an agent is at
  work in that worktree, the edit's refusal names its pane and says to hand it the change with
  `pane send`, from the app's answer to `pane held <worktree>`: the holding pane's id, idle or
  not, never told to release it, which loses its context and lets no edit through (`worktreeHeld`;
  `guard-program.test.ts`, `session-requests.test.ts`).
- Given a worker, terminal or screen, when it edits, writes, `sed -i`s, redirects, tees, copies,
  moves or removes a file in `~/.claude` or in a folder a link there points at, then the call
  is refused saying to ask its main; a read, its own project's memory folder and its own worktree go
  through, and main is never refused (`shared-tooling-guard.test.ts`).
- Given an agent of a session the app started, when it runs a whole `pnpm test`, `pnpm check`,
  `tsc` or `eslint .`, then the call is refused with the `job run` line that queues it
  (docs/jobs); `pnpm test src/a.test.ts`, `vitest --watch` and `tsc --version` run
  (`heavy-runs.test.ts`).
- Given any guard's refusal, when the hook prints it, then `guard-program.ts` records it in the
  friction log under the guard's kind, from the hook's own process (docs/friction).
- Given a test that makes a temporary folder and never removes it, when `pnpm test` ends, then the
  run fails naming the folder's prefix and count, and nothing it made is left in `/tmp`.
- Given a clean `pnpm test`, when it ends, then `/tmp` holds the same `dashboard-*`, `create-task-*`
  and `board-files-*` folders it held before.
- Given two branches cut after #167 that each append a line to the same `docs/**/history.md`, when
  one merges the other, then both lines are kept and git reports no conflict. A branch cut
  before #167 still conflicts once, on the merge that brings `.gitattributes` in.
