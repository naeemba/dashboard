# Workflow: decisions

Settled questions. Read the entry before re-litigating it.

## workflow-decision-1: Comments do not count toward the 600-line ceiling

`main.ts` and `renderer.ts` are measured in code lines with `grep -cvE '^\s*(//|$)'`. Comments are
never dropped or packed to fit. This branch moved `processTree`, `baseBranch` and `shellLivesIn` out
of `main.ts`, and `showPicker` and page syncing out of `renderer.ts`, instead.

## workflow-decision-2: `history.md` files merge with the union driver

`.gitattributes` marks `docs/**/history.md` `merge=union`. Those files only ever gain an appended
line per merged change, so two cards landing together always touched the same last line:
`history.md` showed up in 72 conflicted merges (`docs/review/2026-11-01.md` P1). Union keeps both
sides' lines, ours then theirs, with no conflict. The cost: a real edit to an existing line on both
sides is no longer flagged either, and both versions land. History lines are never edited, so that
case is not expected. And a branch that merges main lists its own line above the lines merged
meanwhile, so a `history.md` is in the order lines were reconciled, not merged; each line's date is
the truth.

## workflow-decision-3: pnpm with the hoisted linker

Every card runs in a worktree of its own, and under npm each worktree held its own `node_modules`:
about 982 MB, 708 MB of packages and 274 MB of Electron's binary. pnpm keeps one copy of each
package file in its store (`~/.pnpm-global/v3`, on the same filesystem as the checkouts) and
hard-links it into every `node_modules`. Measured on 2026-11-03: a second install of the same
lockfile took 1 s, its files share inodes with the first worktree's (`@xterm/xterm/lib/xterm.js` has
3 links: the store and both `node_modules`), and the two `node_modules` together, Electron's binary
aside, are 702 MB on disk where two npm copies of the same packages were 1.4 GB.

- `nodeLinker: hoisted`: a flat `node_modules` as npm made it. Electron Forge packages from
  `node_modules`, and its CLI refuses anything else: `@electron-forge/cli`'s `check-system.js`
  throws "When using pnpm, `node-linker` must be set to \"hoisted\"" before it packages. The cost is
  pnpm's strict layout: a package can still import a dependency it never declared, as under npm.
- `packageManager` pins `pnpm@10.33.3`. pnpm 10, not 9, because 10 runs no dependency's install
  script unless it is named in `onlyBuiltDependencies`: CI runs the install straight out of a pull
  request's `package.json`. 10.33.3, not the newest 10.x, because it is the release already in this
  machine's corepack cache: corepack 0.28.2 cannot verify the signature on a pnpm downloaded since
  its keys rotated, and fails with `Cannot find matching keyid`, so a newer pin breaks every `pnpm`
  command here until corepack is upgraded.
- Every pnpm setting (`nodeLinker`, `overrides`, `onlyBuiltDependencies`, `supportedArchitectures`,
  `sideEffectsCache`) lives in `pnpm-workspace.yaml`, not `.npmrc` or a `pnpm` block in
  `package.json`. pnpm 10 reads all three places; pnpm 11 reads only `pnpm-workspace.yaml`. With
  `node-linker=hoisted` in `.npmrc`, `pnpm config get node-linker` answered `hoisted` under 10.33.3
  and `undefined` under 11.24.0, and 11's `install --frozen-lockfile` stopped with
  `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH` because it no longer saw `package.json`'s overrides. Kept
  there, a later bump to 11 installs the same layout with the same overrides and build allowlist.
- `onlyBuiltDependencies` names the packages whose npm lock entry had an install script: `node-pty`
  (builds `pty.node` on Linux), `electron-winstaller` (picks the 7-Zip build the Squirrel maker uses
  on Windows) and `fsevents` (a mac only). Electron 45 has no install script: it downloads its
  binary on first use, into each worktree's `node_modules/electron/dist`, so those 274 MB are still
  one per worktree.
- `supportedArchitectures` adds `linux` to the current OS, so every install resolves the Linux-only
  packages too. Without it the hoisted layout on Windows, which skips them, left holes at the top of
  `node_modules`: the hoister gave the root slot of a package shared with a skipped subtree to that
  subtree, and nothing landed there. The Squirrel maker then died loading `forge.config.ts` with
  `Cannot find module 'glob'` (`rimraf@2.6.3`, under `electron-winstaller` → `temp`), and once
  `glob` was named directly, `lodash`; `@electron/windows-sign`'s `fs-extra` also lacked `jsonfile`
  and `universalify`. pnpm 10.34.9 lays it out the same. Naming each missing package fixes only the
  ones found so far, so the tree is made the same on every OS instead. The cost: Windows and a mac
  also install the Linux makers' packages and Linux platform binaries. To check a layout from Linux,
  run `pnpm install --frozen-lockfile --ignore-scripts --os win32 --os linux --cpu x64`; the Windows
  CI job runs the Squirrel make on the real one.
- `pnpm-lock.yaml` came from `pnpm import` of the old `package-lock.json`, so no version moved,
  except that the import resolved `@typescript/old` (`@typescript/typescript6`'s alias of
  `typescript@^6`) to 6.0.2 where npm had locked 6.0.3; the lock was set back to 6.0.3 by hand.
  npm's `overrides` moved to `overrides` in `pnpm-workspace.yaml`, which pnpm reads with the same
  selectors.
- `patchedDependencies` holds `patches/node-pty@1.1.0.patch`, made with `pnpm patch`: on macOS,
  the only platform whose node-pty spawns through `spawn-helper`, node-pty 1.1.0 and 1.2.0-beta.19
  both add `.unpacked` after `app.asar` even in a path that already has it, so the pane host, which
  loads node-pty from `app.asar.unpacked`, found no `spawn-helper` and no shell started in the
  installed mac app (panes README). It also sets the exec bit on the prebuilt mac `spawn-helper`s,
  which the 1.1.0 tarball ships as 0644. Drop it once a node-pty release fixes both.
- A root `postinstall` (`scripts/node-pty-exec-bit.mjs`) sets the prebuilt mac `spawn-helper`s,
  and `build/Release/spawn-helper` when there is one, to 0755 after every install. The patch alone
  holds only for the first install: an install on top of an existing `node_modules` sets them back
  to the tarball's 0644 without rewriting them (same inode, same mtime). Measured on 2026-12-15,
  Linux, pnpm 10.33.3: `rm -rf node_modules/node-pty && pnpm install --frozen-lockfile` gave 0755,
  a second install on top gave 0644; with the `postinstall`, three in a row all end at 0755. On a
  mac a 0644 helper starts no shell (`posix_spawnp failed`), and `scripts/release.sh` installs on
  top of an existing `node_modules`, so v2.75.0 and v2.75.1 both needed node-pty removed by hand.
  CI never saw it, its install being the first. Drop it with the patch's mode hunks, once a
  node-pty release ships the helpers at 0755.
- `sideEffectsCache: false` keeps node-pty a private copy in each `node_modules`. With the cache on,
  a fresh node-pty is restored from the store as hard links (link count 5 here, the store and other
  checkouts), and the second install's reset to 0644 goes through them: one install on top of
  another took the bit off the helpers in every checkout sharing them. With it off the files are
  copies (link count 1), the reset reaches only that checkout, and its `postinstall` puts the bit
  back. The cost: node-pty's install script runs on every install, about 2 s on Linux; an install
  on top rebuilds node-pty with the cache on too, so only a fresh checkout pays it.

## workflow-decision-4: Releases build on GitHub Actions, unsigned, with no new dependency

`.github/workflows/release.yml` is the only place a version moves (workflow-rule-3). Agreed on
2026-11-06:

- Unsigned. There is no Apple Developer ID or Windows code-signing certificate, so each system warns
  once before the first launch; README.md says what to click and the release body links to it. A mac
  build still gets an ad hoc signature (`DASHBOARD_SIGNING_IDENTITY=-`, read by `forge.config.ts`):
  Apple silicon refuses to run an app with none, and a runner has no `Dashboard Local` certificate.
- No Forge publisher and no DMG maker. Each leg runs `pnpm run make` and `gh release upload`; the
  `.dmg` is `hdiutil create` from the packaged app. Both tools are already on the runners.
- Draft first, published last. The prepare job creates a draft, each matrix leg uploads to it, and
  only the publish job, when every leg succeeded, writes the download links from the uploaded asset
  names and publishes. A failed leg leaves a draft nobody downloads from half-filled.
- A pre-release tag push is a second trigger. `workflow_dispatch` runs only once the file is on the
  default branch, and it commits to main, so neither can be tried from a pull request. A `v*-*` tag
  on a commit that carries the version (bumped on a throwaway branch, only the tag pushed) runs the
  same build and publish jobs against the branch's own workflow file, without a commit to main. The
  bump-and-commit step is the one part that runs only for real.
- The changelog is GitHub's generated notes, the same text the release shows: every merged pull
  request since the last stable tag, with its number, title and link, grouped as
  `.github/release.yml` would group them (one list while there is none).

## workflow-decision-5: One command cuts a release, and the board writes its first lines

Agreed on 2026-11-07. A release was a hand dispatch of `release.yml`, then watching it, then pulling
the tag and rebuilding the local app. `scripts/release.sh <bump>` does all of it; `/release` is a
project command that runs the script, in `.claude/commands/` beside `/rebuild`, where project
commands live.

- A shell script, not a Node one, beside `rebuild.sh`: it is a row of guards and `gh` and `git`
  calls. Its refusals were tried by hand (each prints its own reason), not by a test, until
  workflow-decision-6 moved the two with branches into a tested module.
- The command sets `disable-model-invocation: true` and says it runs only when the user typed it. A
  release publishes to everyone who downloads the app; nothing chains it onto a merge.
- The run a dispatch made is the newest dispatched Release run that was not the newest before it:
  `gh workflow run` does not print the run id. `--resume <run id>` covers a run started any other
  way and one finished by re-running its failed jobs. It installs only a release on main, found as
  the first stable tag on main that contains the commit the run ran on, not by the release commit's
  message; a pre-release tag run has none.
- `rebuild.sh` checks the staged build, before it replaces the installed one, by grepping its
  `app.asar` for `<version>+<commit>`: `main.cjs` is stored in it as plain text, so no asar tool is
  needed. Every rebuild gets the check, and the install paths stay in one script.
- "What's new" comes from the board, not the pull requests: a card's title says what changed for a
  person, a pull request title often says how. A card reached `Done` since the last release when it
  is in `Done` in the checkout and was not at the last stable tag other than this release's own
  (`git show <tag>:.dashboard/board/...`, JSON and Markdown cards alike, by the app's own reader:
  board-decision-11). Cards carry no move history, and the column at two
  commits is the same answer without one. Cards are listed by `updatedAt`, the nearest a card file
  has to when it moved. Subtasks are part of their parent's line. The workflow writes the list, so
  the script, the command and the Actions tab give the same notes.

## workflow-decision-6: release.sh outlasts a GitHub blip, and a resume accepts the release commit

Agreed on 2026-11-08, after cutting v2.43.0 (run 42395223367). `gh run watch` failed with
`failed to get run: ... EOF` while the run was still building; the failed-leg `gh run view` failed
the same way inside a `$(...)` under `set -eu`, and the script exited with no `Stopped:` line. Then
`--resume` refused with "main is not origin/main", because the run's prepare job had pushed
`Release vX.Y.Z` to main.

- The decisions with branches live in `scripts/release-checks.mjs`, tested beside it, and the
  script asks through `scripts/release-checks-step.mjs`: Node is there wherever pnpm is, and the
  refusal text is written once, where it is decided.
- `mainRefusal`: a bump still needs main equal to `origin/main`, since it dispatches from there;
  allowing it behind would release a teammate's merge nobody here has pulled or looked at. A resume
  lets `origin/main` be ahead of a clean main (an ancestor) and refuses only local commits or a
  dirty tree; the install's `git merge --ff-only` already pulls to `origin/main`, so no separate
  fast-forward.
- `runOutcome`: pending until completed, then green only for `success`. The CI gate and the wait for
  the Release run both ask it, so they agree on green.
- `ciOutcome` (2026-11-18): the CI gate waits on every CI run on the commit, asking `runOutcome` of
  each, and stops only on a failed one, as soon as one has failed. It used to stop when the newest
  was still running, and agents waited by hand instead: 13 `gh run watch` and 41 `gh run list` calls
  across 30 sessions.
- `runnerlessLegs` (2026-12-03): a first attempt that failed only by legs cancelled with no step
  run was re-run once by release.sh. workflow-decision-17 replaced that with publishing without the
  leg and a workflow that re-runs it.
- The run is polled with `gh run view` every 15 seconds, not watched: `gh run watch`'s exit status
  is the same for a failed run and a dropped connection, which is how v2.43.0 looked failed while it
  built.
- Every GitHub read goes through `retry`, four tries over about twenty seconds. `gh workflow run` is
  never retried: a dispatch whose answer was lost may have started a run, and a second try would cut
  a second release.
- An `EXIT` trap prints `Stopped:` for any failure `stop` did not explain, with a `next` line the
  script moves along as it goes (nothing dispatched; the run may still be going or the id is wrong;
  the run finished but its release could not be read; the release is out, resume to install), rather
  than an `|| stop` on every line that can fail.

## workflow-decision-7: The running app is kept by a hook that rides the board guard

Agreed on 2026-11-09, card 9 of the CLAUDE.md audit (`claude-md-audit.md`). workflow-rule-1 was a
line an agent had to remember; now a PreToolUse Bash hook refuses the call. It refuses:

- a `pkill`, `killall`, or `kill` fed by `pgrep` or `pidof` (behind any wrapper, quoted or not),
  that would hit one of the app's
  processes: each pattern is matched against `/proc` the way the command would match it (`-f`
  against the command line, otherwise the process's name), and a process is the app's when its
  command line is out of the installed build (`~/.local/opt/dashboard/`, `Dashboard.app/`,
  `AppData\Local\Programs\Dashboard\`, which covers its pane host, screen host and Claude), is a
  pane or screen host anywhere, or is electron out of a checkout named `dashboard*`. So
  `killall node` is refused while the pane host runs and `pkill -f vitest` goes through. On a mac,
  with no `/proc`, the pattern is refused when it names Dashboard, electron, node or claude;
- a `kill` of a literal pid or process group (`-<pid>`) that is the app's, and a `-1` in a pid's
  place (`kill -9 -1`; `kill -1 <pid>` is a SIGHUP and is judged by its pid);
- a `taskkill` or PowerShell `Stop-Process` (`spps`) whose pipeline has a word that, as a
  wildcard, names one of the app's Windows images (`Dashboard.exe`, `electron.exe`, `node.exe`,
  `claude.exe`): `/IM`, `/FI "IMAGENAME eq …"`, `-Name`, or `Get-Process` feeding it. Windows has
  no `/proc` to read, and from WSL `/proc` is the wrong machine, so these go by name; a `/PID` or
  `-Id` goes through;
- `systemctl stop`, `kill` or `restart` of `agents.slice` or `panes.slice`;
- `osascript ... quit` naming Dashboard, and `open -a Dashboard` or `open ...Dashboard.app`;
- a `cp`, `mv`, `rm`, `rsync`, `ditto`, `ln`, `tar`, `unzip`, `install`, `unlink`, PowerShell's
  `Remove-Item`, `Move-Item`, `Copy-Item`, `Rename-Item` and their aliases, cmd's `del`, `rd`,
  `move`, `copy`, `xcopy`, `robocopy`, `ren`, or `find` with `-delete` or `-exec`, naming the
  installed build (on a mac `/Applications/Dashboard.app` in any case, since its disk ignores
  case by default; on Windows `%LOCALAPPDATA%\Programs\Dashboard`, matched by its
  `Programs/Dashboard` tail in any case so any spelling of `%LOCALAPPDATA%`, quoted or through
  `cygpath`, and either slash, but not the Start menu's `Programs` folder; and the Squirrel install
  `%LOCALAPPDATA%\Dashboard`, matched behind `AppData/Local` or the variable's name, since a bare
  `/Dashboard` tail is a checkout's too), or a `>` or `tee` into it.

Each verb counts only at the start of a simple command (behind a `(` or `{`, `sudo` with its flags,
`command`, `exec`, `nohup`, `nice` or `timeout <duration>` with their flags, `env` with its
assignments, or a path, each read as words cut outside quotes, so `env A="x y"` is one
assignment), so a commit message, a PR body or a grep that names one goes through.
Commands split at `;`, `&`, `|` and newlines outside quotes only, so `pkill -f "vite|node"` is
judged by its whole pattern; a `\` escape and a `#` comment open no quote, so `# it's stuck` on one
line does not hide the `pkill` on the next; the quoted body of `sh -c` or `bash -c`,
`powershell -Command`, `pwsh -c` (any spelling PowerShell's parser takes: the word trimmed, then
`-` or an en dash, em dash or horizontal bar, single or doubled, `/` or `//`: `/c`, `–c`, `-Comm`,
`--command`, `-cwa`, `' -c'`) or `cmd /c` (`//c` from Git Bash), its flag read as a word too
(`pwsh $'-c'`), the words after every flag word read as a body (`pwsh -wd /c -c …` reads
the `-c` one), and
the command a `find -exec`
runs, up to its `;` in any spelling (`\;`, `';'`, `$';'`), are judged as a command line of their
own (`nestedCommands` in `hook-answer.ts`, the one reader of nested commands every guard shares).
A verb's flags and operands are read as the words bash hands it as well as the line as written,
so `find ~/.claude $'-delete'` and `open -a $'Dashboard'` are read as their plain spellings; so
is a `>` or `tee` target (`writtenWords`), into the installed app or a `cgroup.procs`.

`scripts/rebuild.sh`, `scripts/release.sh`, `pnpm run package` and anything into `out/` or `.vite/`
go through: the hook reads the agent's command, not what a script runs. The scripts only swap the
installed build; the running app restarts onto it only through `dashboard app restart`, which an
agent runs on the person's yes in that conversation (workflow-rule-1, updates-decision-2), and the
hook lets through as the one sanctioned door. `no-running-app.mjs` still stops a package while an
app runs out of the checkout. Reading the installed build (`ls`, `node "$DASHBOARD_COMMAND"`) goes
through.

- **The same program and doors as the board guard** (board-decision-8): `board guard` asks the
  board's question and then this one (`src/main/workflow/running-app-guard.ts`), so every door that
  already runs `node "$HOME/.claude/dashboard/board.js" guard` refuses both, and the install adds
  nothing new to `~/.claude/settings.json`. A second command would have been a second entry in every
  user's settings and a second process per Bash call.
- **It reads the command's text**, as the board guard does. A script of your own, a command built at
  run time, a `python -c` or the process ids an `xargs` is fed by anything but `pgrep` or `pidof`
  still get through, a heredoc line that starts with one of the verbs is refused, and a lone `'` in
  a heredoc body (`Don't`) opens a quote that hides every command after it; the hook is a guard
  rail, not a sandbox.
- **The refusal says what to do instead**: say the installed app needs a rebuild and restart, and
  stop.

## workflow-decision-8: A rule a check holds leaves CLAUDE.md, and keeps its id

Agreed on 2026-11-09, card 13 of the CLAUDE.md audit. Once a test, a lint rule or a CI step refuses
a broken rule and says why, its line in `CLAUDE.md` only repeated it, so it is deleted; the audit's
project table (`claude-md-audit.md`) names each rule and its check. workflow-rule-1 keeps the half
its hook cannot read: a script of your own.

- **A rule eslint carries keeps one line**: never an `eslint-disable` for it (app-rule-2,
  workflow-rule-4, conventions-rule-4's `max-lines`, errors-rule-1's `String(error)`), for the
  reason in the audit's rows.
- **The entry stays in `hard-rules.md` under its id**, naming its check, and `docs/README.md` says
  a hard rule may be held there instead of in `CLAUDE.md`. Code, tests and history lines cite the
  ids; moving each entry to `decisions.md` under a new id would have broken every citation for a
  change of heading.

## workflow-decision-9: A project's lockfile picks its package manager, held by a hook

Agreed on 2026-11-17, from the md audit. "Use the package manager the lockfile names" was a line in
the `/work-card` skill an agent had to remember; npm in a pnpm project installs a tree pnpm never
resolved and leaves a `package-lock.json` in the diff. Now the PreToolUse hook `board guard` runs
refuses it, in every project the user's `~/.claude/settings.json` reaches, and the line is gone from
the skill.

- **The nearest lockfile names the manager**: `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`/`bun.lockb`,
  `package-lock.json`, looked for from the session's folder up to the repository's top (the folder
  holding `.git`), so a monorepo package finds its root's and a stray lockfile above the repository
  is never read. Outside a repository nothing is refused: `~/package-lock.json` from an old `npm i`
  would otherwise decide every un-initialised folder under `~`. No lockfile, or two naming different
  managers in one folder, and nothing is refused.
- **Only installs are refused**: `install`, `ci`, `add`, `remove`, `update` and their short forms,
  and a bare `yarn`. Script runs go through: the words differ per manager (`yarn test` runs a
  script, `bun test` is bun's runner, `bun run x.ts` runs a file), and a run writes neither the tree
  nor the lockfile. `npm version --no-git-tag-version` is how a shipped card's agent bumps in any
  project, and `npx` or `npm view` touch neither. Nor do a global install (`-g`, `--global`,
  `--location=global`, `yarn global`) or a one-off run (`pnpm dlx`, `npm exec`, `yarn dlx`), so
  those go through in any project.
- **It reads the command's text**, as the other two guards do. A `cd` earlier in the line is
  followed, so `cd storefront && pnpm install` is judged by `storefront/pnpm-lock.yaml`, not the
  root's `package-lock.json` (2026-11-24: new-crm refused it four times); a `cd` inside a `( … )`
  subshell holds only until it closes, and a `cd` flag (`cd -P dir`) is skipped. A command nested in
  one (`sh -c '…'`, `find -exec`) is read as the line is. A flag's value read as the subcommand
  (`npm --prefix . install`, `pnpm -C dir install`) is not read correctly. The refusal names the
  lockfile and the manager and leaves the translation to the agent: `npm ci` has no `pnpm ci`, and
  `yarn` has no `i`.

## workflow-decision-10: An agent stays in its own worktree, held by a hook

Agreed on 2026-11-17, from the md audit. "Do not remove this worktree" (the `/work-card` skill and
the review prompt) and "any file outside this worktree" were lines an agent had to remember; now
`board guard` refuses, after the board's, the running app's and the package manager's questions,
cutting the command into simple commands as the running-app guard does
(`src/main/workflow/worktree-guard.ts`):

- a `git worktree remove` of a folder holding where that command runs (the hook's `cwd`, then the
  last `cd` before it in the same command, its flags skipped: `cd -P /p`), where the session's
  shell is left by that command (a `cd` inside a `( … )` subshell does not move it, and closing the
  subshell puts where the command runs back there), or the session's start folder
  (`CLAUDE_PROJECT_DIR`), where its shell goes back to. So from the worktree, in a session started
  in `/p`, `cd /p && git worktree remove /p/.adopt-docs` goes through while
  `(cd /p && git worktree remove /p/.adopt-docs)` is refused: the second leaves the shell in the
  folder it removes. Removing it kills the session's shell and leaves its pane in a folder that is
  gone. The path is read from where it runs and its `git -C`; removing any other worktree goes
  through, so `/adopt-docs`, which moves into the worktree it made inside the checkout, still
  removes it with `cd <checkout> && git worktree remove <worktree>`;
- an Edit, Write or NotebookEdit of a file in another worktree of the same repository, the main
  checkout included: the deepest worktree `git worktree list` names for the file against the one for
  the `cwd`. A file outside every worktree goes through, and so does a shell write (`sed -i`, `>`)
  into another worktree. git runs only for a file tool, never for a Bash call.

It reads the command's text, as the other guards do: a link to a worktree or a
path built at run time still gets through.

## workflow-decision-11: `pnpm check` prints a line a check, and markdown lines stop at 100

Agreed on 2026-11-19, from the retro over the worker sessions for #325-#333. `pnpm test | tail -5`
ends on vitest's `Isolate … workers spawned` lines, so five sessions ran the whole suite a second
time to read its counts; and a review round on #331 went to rewrapping markdown by hand, twice.

- **`pnpm check` keeps the output in a file and prints the counts**: vitest's own `Tests` line,
  tsc's `error TS` lines counted, the `✖ N problems` lines of eslint and the markdown check added.
  The checks run one after the other, so the log reads in order. The log is `check.log` at the
  checkout's top, one per worktree, so two cards checking at once never write the same file.
- **100, not 80**: measured on 2026-11-19, the docs had no width nearly all of them met. 82% of
  their prose lines were within 80 and 89% within 100; files wrapped at about 77 and files wrapped
  at about 100 sat side by side, beside single-line paragraphs of up to 1,500 characters. Holding 80
  meant rewrapping every 100-wide file whole; 100 left both kinds as they were and rewrapped the
  1,600 lines over it, each paragraph to the width its file already used, checked by rendering
  every file with `marked` before and after.
- **What cannot be rewrapped is exempt**: a fenced or indented code block, a heading, a table row,
  front matter and a line holding a URL. `CHANGELOG.md` is written by the release from the pull
  requests' notes and `.dashboard/` by the app, so neither is checked.
- **It is a script in `pnpm lint`, not an eslint plugin**: a markdown plugin is a new dependency,
  and the check is thirty lines of Node beside a test.

## workflow-decision-12: One test run at a time per worktree, held by a hook

Superseded on 2026-11-30 by jobs-decision-1 and jobs-decision-5: a session the app starts sends
a whole run to the job queue, which runs one job per worktree; the refusal below is deleted.

Agreed on 2026-11-20, after a new-crm worker ran three `vitest run --maxWorkers=2` at once
(about 1.7 GB each) in one worktree: the machine hit a load of 83 and 13.6 of 16 GB of swap, and
the `agents.slice` caps (`install-slices.ts`) did not stop it. The user chose to cap concurrent test
runs, not to tighten the slice. `board guard` refuses, after the package manager's question
(`src/main/workflow/test-run-guard.ts`):

- **A test command** in any simple command of the line, `sh -c '…'`, `powershell -Command`,
  `pwsh -c` and `cmd /c` bodies included: a runner
  (`vitest`, `jest`, `pytest`), a package manager's `test`, `t`, `check` or `test:*` script
  (`pnpm test`, `npm run test:unit`, `bun test`), a runner through one (`pnpm vitest`,
  `pnpm exec jest`, `npx vitest`), `cargo test` and `go test`, behind `timeout`, `env`, an
  assignment or `python -m`;
- **while one is already running in the same worktree**: a process whose argv reads as a test run by
  the same rule, whose working folder (`/proc/<pid>/cwd`) has the same repository top (the nearest
  folder holding `.git`) as the hook's `cwd`. So a run in a package of a monorepo counts for the
  whole worktree, and one in a worktree nested inside the checkout counts only for that worktree.
  The refusal names the earliest such process, its pid and command line, and says to wait. A `cd`
  earlier in the line is followed, so `cd ../app.worktrees/card && pnpm test` is judged in the
  card's worktree; one inside a `( … )` subshell holds only until it closes, as for the other two
  guards, which all walk a line's `cd`s through `partsWithFolders` in `hook-answer.ts`. Under Git
  Bash on Windows `cd /c/work` is read as `C:\work`.

Outside a repository nothing is refused, and nor is anything where `/proc` cannot be read (a mac),
or a process whose folder it hides (another user's). A `vitest` left in watch mode holds the
worktree until it is stopped: it is a test run holding the memory. `pnpm --filter x test` and a
script of your own running tests are not read as test commands, and `pnpm -C <dir> test` is judged
in the hook's `cwd`, not `<dir>`. The review prompt says it too, though
workflow-decision-8 moves a rule a check holds out of the text: on a mac the guard refuses nothing,
and it cannot read those commands.

## workflow-decision-13: `pnpm check` says why a check failed, and how much of the change is tested

Agreed on 2026-11-24, from a retro: after a FAIL, workers grepped `check.log` seven times and one
ran `pnpm lint` again, and 4 of 21 findings in a pr-loop were new branches with no test
(workflow-rule-2).

- **The first five reasons go under a FAIL line**, read from the check's own output the way its
  count is, with how many more are in the log. Five keeps a broken branch's summary on one screen;
  the first failure is usually the one to fix.
- **Coverage rides on the check's `pnpm test`, limited to the changed files.** Measured on
  2026-11-24, the whole suite took 13.5s with v8 coverage of two files, no slower than the 19s of
  the run without it just before, so a second run or a CI job would only cost more.
  `@vitest/coverage-v8` carries the same range as vitest: it requires vitest's exact version, so
  the two move together.
- **It counts whole files, not the changed lines**: a file the branch touched shows every branch it
  holds. Reading the diff's line ranges against the coverage map is more code for a line the
  reader already has to judge.
- **It never fails the check**: a view (workflow-rule-2 exempts it from a test, and there is no DOM
  environment) and a `*-step.mjs` entry always read `no test runs it`, and the line cannot tell
  those from a decision module that owes a test.

## workflow-decision-14: One full test, build or typecheck run at a time on the machine

Superseded on 2026-11-30 by jobs-decision-1 and jobs-decision-2: the wait below let every waiter
start at once after nine minutes, and is deleted for the job queue, which never gives up.

Agreed on 2026-11-26, from a retro: with several panes at once the load reached 22-50 on 16
cores, and whole suites timed out at random; one new-crm worker ran vitest four times, and every
suite that failed passed alone. workflow-decision-12 holds one worktree to one test run; this holds
the machine to one heavy run. `board guard --wait` waits, after every refusal, from a Bash entry
only the settings the app gives its sessions carry, so a worker in any project waits with no change
there and a session of your own does not; the user's `board guard` entry keeps Claude Code's
default timeout (`src/main/workflow/heavy-run-wait.ts`):

- **A heavy run** is a whole suite, build or typecheck: a runner with nothing named to run
  (`vitest run`, `pytest -x`), a package manager's `test`, `check`, `build`, `typecheck` or
  `test:*`/`build:*` script with no target after it, `tsc`, `vite build`, `cargo test|build|check`,
  `go test ./...`. A run naming files, a folder or a filter is the rerun that tells a failure from
  load, and never waits; nor does watch mode, which never ends: `--watch`, `-w` past a package
  manager (to pnpm and npm it is the workspace flag), and a bare `vitest` on a terminal, which
  watches with no flag, along with the package manager that started it on the same terminal.
- **The lock is the running process**, read off `/proc` by the same rule, not a lock file held by
  the run: a run nothing claimed counts, and a crashed one holds nothing. The card asked for
  `flock`; a lock held across the Bash call means rewriting the command, which changes what the
  permission rules and the Bash tool's own timeout see, and a wait in the hook counts against
  neither.
- **A claim file**, `~/.cache/dashboard/heavy-run.claim`, covers the moment between one wait
  ending and its process showing up, for 30 seconds: without it every waiting pane sees the machine
  free in the same poll and starts at once.
- **Nine minutes at most**, under the hook's timeout of ten (`GUARD_TIMEOUT`); then the call starts
  anyway and the agent is told a failure may be load.

The review prompt tells a worker to rerun only the failed files to tell a
failure from load, never the whole suite. On a mac, with no `/proc`, nothing waits.

## workflow-decision-15: A test waits on what happens, never on the machine's speed

Agreed on 2026-11-29, after six workers' `pnpm check` runs at a load of 58-134 failed tests that
each passed alone, and the heavy-run lock (workflow-decision-14) had not stopped them: the load came
from more than full runs, and the Windows runner has no lock. Each cause, fixed once where every
test reaches it:

- **`electron` is a stub under vitest** (`src/main/testing/electron-stub.ts`, aliased in
  `vitest.config.mts`). The real package downloads its binary at its first import in a checkout that
  has none, and a worktree has none: 34 test files reach it, and every worker that loaded one ran
  the download into the same `dist/` at once, failing with "Electron failed to install correctly".
  A test that drives `ipcMain` mocks `electron` over the stub; `electron-stub.test.ts` fails if it
  is ever the real one again.
- **A wait is `until(condition)`** (`src/shared/testing/until.ts`), never a sleep. A 50 ms sleep, or
  300 ms past a 2 s timer, bets on the load and loses; `until` waits for what the test waits on, as
  long as the test may run. A test does not sit out a production delay either: `paneHost` takes
  `connectTries`, as `screenHost` does, so "no host answers" is not five seconds of retries.
  A test that something does not happen has nothing to wait on: it watches a window with
  `neverWithin`, which load can shorten but never fail. Promises that have only to run their
  callbacks take `nextTurn`. Lint refuses `new Promise((resolve) => setTimeout(resolve, …))` in a
  test file, and `eslint.config.test.ts` pins it: 15 files still slept that way after the rule was
  written down.
- **A real-git test and its hooks get 60 s from `useGitTestEnvironment`**
  (`GIT_TEST_TIMEOUT_MS`), the one place it is set, in place of six suites that each gave
  themselves 60 s. Its work is a dozen git processes: vitest's 5 s default timed out one that had
  not hung, on the Windows runner.
  `git-tests.test.ts` fails a test file that runs git without it.
- **A one-off load happens while the file is collected**, which no timeout counts:
  `eslint.config.test.ts` loads its config at the top, where the first test used to pay for it, and
  `core.test.ts` loads core there, some 550 files that were most of its one test's time.
- **On Windows every test and hook gets 60 s** (`vitest.config.mts`), since 2026-12-31. The Windows
  runner took 13.1 s over a test that had not hung, and a hook there passed 10 s, so CI failed at
  random and blocked merges. Linux and macOS keep vitest's defaults, 5 s and 10 s. A limit a test
  sets for itself still wins.

A test timeout left anywhere says a test hung, not that the machine was busy.

## workflow-decision-16: A worker does not change the tooling every session shares

Agreed on 2026-12-02, from the retro of the 2.66 sessions. A worker edited the review loop in
`~/.claude/workflows/pr-loop.js` with `sed` to get its own resumed loop a cache hit, then put it
back: for that minute every review loop starting in any project ran its edit. `~/.claude` is read
by every Claude session on the machine, and its links (`workflows`, `skills`, `rules`, ...) point
into other repositories, so a change there is never one project's.

`board guard --jobs --worker`, the entry only a worker's settings name (`WORKER_GUARD_HOOKS` in
`src/main/board/board-guard.ts`, a terminal worker's and a worker screen's alike), refuses an Edit,
Write or NotebookEdit, or a shell command that writes, of a path in `~/.claude` (or
`CLAUDE_CONFIG_DIR`) or in a folder a link directly in it points at, reached through the link or by
its own path; the path's links are followed too (`src/main/workflow/shared-tooling-guard.ts`). The
refusal says to ask main in the report. What the shell guard reads (`shellWrites` in
`hook-answer.ts`, which the board guard reads too): a redirect outside quotes (`>|` included),
`tee`, `sed -i`/`perl -i`, the paths of `rm`, `mv`, `touch`, `mkdir` and the like, PowerShell's
and cmd's removals, moves and writers (`Remove-Item`, `rd`, `del`, `Move-Item`, `ren`,
`Set-Content`, `Out-File`, `New-Item`, `md`…) among them (and `mv`'s `-t`/`--target-directory`
folder), the `-t` folder or last path of `cp`, `install` and `ln` (only the last of `rsync`, whose
`-t` is `--times`), and the destination of `Copy-Item`, `copy`, `xcopy` and `robocopy` (its
`-Destination`, else every operand after the first, or all of them when a `-Path` names the
source), a `New-Item`'s `-Name` joined to its `-Path`, a PowerShell flag's colon-bound value
(`-Path:X`, or the next word after `-Destination: `) read as a path, behind a `cd`,
`time`, `stdbuf` or `xargs` or inside `sh -c`, with a word's quotes taken off wherever they stand
(`~/.cl'aude'/x`),
the verb's too (`"rm"`), a `\` that escapes taken off as bash does (`~/.cl\aude`, while `"C:\work"`
keeps its `\`, a `\` ending a line is taken out with its newline, and a `cmd /c` or PowerShell body
is dequoted as bash hands it on, and the `\` left after that is read as `/`), a `$'…'` read to its
closing `'` past any `\'` and its escapes decoded as bash decodes them (`$'.cl\x61ude'`, an octal
one cut to a byte, the body ended at a NUL; `$$'x'` is the pid and a plain quote), words cut at
space, tab and newline only, as bash cuts them (a `#` after a form feed starts no comment), `~`,
`$HOME`, `$PWD` and the Windows home folder (`$USERPROFILE`, `$env:USERPROFILE`,
`${env:USERPROFILE}`, `%USERPROFILE%`, any case) expanded, and the report file of GNU `time
-o`/`--output`. A `find` writes its start paths with `-delete`, and runs its `-exec` command once
per start path standing for `{}`, up to its `\;` or a `+` right after `{}` (quoted or not). Behind
`xargs` only the command's own words are read, not what it is fed. A quoted message and a heredoc's
body are text, not commands: a commit message naming `~/.claude` goes through. A heredoc closes at
its word as bash reads it, quotes and `\` taken off (`<<'END-X'` closes at `END-X`). A heredoc fed
to `sh`, `bash`, `zsh` or `dash` with no `-c` is the script it runs, and is read as a subshell: a
`cd` in it holds only until its end. So is one fed to a script file (`bash setup.sh <<EOF`): an
answer naming `~/.claude` is refused, since telling a script file from a flag's value (`-o
pipefail`) by text fails open. A script that writes (`python -c "open(..., 'w')"`, `node -e`), `dd
of=`, `>& file`, a write inside a quoted `$( … )` and a `git` run there get through: the guard reads
the command's text, it does not run it.

Let through: every read, and the session's own memory folder,
`~/.claude/projects/<its folder, dashed>/memory`, for its start folder or any worktree of its
repository, the main checkout's being the one Claude Code names. A `~/.claude/projects` that is
itself a link, into a dotfiles repository, keeps that folder writable where it really is; a
memory folder that is a link of its own into the shared tooling is refused. Main and a Claude of
your own are not refused: the user changes that tooling, through main or by hand.

## workflow-decision-17: A leg GitHub gave no runner is published without, and re-run until it builds

Agreed on 2026-12-03. The macOS leg of four releases in a row (runs 46709083954 and 47123729386
among them) sat queued until GitHub cancelled it with no step run: "The job was not acquired by
Runner of type hosted even after multiple attempts", with "Due to capacity constraints, jobs
targeting macOS arm64 runners may experience longer queue times". `timeout-minutes: 45` counts only
once a job runs, so it never applied. Each release stayed a draft until re-run by hand, Linux and
Windows users waiting on a mac.

- A runnerless job is a build leg `cancelled` with no step. A runnerless prepare or publish is
  broken, since it leaves no published release. A leg that failed, or was cancelled, after a
  step ran is a real failure and keeps the release a draft, as before. The publish job reads the
  run's jobs and asks `brokenJobs` and `runnerlessLegs` in `scripts/release-checks.mjs`; release.sh
  asks the same two, so it installs exactly when the release was published.
- The download list says "coming shortly" for a late leg's platform. A re-run of failed jobs
  re-runs the jobs that need them too, so publish runs again after the leg uploads
  (`gh release upload --clobber` works on a published release) and rewrites the list. The app's
  update check reads the latest release's assets, so a mac sees the version once its zip is there.
- Release retry is a `workflow_run` workflow on Release's completion, so a run started from
  release.sh, the Actions tab or a tag push is covered alike. It is one job that loops: re-run,
  wait for the attempt, decide again, with `nextAttempt` deciding. It does not count on its own
  re-run's completion starting it again, since an event a workflow's token causes may start no
  workflow; a concurrency group per Release run keeps a second start, if one comes, behind the
  loop.
- A re-run joins Release's `concurrency: release` group, where GitHub keeps one pending run and
  cancels the earlier one. So the loop does not re-run while another Release run is queued or in
  progress: it waits out another five-minute pause, rather than cancel a release someone
  dispatched. A refused re-run is read again too, and a refusal that keeps coming ends at the hours
  cap.
- Five minutes between attempts, on top of the quarter hour GitHub waits before cancelling. The cap
  is repository variables (`RELEASE_RETRY_ATTEMPTS`, default 10, and `RELEASE_RETRY_HOURS`, default
  6, measured from the run's creation), so it moves without a commit; the job's `timeout-minutes:
  360` is GitHub's own ceiling for a hosted job.
- A run cancelled from the Actions tab while only a leg was queued still publishes (publish runs on
  `always()`) and is re-run, as its jobs look like a runnerless leg's. Cancel the Release retry run
  to stop it. Telling them apart needs the check run's annotation, a read per job, not worth it for
  a case nobody has hit.

## workflow-decision-18: A release stops on user-facing changes the README did not follow

Agreed on 2026-12-04. README.md was last changed on 2026-11-27, and 2.64 to 2.67 shipped since
then without it: the Queues and Feedback tabs, `job run --wait`, the feedback and `docs next-id`
commands. Nothing at release time asked whether it was still true.

Its start, the last stable tag, is superseded on 2026-12-23 by workflow-decision-21: the last
release of either kind.

- release.sh, on a bump, reads every commit on main since the last stable tag (a merged pull
  request by its title, its files against main before it) and asks `readmeRefusal` in
  `scripts/release-checks.mjs`. A change is user-facing by its files:
  `src/shared/keys/*actions.ts` (a key or action), `src/shared/settings/` (a setting),
  `src/shared/keys/modes.ts` or `src/shared/manager/manager-sections.ts` (a screen or manager
  tab), `src/renderer/keys/help.ts` (the help dialog, which keys-rule-2 has every key, mode
  and screen change update, so a screen drawn only under `src/renderer/` counts), a
  `src/main/**/*-cli.ts` or `src/main/command/mcp-tools.ts` (a command verb or MCP tool),
  `forge.config.ts` or `scripts/rebuild.sh` (install or platform support). A test file never
  counts.
- Any commit in the range touching README.md lets the release through: the check cannot tell
  whether the edit covered every change, and asking would make the README edit a chore done for
  the script. A user-facing change with no README edit stops it, listing each one.
- The script only checks. Whoever runs the release writes the README, as a normal pull request, or
  runs again with `--readme-ok` to say it needs nothing. The command files catch plumbing too
  (#527 changed `pull-request-write-cli.ts` and nothing a person types); a false stop costs one
  flag, a missed one a stale README for a release.
- File paths, not pull request titles or labels: a path is what the change did, and needs no one to
  remember a label.
- A resume skips it: the run it watches was dispatched already.

## workflow-decision-19: The guards read a command line by hand, not with a bash parser

Agreed on 2026-12-06. Four fixes in a row (#533, #536, #542, then this one) each closed a gap in the
hand-written reader in `hook-answer.ts`, the last two a line bash runs that the reader took for a
comment or a quote: `echo hi<form feed>#; rm ~/.claude/x` and `echo $'\'' ; rm ~/.claude/x`. A
maintained parser was weighed in place of the reader, timed in node on this machine:

- tree-sitter-bash (web-tree-sitter, 1.5 MB of wasm): about 16 ms to load and 5 ms for the first
  parse, on every Bash call the hook sees. It reads `x<form feed>#rm` as a comment too, so it
  does not match bash by construction even on the gap that asked for it.
- sh-syntax (mvdan/sh built to wasm, 4.4 MB): reads both lines as bash does, but costs 55 to 75
  ms a call, and parses only asynchronously, while every guard is synchronous.
- Either way, every guard reads strings (`simpleCommands`, `pastWrappers`, `wordsOf`), so a tree
  means rewriting all six guards' readings, not one reader.

So the reader stays, and each gap is fixed in it with a test: `cutOutsideQuotes`, `dequoted` and
`maskQuotes`, the three loops the line's cutting and its words go through. Some readers still match
the raw line and are not covered yet: `pastWrappers` cuts at blanks, `foundWrites` matches `-delete`
and `-fprint`, the `find -exec` end in `nestedCommands` knows only `\;`, `';'`, `";"` and `+`, and
`running-app-guard.ts` matches `-a Dashboard`, so `find ~/.claude $'-delete'` still gets through
them. The two fixes add about 8 µs to a line's
reading (62 to 70 µs for `shellWrites`). Revisit if a parser appears that is synchronous, matches
bash on these lines, and loads in a few milliseconds.

## workflow-decision-20: The release's stoppers are asked of each pull request in CI

Agreed on 2026-12-07. `scripts/release.sh` stopped twice in a week on the README check
(workflow-decision-18), each time for merged pull requests that changed what a person sees, and
each needed a README pull request before the release could go. 2.69.0 shipped command bundles
requiring electron, so every `dashboard` and `board` call failed; the guard after it ran only in
`scripts/rebuild.sh`, after the release.

- The README check runs on each pull request, in its own workflow (`readme.yml`), on the files the
  pull request's own commits change, those on neither main nor its base branch, merges left out
  (`filesThePullRequestChanges`), since the label is read from that pull request alone. A diff
  against both would still count a file the base branch and main both changed; the log alone would
  count a change a later commit put back, so only files still changed against main's merge base
  count. `pnpm readme` asks the same of the branch's commits and its uncommitted files
  (`branchReadmeRefusal`). It has the same idea of user-facing
  as the release (`pullRequestReadmeRefusal` beside `readmeRefusal`). The
  `readme-ok` label is `--readme-ok`'s twin and passes it. Its own workflow so adding the label
  re-runs a check that installs nothing, not the whole CI.
- It fails rather than warns: a warning shows to nobody, and a worker reads only the verdict. A
  false stop costs one label.
- The release keeps its own check: a pull request merged with the label still stops it, and
  `--readme-ok` is the answer there. Reading labels at release time was left out.
- The command bundle check is one module, `scripts/command-bundles.mjs`, asked by `rebuild.sh` and
  by both CI jobs after a real build (`pnpm run package` on Ubuntu, the make on Windows): only
  Forge's build keeps electron external, so a lighter vite build would not show the require. It
  reads the bundles for `require("electron")` rather than running them, since each command acts
  on the board or the running app when run. No bundle at all fails it, so a wrong folder never
  passes.

## workflow-decision-21: Alphas and betas are cut from main, 2.x patches from 2.x, by one workflow

Agreed on 2026-12-23. `main` carries v3; `2.x`, cut from `v2.86.0`, takes only fixes copied from it.
[Branches and versions](README.md#branches-and-versions) has the table and the copy.

- **A dispatch, not a pushed tag.** Pushing a `v*-*` tag already built a pre-release
  (workflow-decision-4), but needs its commit to carry the version, so the script would commit to
  main itself, past the workflow that is the only place a version moves. `alpha` and `beta` are two
  more bumps of the same dispatch, with its CI gate, changelog and queue. The pushed tag stays the
  way to try the workflow out.
- **The branch it is dispatched on is the one it commits to.** Nothing names `2.x` but the pattern
  `<number>.x`, so a later `3.x` works by being pushed.
- **Our own next version, not `npm version`'s.** npm counts pre-releases from 0, and its `patch`
  turns 3.0.0-alpha.3 into 3.0.0: a habitual `release.sh patch` would have shipped v3. `nextVersion`
  refuses that, a minor or patch of 2 from main while `2.x` exists, and anything but a patch on
  `2.x`. The script asks it before the dispatch, the workflow again for the version.
- **Latest is said on every publish** (`makesLatest`), true only for a stable version not behind
  GitHub's latest. Left out, GitHub makes whatever is published last the latest: 2.86.2 cut after
  3.0.0 would be the newest release to every stable install.
- **A 2.x release is not installed here.** The machine that cuts it may run an alpha, which
  `rebuild.sh` would replace with 2.86.1.
- **Release retry is unchanged.** It re-runs a run by its id, on whatever branch that run was, and
  the publish job it re-runs works out latest again.
- **CI compares a pull request into `2.x` with `2.x`.** Main's merge base is `v2.86.0` for good, so
  from 2.86.1 on every such pull request would read as moving the version. Before there is a pull
  request, `pnpm check` and `pnpm readme` take the nearer of the two (`lineMergeBase`), and so does
  a stacked pull request (`baseLine`).
- **A pull request that merged main into `2.x` is refused for the merge** (`mergedMainRefusal`). The
  version and board checks alone pass once their printed fixes are run, with v3's code still in it:
  2.86.1 would ship it to every stable install.
- **The README check starts from the last release of either kind, whatever the bump**, where
  workflow-decision-18 said the last stable tag. Each pre-release asked about its own range, and a
  README.md one of them changed would answer for a key added after the last beta. Only the notes of
  a stable release go back to the stable one before it.
- **On a release's own commit, CI is asked about the commit before it** (`releaseCommitsOnTop`). The
  workflow's token starts no CI run, so beta.1 straight to 3.0.0 would wait for a run that never
  comes; the two commits differ only in `package.json` and `CHANGELOG.md`.
- **Two package versions are written differently** (`forge.package-versions.ts`). The Squirrel maker
  drops the dot, and `alpha10` sorts before `alpha2` as text, so Windows gets `alpha.02`. rpm orders
  the maker's `3.0.0.alpha.1` after 3.0.0, so an installed alpha would refuse the release; it gets
  `3.0.0~alpha.1`, as the .deb already did.
- A workflow runs from the branch it is dispatched on, so `2.x` cuts its first patch only once this
  change is copied there.
