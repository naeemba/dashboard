# Workflow: history

One line per merged change: date and why.

- 2026-09-05 #6 — Run the checks in CI
- 2026-11-02 #167 — Merge `docs/**/history.md` with the union driver (workflow-decision-2)
- 2026-11-02 #168 — Stamp the build's commit in its version; cards stop bumping package.json
- 2026-11-02 #191 — Build hooks in Node and a Windows-aware forge.config, so the app starts and
  packages on Windows
- 2026-11-02 #197 — Run the checks and the Squirrel make on windows-latest in CI
- 2026-11-03 #201 — Install with pnpm and the hoisted linker, so worktrees share one copy of
  node_modules (workflow-decision-3)
- 2026-11-06 #221 — Build and publish releases for Linux, Windows and macOS from GitHub Actions
  (workflow-decision-4)
- 2026-11-07 #231 — One command to cut a release: scripts/release.sh and /release, with a What's new
  list from the board (workflow-decision-5)
- 2026-11-08 #238 — release.sh polls the run and retries GitHub reads, every failure says Stopped:,
  and --resume accepts the release commit (workflow-decision-6)
- 2026-11-08 #244 — Tests run in a temporary folder of their own and fail on leftovers, after their
  folders filled /tmp
- 2026-11-09 #277 — CI fails a pull request that moves package.json version (workflow-rule-3)
- 2026-11-09 #281 — A hook refuses quitting, killing or replacing the running app
  (workflow-decision-7)
- 2026-11-09 #285 — CLAUDE.md drops the rules a test, lint or CI step holds; eslint's keep one line
  each (workflow-decision-8)
- 2026-11-16 #293 — A pre-commit hook runs eslint on staged code and the typecheck; tests that touch
  paths pass on Windows (workflow-rule-5, workflow-rule-6)
- 2026-11-17 #320 — A hook refuses removing the session's own worktree and editing another one
  (workflow-decision-10)
- 2026-11-17 — A hook refuses npm, yarn or bun in a pnpm project, and the other ways round
  (workflow-decision-9)
- 2026-11-18 #328 — CI refuses a pull request that changes the board's files; pre-commit refuses
  code without node_modules; release.sh waits for CI (workflow-rule-7, workflow-rule-5,
  workflow-decision-6)
- 2026-11-18 #331 — rebuild.sh runs pnpm install --frozen-lockfile before packaging, after a
  checkout installed before #156 failed to resolve yaml
- 2026-11-18 #333 — release.sh checks for an app running out of the checkout before it fast-forwards
  main and installs, not only in rebuild.sh after both
- 2026-11-19 — `pnpm check` runs the three checks into `check.log` and prints a line each;
  `pnpm lint` holds markdown to 100 columns, and the docs are rewrapped to it (workflow-decision-11)
- 2026-11-20 — `board guard` refuses a test command while another test run is going in the same
  worktree, after three parallel vitest runs in one new-crm worktree filled the machine's memory
  (workflow-decision-12)
- 2026-11-24 — `pnpm check` prints the first reasons under a failed check and a coverage line for
  the code changed against main, after workers grepped `check.log` for why and four review findings
  were new branches with no test (workflow-decision-13)
- 2026-11-24 — the package-manager guard follows a `cd` earlier in the line, after new-crm's
  `cd storefront && pnpm install` was refused by the root's npm lockfile four times
  (workflow-decision-9)
- 2026-11-24 — `pnpm lint` refuses a duplicate docs heading id and a leftover `-next` id, since a
  worker writes a new id as `-next` and numbers it at the last merge of main, and nothing stopped
  one that skipped that, or two cards that numbered from the same main, from merging
- 2026-11-24 — the worktree and test-run guards walk a line's `cd`s through the package-manager
  guard's walk, so a test run after `( cd x && … )` is judged where the line's shell is and
  `cd -P <dir>` moves to `<dir>`, not `-P`; and a Git Bash `cd /c/work` is read as `C:\work` on
  Windows, where it had found no lockfile and refused nothing (workflow-decision-10,
  workflow-decision-12)
- 2026-11-24 — the running-app guard covers Windows: it refuses an `rm`, `Remove-Item` or `rd`
  over the Squirrel install `%LOCALAPPDATA%\Dashboard`, and a `taskkill /IM` or `Stop-Process`
  naming the app's images, judged inside `powershell -Command` and `cmd /c` too; before, each went
  through and deleted or killed the installed app mid-turn (workflow-decision-7, issue #326)
- 2026-11-25 — The test-run guard and `pane send` read a `powershell -Command`, `pwsh -c` or
  `cmd /c` body as the running-app guard does: `pwsh -c "pnpm test"` started a second test run, and
  `powershell -Command claude` started a worker with none of the app's settings (issue #365)
- 2026-11-25 — `posixPathsOnly` is one import from `src/main/testing/`, not a copy in each of 14
  test files, after #370 added a POSIX-path test without it; `check.log` opens with the summary,
  since `head check.log` showed only vitest's preamble; `vitest.config.mts`, so Vite stops warning
  that the config is ESM loaded as CommonJS (workflow-rule-6)
- 2026-11-26 — A pane's full test, build or typecheck run waits in `board guard` while another
  runs on the machine, and workers rerun only the failed files to tell a failure from load, after
  whole suites timed out at a load of 22-50 with several panes at once (workflow-decision-14)
- 2026-11-26 — The nine bare `it.skipIf(win32)` tests #375 named, and a tenth in
  `create-task-install.test.ts`, take a name from `windows-skips.ts`, new
  `posixCommandsOnly` and `halfOpenSocketsOnly` among them, so each skip says why in its name
  rather than a comment the next copy drops (workflow-rule-6)
- 2026-11-26 — The running-app guard matches `/Applications/Dashboard.app` in any case: a mac's
  disk ignores case by default, so `rm -rf /applications/dashboard.app` deleted the installed
  build and the guard let it through (workflow-rule-1)
- 2026-11-26 — The five suites that skipped Windows with a bare `describe.skipIf` take a named
  suite-level skip from `windows-skips.ts` instead (`posixCommandsSuite`, `socketFilesSuite`,
  `screenHostSuite`): four said nowhere why they skipped (workflow-rule-6)
- 2026-11-26 — The 45 tests that skipped Windows for their POSIX path literals build their paths
  with `path.resolve` and `path.join` and run there; `posixPathsOnly` is gone. Run with Windows
  paths, they showed `ranInProject` taking `/` as the only separator, so on Windows no folder under
  a project counted as in it (workflow-rule-6)
- 2026-11-29 — The tests that pin calls and scan the source read it through one `codeOf`, without
  its whole-line comments: a comment in main.ts naming `dropPane(` failed bypasses.test.ts as a new
  caller, and a real call swapped for a comment naming it kept the count (actions-rule-1)
- 2026-11-29 — `board guard`'s runner and `hook-answer.ts` moved from `src/main/board/` to
  `src/main/workflow/guard-program.ts` and `hook-answer.ts`, beside the guards they run: a sixth
  guard or a mac's process reader meant editing the board program, and nobody looking for the
  guard wiring in `src/main/workflow/` found it
- 2026-11-29 — Tests that failed only under load wait on what they wait for: `electron` is a stub
  under vitest, so no worker downloads it at import; sleeps are `until`; a real-git test gets its
  time from `useGitTestEnvironment` (workflow-decision-15)
- 2026-11-29 — Three branches left in `main.ts` move into tested modules (workflow-rule-2):
  `capMoved` in shared settings, whose test fails on a new `workers` field it skips;
  `projectsToFollow` beside the pull-request sweep, so a manager report still reaches every project;
  and `paneAttacher` in `ship/attach-pane.ts`, refusing a project closed mid-ship
- 2026-11-30 — The heavy-run wait and the one-test-run-per-worktree refusal are deleted for the
  job queue, which the guard sends a heavy run to (workflow-decision-12 and workflow-decision-14
  superseded by jobs-decision-1)
- 2026-12-01 — The test run's temporary folder moves to `/var/tmp` off Windows: under a pane's own
  temporary folder, five socket test files timed out on the 108-byte socket path limit
- 2026-12-01 — The package is staged under out/, not the system temp folder: under a pane's
  TMPDIR in ~/.cache, asar unpacked nothing; rebuild.sh refuses a build without app.asar.unpacked
- 2026-12-02 — A worker is refused writes to ~/.claude and the folders its links point
  at: one that edited the review loop for a minute had every project's loop run its edit
  (workflow-decision-16)
- 2026-12-03 — The shell write reader sees through `time`, `stdbuf`, `xargs` and `find -exec` or
  `-delete`, and closes a heredoc at a quoted or dashed word, and a memory folder linked elsewhere
  is refused: each let a write the guard is for get through (workflow-decision-16)
- 2026-12-03 — release.sh re-runs once a first attempt failed only by a leg GitHub gave no runner:
  the last three releases each stopped on a macOS leg cancelled with no step run, and each passed
  when re-run by hand (workflow-decision-6)
- 2026-12-03 — a release publishes without a leg GitHub gave no runner, and Release retry re-runs
  that leg until it builds, capped: the macOS leg of four releases in a row got no runner and held
  Linux and Windows back as a draft (workflow-decision-17)
- 2026-12-04 — the shell guards read a quoted `--target-directory="…"` or `-t"…"` folder of a `cp`,
  `install` or `ln`: its opening quote was kept, so `cp a --target-directory="$HOME/.claude"` was
  read as a folder under the working one and went through (workflow-decision-16)
- 2026-12-04 — every guard reads the commands nested in one through one reader
  (`nestedCommands`): the running-app guard let `find /tmp -exec pkill -f Dashboard \;` through and
  the heavy-run guard `find . -exec pnpm test \;`, as each kept its own `sh -c`, `xargs` and `find`
  rules. The shell guards also take a word's quotes off mid-word (`rm ~/.cl'aude'/x` went through)
  and read `mv -t`/`--target-directory` (workflow-decision-7, workflow-decision-16)
- 2026-12-04 — every guard reads a quoted verb (`"rm" ~/.claude/x` and `"claude"` went through) and
  takes off a `\` that escapes (`rm ~/.cl\aude/settings.json` went through), with a Windows shell's
  body read with `/` for `\`, so its `C:\` paths stay whole (workflow-decision-16). The
  running-app guard reads a `pgrep` behind any wrapper: `kill $(command pgrep -f node)` went through
  (workflow-decision-7), and one opening a subshell: `(pgrep -f Dashboard | xargs kill -9)` went
  through. A command's words are cut at whitespace outside quotes and escapes only, so
  `rm ~/.claude\ x/y` is no write to `~/.claude`
- 2026-12-04 — every guard takes a line continuation out as bash does: `rm -rf \` then
  `~/.claude/workflows/old.js` on the next line went through (workflow-decision-16). A command's
  pipelines and its words are cut by one reader of escapes and quotes. A continuation standing as a
  word of its own is no word (`npx \` then `  vitest run` went through), and a `#` after an escaped
  space starts no comment (`echo issue\ #42; pnpm test` went through), while one after a
  continuation and a space does: a quote in that comment hid `pnpm test` on the next line
- 2026-12-04 — release.sh stops a bump when a pull request since the last tag changed a key, a
  setting, a screen, a command verb or the install and README.md did not change, until the README
  is updated or `--readme-ok` says it needs nothing: 2.64 to 2.67 shipped the Queues and Feedback
  tabs and new commands with a README a week old (workflow-decision-18)
- 2026-12-04 — the running-app guard lets a worker end its own demo instance: a process on a
  `--user-data-dir` other than the app's own, or a host whose socket is in one, is a copy's, never
  the app's. `pgrep -f "user-data-dir=/tmp/qd" | xargs -r kill` and `kill` of the demo's pid were
  refused
- 2026-12-06 — the shell guards cut words at space, tab and newline only and read `$'…'` past
  its `\'`, so `echo hi<form feed>#; rm ~/.claude/x` and `echo $'\'' ; rm ~/.claude/x` are refused;
  a bash parser was timed and left out (workflow-decision-19)
- 2026-12-06 — a `powershell -Command`, `pwsh -c` or `cmd /c` body is dequoted as bash hands it
  on before its `\` turn to `/`, so `powershell -Command "rm \"$HOME\.claude\x\""` is refused; the
  `sh -c` cases of the same issue were already read right
- 2026-12-06 — the words before a verb are cut at blanks outside quotes, as `wordsOf` cuts them,
  so a wrapper's quoted value with a space (`env A="x y" rm ~/.claude/x`,
  `sudo -u "a b" rm ~/.claude/x`) no longer hides the verb behind it
- 2026-12-06 — a `find`'s `-delete`, `-fprint` and the end of its `-exec`, and the running-app
  guard's `open -a`, `osascript` and `systemctl` checks, read the words bash hands the verb, and
  not only the line: `find ~/.claude $'-delete'`, `find ~/.claude -exec rm -rf {} $';'` and
  `open -a $'Dashboard'` went through, and so did `rm -rf ~/.local/opt/dash''board`
- 2026-12-06 — a `>` or `tee` into the installed app or a `cgroup.procs`, and the `-c` of a
  `pwsh`, `powershell` or `cmd`, read the words bash hands them, and not only the line: a quoted
  spelling of the app's folder or the cgroup file went through, and `pwsh $'-c' '…'` hid its body
  from every guard
- 2026-12-06 — the shell guards read the Windows home folder (`$USERPROFILE`, `$env:USERPROFILE`,
  `%USERPROFILE%`) as `~`, and PowerShell's and cmd's removals and moves (`Remove-Item`, `ri`, `rd`,
  `del`, `Move-Item`, `ren`…) as `rm` and `mv` (one list with the running-app guard's), so
  `pwsh -c 'Remove-Item -Recurse $env:USERPROFILE\.claude\rules'` and
  `cmd //c "rd /s /q %USERPROFILE%\.claude\rules"` are refused like `rm -rf ~/.claude/rules`
- 2026-12-06 — the shell guards read PowerShell's braced `${env:USERPROFILE}` as `~`, PowerShell's
  and cmd's writers (`Set-Content`, `Add-Content`, `Out-File`, `New-Item`, `md`) as `touch`, and
  the destination of `Copy-Item`, `copy`, `xcopy` and `robocopy` (one copy list with the
  running-app guard's), so `pwsh -c 'Copy-Item evil.md $env:USERPROFILE\.claude\rules\'` is refused
  like `cp evil.md ~/.claude/rules/`
- 2026-12-06 — the shell guards read a PowerShell flag's colon-bound value as a path
  (`Remove-Item -Path:$env:USERPROFILE\.claude\rules`), and every operand of a Windows copy after
  the first (all of them when a `-Path` names the source), so a `-Filter *.md` or a `/evil` before
  the destination no longer hides it
- 2026-12-06 — the shell guards read `-Destination: X` (a colon, then a space) as the copy's
  destination, and a `New-Item`'s `-Name` joined to its `-Path`, so
  `New-Item -Path $env:USERPROFILE -Name .claude\rules\evil.md` is refused
- 2026-12-06 — the shell guards read a Windows program's `.exe` in any case, so
  `C:/Windows/System32/CMD.EXE //c rd /s ~/.claude` is read as the `rd` it runs and
  `TASKKILL.EXE /IM Dashboard.exe` is refused as a kill of the running app
- 2026-12-07 — CI fails a pull request with a user-facing change and no README edit (the
  `readme-ok` label skips it) and a command bundle requiring electron, because both stopped a
  release after the merge (workflow-decision-20)
- 2026-12-07 — One command takes a pull request's screenshots: stages and launches the demo apart
  from the running app, never shows What's new, shoots both themes, pushes, tears down only what
  it started
- 2026-12-07 — The markdown width check rewraps: `node scripts/markdown-step.mjs --fix <file>`,
  named in each long line it prints, refills the paragraph to 100 columns with code spans whole,
  after a worker hand-wrapped one line into the next for four commits in a row
- 2026-12-08 — `pnpm check` runs CI's README check too (`pnpm readme`), and the work-card skill
  says a change to what a person runs or sees updates README.md in the same pull request, after
  six pull requests in a row failed the README workflow and each cost a CI run and a round trip
- 2026-12-09 — an edit refused in another worktree names the agent at work there, asked of the app
  as `pane held`, and says to hand it the change with `pane send`, after a main told yes to a
  one-line change on a worker's pull request tried the edit itself and was told only to stay in its
  own worktree
- 2026-12-15 — `sideEffectsCache: false` in `pnpm-workspace.yaml`, after pnpm restored a cached
  node-pty build lacking the exec bit and the v2.75.0 release here failed `spawn-helper.test.ts`
- 2026-12-15 — node-pty's spawn-helpers get their exec bit back after every install, from a root
  `postinstall`: an install on top of another reset them to 0644, and v2.75.1 failed
  `spawn-helper.test.ts` with the side-effects cache already off
- 2026-12-18 — After `scripts/rebuild.sh` or `scripts/release.sh` the agent asks the person before
  restarting the app, listing the workers and jobs it would end, and restarts it only on a yes with
  `dashboard app restart`: 2.78.0's install restarted the app under working agents (workflow-rule-1)
- 2026-12-19 — The bash reader's cutting of a line into commands and words (`simpleCommands`,
  `wordsOf`, `cutOutsideQuotes`, `dequoted`) moved from `hook-answer.ts` to
  `src/shared/shell/shell-words.ts`, so the chat's task rows name a command with the guards' reader
  instead of a weaker copy of it
- 2026-12-19 — CI's board, version and README checks compare a pull request with main's merge base,
  not its own base: a stacked pull request (#654 on #653's branch) failed on main's newer card
  files, carried in by its merge of main (workflow-rule-7, workflow-rule-3)
- 2026-12-19 — The screenshot script types text, waits and lays the window out narrower
  (`--type`, `--wait`, `--width`): with keys alone the demo's main never started a task, and
  every shot was 1920 wide
- 2026-12-19 — The release notes read the board's cards at the last tag in JSON and Markdown alike,
  with the app's own reader, in a read-only release job with no token, since it runs packages: the
  board's move to Markdown would otherwise list every Done card as new (board-decision-11)
- 2026-12-20 — The six tests and one suite still skipping Windows with a bare `skipIf` take a
  name from `windows-skips.ts`, new `posixRootsOnly` and `posixModesSuite` among them: a review of
  #670 pointed at one of them as the precedent, and the next test copied it (workflow-rule-6)
- 2026-12-22 — The 15 test files still sleeping wait with `until`, `neverWithin` or `nextTurn`,
  and lint refuses the sleep in a test file: each one could fail alone under load
  (workflow-decision-15)
- 2026-12-22 — `whole-path.test.ts`, the last test skipping Windows with a bare
  `it.runIf(process.platform !== 'win32')`, takes the new `posixDriveLettersOnly`: a grep for
  `skipIf(process.platform === 'win32'` missed that spelling, so the next test could copy it
  (workflow-rule-6)
- 2026-12-22 — Lint refuses a bare `skipIf(process.platform === 'win32')` or
  `runIf(process.platform !== 'win32')` in a `src/main` test, so the spelling #375, #389 and #674
  each found by review fails before it (workflow-rule-6)
- 2026-12-23 — The screenshot script picks its own DevTools ports and compositor per run, since
  with several workers at once it refused on another worktree's ports 9433/9434 and two UI pull
  requests opened with no pictures
- 2026-12-23 — The rpm no longer strips its files: strip had cut the bundled Claude binary down to
  bare Bun in every rpm since the SDK was bundled, and SDK 0.3.357's binary failed the v2.85.1
  release build outright
- 2026-12-23 — release.sh and the Release workflow cut alphas and betas from main and patches from
  `2.x`, and say which release is GitHub's latest: v3 is on main while 2.86 still takes fixes
  (workflow-decision-21)
- 2026-12-26 — `core.test.ts` loads core before its test starts: on a busy machine the load alone
  passed the 5 s limit and turned full checks red (workflow-decision-15)
- 2026-12-26 — CI installs the `.deb` on a clean machine with no Claude and uses it there on the
  stand-in agent, over both versions of ACP
- 2026-12-31 — Tests and hooks get 60 s on Windows, and the late-answering host in
  `pane-host-older.test.ts` takes the EPIPE of a client that hung up: the Windows check failed at
  random and blocked merges (workflow-decision-15)
