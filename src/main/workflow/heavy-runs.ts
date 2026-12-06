// What a heavy run is, and the refusal that sends one to the job queue (jobs-decision-1): a whole test
// suite, build, typecheck or lint is run by the app as a `dashboard job`, never in an agent's own Bash
// call, so a machine of panes runs a few at a time instead of one per pane. The refusal runs inside
// `board guard --jobs` (guard-program.ts), the entry only the sessions the app starts carry
// (board-guard.ts), so it reaches a worker in any project with no change there, and leaves your own
// sessions alone. runsHeavy is the one predicate: the job queue's gate reads the processes running
// outside it by the same rule (jobs/job-gate.ts).
//
// It refuses and never rewrites the call: a rewrite leaves auto mode with no verdict on what runs.
//
// It routes work and is not a security boundary (jobs-decision-7): a command that gets past it runs
// with the rights the agent's own Bash already had, so a way past it is not a bug.

import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, relative } from 'node:path';
import { allCommands, hookRefusal, resolveWord, invocation, partsWithFolders, pastWrappers, simpleCommands, SHELL_REDIRECT, textField, WRAPPERS, wordsOf, writtenWords } from './hook-answer';
import { JOB_HEAP_FLAG } from '../processes/scope';
import type { RunningProcess } from './running-app-guard';
import { posixQuoted } from '../../shared/panes/shell';
import { HEAVY_RUN_KINDS, LIGHT_RUNS, LONGEST_BASH_MS } from '../jobs/job-cli';

// What may stand before the program a process's argv or a command line runs, with its flags,
// assignments and timeout's duration: `timeout 600 pnpm test`, `node --max-old-space-size=4096
// vitest.mjs`, `python3 -m pytest`. The wrappers every guard reads past (WRAPPERS), but never xargs, which
// hands the program its targets: `xargs npx vitest run` is a run of the files it is fed, light to the
// gate, and the guard reads it apart (feedsHeavyRun). A flag's value given apart from it (`stdbuf -o L`)
// reads as the program here; the guard reads a line's wrappers through pastWrappers, which takes it.
const LAUNCHER = new RegExp(String.raw`^(?:${WRAPPERS.filter((wrapper) => wrapper !== 'xargs').join('|')}|node|nodejs|npx|pnpx|bunx|python[\d.]*)$`);
const SKIPPED = /^(?:-.*|\d+(?:\.\d+)?[smhd]?)$/;
// A shell assignment before the program: `BUILD_PATH=/tmp/x npm run build`.
const ASSIGNMENT = /^\w+=/;
const RUNNER = /^(?:vitest|jest|pytest|py\.test)$/;
const MANAGER = /^(?:npm|pnpm|yarn|bun)$/;

// A program's name from its path: `node_modules/vitest/vitest.mjs` and `pnpm.cjs` and `npm-cli.js`
// are vitest, pnpm and npm.
const programName = (word: string) => basename(word).replace(/\.[mc]?js$/, '').replace(/-cli$/, '');

// A package manager's option whose value is the next word, the workspace or folder it runs in: `npm
// run type-check -w crm-backend`, `pnpm --filter web test`. pnpm's `-w` is its workspace root and
// takes none (`pnpm -w build`).
const MANAGER_VALUED = /^(?:--workspace|--filter|-F|-C|--dir|--prefix|--cwd)$/;
const managerValue = (name: string, flag = '') => MANAGER_VALUED.test(flag) || (flag === '-w' && name === 'npm');

// Where a package manager's own options end and its script or subcommand starts: past its flags, a
// valued flag's value and yarn's `workspace <name>` (`yarn workspace api type-check`).
function scriptStart(name: string, after: readonly string[]): number {
  let at = 0;
  while (at < after.length) {
    if (managerValue(name, after[at]) || (name === 'yarn' && after[at] === 'workspace')) at += 2;
    else if (after[at].startsWith('-')) at += 1;
    else break;
  }
  return at;
}

// A package manager's own options (`own`), and its script or subcommand with the words after it
// (`script`). Its options also stand between `run` and the script's name (`pnpm run --filter web
// test`, `bun run --cwd web test`), so `run` is kept and those go to `own`. pnpm, yarn and bun hand
// the words past the script's name to the script (`pnpm test -- --dir src/a` is vitest's `--dir`);
// npm still reads its own options there until `--` (`npm run type-check -w crm-backend`), so they
// are dropped with their value.
function managerWords(name: string, after: readonly string[]) {
  const start = scriptStart(name, after);
  let own = after.slice(0, start);
  let script = after.slice(start);
  if (script[0] === 'run' || script[0] === 'run-script') {
    const options = 1 + scriptStart(name, script.slice(1));
    own = [...own, ...script.slice(1, options)];
    script = [script[0], ...script.slice(options)];
  }
  if (name !== 'npm') return { own, script };
  const dashes = script.indexOf('--');
  const options = dashes === -1 ? script.length : dashes;
  return { own, script: script.filter((word, at) => at >= options || !(managerValue(name, word) || managerValue(name, script[at - 1]))) };
}

// The program the words run, past LAUNCHER and SKIPPED, the words after it (`after`), a package
// manager's own options (`own`) and its script with the words past them (`script`, else `after`), and
// those of them that are no flag (`rest`), or null when they run none. `runner` is a test runner's
// name and `manager` a package manager's.
export function commandProgram(words: readonly string[]) {
  let index = 0;
  while (index < words.length && (SKIPPED.test(words[index]) || ASSIGNMENT.test(words[index]) || LAUNCHER.test(basename(words[index])))) index += 1;
  if (index >= words.length) return null;
  const name = programName(words[index]);
  const after = words.slice(index + 1);
  const manager = MANAGER.test(name);
  const { own, script } = manager ? managerWords(name, after) : { own: [], script: after };
  const rest = script.filter((word) => !word.startsWith('-'));
  return { name, after, own, script, rest, runner: RUNNER.test(name), manager };
}

// A package manager's script that runs a whole suite, build, typecheck or lint: `pnpm check`, `npm run
// build:web`, `yarn type-check`, `pnpm lint`, `npm run type-check:backend`, and `pnpm run package`, the
// build docs/performance has a worker make for its demo instance.
const HEAVY_SCRIPT = /^(?:t|test|check|build|typecheck|type-check|tsc|lint|package)(?::|$)/;
const TYPECHECKER = /^(?:tsc|vue-tsc)$/;
const BUNDLER = /^(?:vite|next|nuxt|astro|webpack)$/;
const LINTER = /^(?:eslint|biome)$/;
const BUILD_TOOL = /^(?:mvn|mvnw|gradle|gradlew)$/;
// A build tool's goals that build or check, not `deploy` or `publish`, which ship, with a module's task
// path and a variant after them: `:app:test`, `testDebugUnitTest`, `checkstyle:check`.
const BUILD_GOAL = /^(?::?[\w-]+:)*(?:clean|compile|test|package|verify|install|build|check|assemble|lint)\w*$/;
// A task path of any depth is Gradle's. To Maven two prefixes are `group:plugin:goal`, a plugin it
// downloads and runs, so a Maven goal takes at most one (`checkstyle:check`).
const MAVEN_GOAL = /^(?:[\w-]+:)?[\w-]+$/;
// Watch mode never ends, so a job in it would hold its slot for good. `-w` is watch only past a package
// manager: to pnpm and npm it is the workspace flag (`pnpm -w build`).
const WATCH = /^(?:--watch(?:=true)?|--watchAll)$/;
// Asking a tool its version, or its usage, runs nothing.
const ASKS = /^(?:--version|-v|-V|--help|-h)$/;

// A target naming a folder, its last part with no `.` or `::`: `src/features/board`, not
// `src/a.test.ts` or `tests/a.py::test_move`. A word with no `/` is a filter.
const FOLDER = /\/[^/.:]*\/?$/;

// Whether what a test runner or a script is given is a whole run: nothing, or two folders or more,
// most of a suite (`vitest run src/features/a src/features/b src/features/c`, which got past the guard
// on its first day). Files, a filter or one folder are the targeted rerun that confirms a failure.
const severalFolders = (targets: readonly string[]) => targets.filter((word) => FOLDER.test(word)).length >= 2;
const wholeRun = (targets: readonly string[]) => targets.length === 0 || severalFolders(targets);

// A test runner's option naming the folder it crawls from: vitest's `--root`, `-r` and `--dir`, jest's
// `--rootDir` and `--roots`.
const ROOT_FLAG = /^(?:--root|-r|--dir|--rootDir|--roots)(?:=(.*))?$/;
// Whether a folder is a drive's or the filesystem's root, the home folder or one above it (`/home`), or
// /tmp. It is read as the shell would (`~/`, `$HOME`, `/tmp/..`, Git Bash's `/d`); a relative one is
// never one of them, `$PWD` included. On Windows `relative` answers a path on another drive with that
// path itself, which is no folder above home.
function topFolder(folder: string): boolean {
  if (!/^(?:[~/]|\$\{?HOME\b|[A-Za-z]:[\\/])/.test(folder)) return false;
  const resolved = resolveWord(folder, '/');
  const up = relative(resolved, homedir());
  return resolved === dirname(resolved) || resolveWord(folder, '/', 'linux') === '/tmp' || resolved === tmpdir() || (!up.startsWith('..') && !isAbsolute(up));
}

// Whether a test runner is rooted at a topFolder, where even one test file has it crawl every
// file under that folder: `vitest run --root / /tmp/pr558/probe.test.ts` was killed at 3.5G in a
// pane's 4G scope twice in a day (2026-12-06). It is heavy whatever it is given.
const rootedAtTop = (words: readonly string[]) => words.some((word, at) => {
  const match = ROOT_FLAG.exec(word);
  return match !== null && topFolder(match[1] ?? words[at + 1] ?? '');
});

// Whether these words, a command typed or a process's argv, run a whole suite, build, typecheck or
// lint. A run naming what to run, a file, filter or one folder (`vitest run src/a.test.ts`, `pnpm
// test -- board`, `cargo test name`), is the targeted rerun that confirms a failure, and is light
// (wholeRun); `go test ./...` is the whole module, and `eslint .` the whole repository. A linter given
// two folders or more is heavy as a runner is: light to the guard and refused by job run, `eslint
// src/a src/b` was refused there three times in a row (2026-12-04).
// ponytail: a flag's value given apart from it (`--reporter dot`) reads as a target.
// What never ends is no heavy run either (runsForever): one rule, so the guard never sends the queue a
// run the queue refuses.
export function runsHeavy(words: readonly string[]): boolean {
  const program = commandProgram(words);
  if (program === null || runsForever(words) || words.some((word) => ASKS.test(word))) return false;
  const { name, rest } = program;
  if (program.runner) return wholeRun(rest.filter((word) => word !== 'run')) || rootedAtTop(program.script);
  if (TYPECHECKER.test(name)) return true;
  if (BUNDLER.test(name)) return rest[0] === 'build';
  if (LINTER.test(name)) return rest.some((word) => word === '.' || word === './') || severalFolders(rest) || (name === 'biome' && /^(?:check|lint|ci)$/.test(rest[0] ?? '') && rest.length === 1);
  if (name === 'playwright') return rest[0] === 'test' && wholeRun(rest.slice(1));
  // Compose's build, or its `up --build`: never `run` or `exec`, which run any command in a container,
  // and with no option before it, which can name another Docker host (`--context=prod`, `-H=ssh://…`).
  // Never `--push`, which sends the images to their registry: that ships.
  if (name === 'docker' || name === 'docker-compose') {
    const { after } = program;
    const compose = name === 'docker' ? (after[0] === 'compose' ? after.slice(1) : []) : after;
    if (words.some((word) => /^--push(?:=|$)/.test(word))) return false;
    return compose[0] === 'build' || (compose[0] === 'up' && words.includes('--build'));
  }
  if (BUILD_TOOL.test(name)) {
    const goal = (word: string) => BUILD_GOAL.test(word) && (!name.startsWith('mvn') || MAVEN_GOAL.test(word));
    return rest.some((word) => word !== 'clean') && rest.every(goal);
  }
  if (name === 'cargo') return /^(?:test|build|check)$/.test(rest[0] ?? '') && rest.length === 1;
  if (name === 'go') return /^(?:test|build|vet)$/.test(rest[0] ?? '') && rest.slice(1).every((word) => word === './...');
  if (!program.manager || rest.length === 0) return false;
  if (rest[0] === 'run' || rest[0] === 'run-script') return HEAVY_SCRIPT.test(rest[1] ?? '') && (wholeRun(rest.slice(2)) || rootedAtTop(program.script));
  return HEAVY_SCRIPT.test(rest[0]) ? wholeRun(rest.slice(1)) || rootedAtTop(program.script) : runsHeavy(program.script);
}

// A package manager's script that serves or watches and never ends: `pnpm dev`, `npm run start:api`,
// `pnpm test:watch`.
const SERVING_SCRIPT = /^(?:dev|start|serve|preview)(?::|$)|(?:^|:)watch(?::|$)/;

// Whether these words run something that never ends by design: a server, a watcher. The job queue
// refuses one (job-queue.ts): it would hold a machine-wide slot for good. A bundler bare or told to
// serve (`vite`, `next dev`, `next start`, `astro preview`); `docker compose up` until it is told -d.
export function runsForever(words: readonly string[]): boolean {
  const program = commandProgram(words);
  if (program === null) return false;
  if (words.some((word) => WATCH.test(word)) || (!program.manager && program.after.includes('-w'))) return true;
  const { name, rest } = program;
  if (BUNDLER.test(name)) return rest.length === 0 || /^(?:dev|start|serve|preview)$/.test(rest[0]);
  if (name === 'docker' || name === 'docker-compose') return rest.includes('up') && !words.some((word) => word === '-d' || word === '--detach');
  if (!program.manager || rest.length === 0) return false;
  if (rest[0] === 'run' || rest[0] === 'run-script') return SERVING_SCRIPT.test(rest[1] ?? '');
  return SERVING_SCRIPT.test(rest[0]) || runsForever(program.script);
}

// A redirect and its file, which no target is: `> out.log`, `2>/dev/null`, and the `2>` the line's
// split leaves of `2>&1`.
const REDIRECT = /\s*\d*[<>]+(?:&\d*)?(?:\s*[^\s<>]+)?/g;
// What opens before a simple command and closes after it: a subshell's or group's bracket, which the
// line's split leaves on its first and last part (`(pnpm exec vitest run 2>&1 | tail -8)`).
const BRACKETS = /^[({\s]+|[)}\s]+$/g;
// A command substitution given to a variable and nothing else, whose command is what runs (`V=$(ls -d
// node_modules/vitest)` runs ls, no vitest). One with a program after it runs that program
// (`TMPDIR=$(mktemp -d) pnpm test`), so it is left whole and read as an assignment.
const SUBSTITUTED = /^\s*\w+=\$\(([^)]*)\)?\s*$/;

// A simple command as its program is read: its redirects and brackets dropped. The brackets go first,
// or a substitution inside them (`(OUT=$(pnpm test))`) is no longer the whole part SUBSTITUTED reads.
const bareCommand = (part: string) => part.replace(REDIRECT, '').replace(BRACKETS, '').replace(SUBSTITUTED, '$1');

// Whether any simple command of a line, or of a command nested in one (allCommands), read bare,
// passes the test.
const anyCommand = (command: string, test: (bare: string) => boolean) => allCommands(command).some((part) => test(bareCommand(part)));

// Whether any reading of any simple command of a line (anyCommand, readings) has words that pass the test.
const anyReading = (command: string, test: (words: readonly string[]) => boolean) => anyCommand(command, (bare) => readings(bare).some(({ words }) => test(words)));

// Whether a command line starts something that never ends.
export const startsForever = (command: string) => anyReading(command, runsForever);

// Each reading of a bare command past its wrappers (pastWrappers, as every guard reads them): its text
// as written and its words.
const readings = (bare: string) => pastWrappers(bare).map((rest) => ({ rest, words: wordsOf(rest) }));

// Whether these words are a whole run that a file named on the line would make light.
const fedRun = (words: readonly string[]) => runsHeavy(words) && !runsHeavy([...words, 'a.test.ts']);

// Whether a command line hands a test runner or script its targets where no line says them, and a file
// named on the line would make it light: through xargs (`git diff --name-only | xargs npx vitest run`),
// or in a shell variable, a loop's (`for f in a.test.ts b.test.ts; do npx vitest run $f; done`, 13 of
// 214 direct runs in a day of new-crm, 2026-12-06). Without its targets it is the whole run; a loop
// starts the runner once per file, and over a glob it is the whole suite. The guard refuses it apart,
// asking for the files on one line, which run here (jobs-decision-12). One heavy whatever it is given
// (`xargs npx tsc --noEmit`) is handed back without xargs. A reading at or before xargs is never heavy
// (LAUNCHER leaves xargs out), so a heavy one is past it. A variable's words are read only when the
// line is light with them, so `pnpm test --reporter=$R` stays the whole run it is.
// ponytail: a target in `$( )` splits into words read as filters, and is let through.
// ponytail: read from the `$` and the word before it, not the loop, so a loop with a flag before its
// variable (`npx vitest run --silent $f`) is let through, and one file in a variable no loop sets
// (`npx vitest run "$TEST_FILE"`) is refused as a loop; reading the loop's own `for NAME in` fixes both.
// A word a variable fills that stands where a target does: not a flag's value (`-t "$NAME"` is a filter).
const variableTarget = (word: string, at: number, words: readonly string[]) => word.includes('$') && !/^-(?!-$)/.test(words[at - 1] ?? '');
const feedsHeavyRun = (command: string) => anyCommand(command, (bare) => readings(bare).some(({ words }) => (invocation(bare, 'xargs') !== null
  ? fedRun(words)
  : words.some(variableTarget) && !runsHeavy(words) && fedRun(words.filter((word, at) => !variableTarget(word, at, words))))));

// Whether a command line starts a heavy run, behind wrappers, a loop's `do` and xargs too (`timeout -s
// KILL 60 pnpm test`): what xargs or a variable will feed it is not on the line, so a runner given
// nothing else is read as the whole run it may be (feedsHeavyRun).
export const startsHeavyRun = (command: string) => anyReading(command, runsHeavy) || feedsHeavyRun(command);

// Whether a command line starts a heavy run rooted at the top (rootedAtTop), read as runsHeavy reads it:
// over what the program is given, so a package manager's own `--dir` is no runner's root. The guard
// never registers one, which would crawl the same folders at the job's cap: its refusal says to move
// the file instead.
const startsRootedRun = (command: string) => anyReading(command, (words) => runsHeavy(words) && rootedAtTop(commandProgram(words)?.script ?? []));

const CGROUP_PROCS = /cgroup\.procs\b/;
const CGROUP_WRITE = new RegExp(String.raw`${SHELL_REDIRECT}\s*["']?\S*${CGROUP_PROCS.source}`);

// Whether a command line moves work out of the pane's systemd scope: a `systemd-run` of its own, which
// reaches the user's manager over D-Bus and starts an uncapped scope anywhere, or a pid written into a
// cgroup's `cgroup.procs`, read in the line and in the files each command writes (writtenWords), so a
// quoted spelling (`> /sys/fs/cgroup/x/cgroup.pro''cs`) is the same file. The scope is no wall
// (jobs-decision-1); this is the rail.
export function leavesScope(command: string): boolean {
  return CGROUP_WRITE.test(command) || allCommands(command).some((part) => invocation(part, 'systemd-run') !== null
    || writtenWords(part).some((word) => CGROUP_PROCS.test(word)));
}

// What a job may hold: heavy runs and the `cd`s that reach their folder, with no redirect, command
// substitution, sudo, env or xargs. A `VAR=value` before the program is taken (`BUILD_PATH=/tmp/x npm run
// build`) when its value is no flag and names no code, as a flag's is read, and its name is not
// NODE_OPTIONS: that loads code into every node the run starts. One that sets only a heap is dropped
// before this reads the line (withoutHeap), as on Linux the job's scope already sets one
// (JOB_HEAP_FLAG); the refusal of any other names it, with the way to give one by hand. The words that
// choose how the program runs (launcherWords) hold no flag that evaluates code (`node --eval`,
// `npm --node-options --require`, `npx --package=…`, which fetches the program); that test reads only
// them, as a program's own `-p` or `-race` is no eval. A flag before the program gives it no value but
// a number (`--max-old-space-size=4096`, not `--inspect=0.0.0.0:9229`); a package manager's own
// (`--filter=web`) is not before it. No flag anywhere names code to load (`--config=…`, `=./x.mjs`,
// `=data:…`) or a flag of its own (`--node-options=--require=…`); any other value is the program's
// choice of what to check (`--reporter=dot`, `-count=1`).
// The job run door refuses anything else (job-queue.ts): its allow rule skips auto mode's classifier
// and the guards read only the outer line, so a job holding `git push --force` would run unjudged.
// ponytail: a program named by a path (`node ./x/vitest.mjs`) still counts, as a file the agent
// wrote; so does the package.json script `pnpm check` runs, which no reading of the line can judge.
const JOB_HOLDS = 'no other command, redirect, $( ), sudo, env or xargs, no NODE_OPTIONS= but a heap, which is dropped (on Linux'
  + ` each job's node already has ${JOB_HEAP_FLAG}; to set one anyway, put it before the program's .js file: node`
  + ' --max-old-space-size=N node_modules/typescript/bin/tsc), no VAR= whose value is a flag or a code file, no flag before the program that runs'
  + ' code or gives a value other than a number, and no flag naming a config, a code file or a flag of its own';
const SUBSTITUTES = /[<>`]|\$\(/;
const EVALUATES = /^-(?:[a-zA-Z]*[ecprS][a-zA-Z]*|-(?:eval|print|require|import|loader|experimental-loader|command|call|split-string|package))(?:=|$)/;
const LOADS_CODE = /^--?(?:c|config)(?:=|$)|=\s*(?:-|data:|.*\.(?:[mc]?[jt]sx?|sh)$)/;
// What runs the program under another user or another environment, or with targets read from its input,
// which a job has none of, so xargs would wait on it for good.
const RUNS_UNDER = /^(?:sudo|env|xargs)$/;

// The words before the program (`before`) and a package manager's own options before its script
// (`own`), and through its `exec` or `dlx` those of the program it runs: `pnpm --node-options=… exec
// node --eval=… vitest`. pnpm's `-r` is `--recursive` (`pnpm run -r test`), no code, so it is left
// out; bun's `-r` is `--preload` and stays.
function launcherWords(words: readonly string[]): { before: readonly string[]; own: readonly string[] } {
  const program = commandProgram(words);
  if (program === null) return { before: words, own: [] };
  const before = words.slice(0, words.length - program.after.length - 1);
  if (!program.manager) return { before, own: [] };
  const own = program.name === 'pnpm' ? program.own.filter((word) => word !== '-r') : program.own;
  const first = program.script[0];
  if (first === undefined || first === 'run' || first === 'run-script' || HEAVY_SCRIPT.test(first)) return { before, own };
  const inner = launcherWords(program.script);
  return { before: [...before, ...inner.before], own: [...own, ...inner.own] };
}

const NUMBER_VALUE = /=\d+(?:\.\d+)?$/;

const plainWord = (word: string) => (word.startsWith('-') ? !LOADS_CODE.test(word) : !word.includes('=') && !RUNS_UNDER.test(basename(word)));

const plainAssignment = (word: string) => !word.startsWith('NODE_OPTIONS=') && !LOADS_CODE.test(word);

function holdsOnlyHeavyRuns(part: string): boolean {
  if (SUBSTITUTES.test(part)) return false;
  if (invocation(part, 'cd') !== null) return true;
  const allWords = wordsOf(part);
  const index = allWords.findIndex((word) => !ASSIGNMENT.test(word));
  const programStart = index === -1 ? allWords.length : index;
  const words = allWords.slice(programStart);
  const { before, own } = launcherWords(words);
  return allWords.slice(0, programStart).every(plainAssignment) && words.every(plainWord)
    && ![...before, ...own].some((word) => EVALUATES.test(word))
    && before.every((word) => !word.includes('=') || NUMBER_VALUE.test(word)) && runsHeavy(words);
}

export const onlyHeavyRuns = (command: string) => simpleCommands(command).every(holdsOnlyHeavyRuns);

// A NODE_OPTIONS that sets only a heap, before a program (`NODE_OPTIONS=--max-old-space-size=12288 tsc`)
// or exported ahead of the line (`export NODE_OPTIONS=--max-old-space-size=6144 && pnpm check`): 4 of 8
// job run refusals in a sweep of 51 sessions (2026-12-02). It loads no code, and on Linux the job's own
// heap (JOB_HEAP_FLAG) fits the scope where a bigger one is killed by it, so the line is taken without
// it. Any other NODE_OPTIONS stays on the line, for onlyHeavyRuns to refuse.
const HEAP_ONLY = String.raw`NODE_OPTIONS=(["']?)--max-old-space-size=\d+\1`;
const EXPORTED_HEAP = new RegExp(String.raw`(?<=(?:^|[;&|(\n])\s*)export\s+${HEAP_ONLY}\s*(?:&&|;|\n|$)\s*`, 'g');
const HEAP_ASSIGNMENT = new RegExp(String.raw`(?<=(?:^|[;&|(\n])\s*(?:\w+=\S*\s+)*)${HEAP_ONLY}\s+`, 'g');
export const withoutHeap = (command: string) => command.replace(EXPORTED_HEAP, '').replace(HEAP_ASSIGNMENT, '').trim();

// The folder a `cd` before the line's first run moves to that is not there, from the folder the job
// starts in, or null. `cd backend && npm run type-check` registered from inside backend ended at once
// with exit 1 (j90, 2026-12-01). Reading stops at the first part that is no `cd`, as a build may make
// the folder (`pnpm build && cd dist && pnpm test`), and at a `cd` to a `$VAR` or through `-`, whose
// folder is not known here. A line with `||` is not read: `cd a || cd b` runs on in b when a is
// not there.
export function missingFolder(command: string, folder: string, exists: (path: string) => boolean): string | null {
  if (command.includes('||')) return null;
  for (const { target } of partsWithFolders(command, folder)) {
    if (target === null || target.includes('$') || target.split(/[\\/]/).includes('-')) return null;
    if (!exists(target)) return target;
  }
  return null;
}

// The heavy runs of a command line and the `cd`s before them, in order, each unwrapped from its
// `sh -c` or `find -exec` (allCommands), its subshell, and the wrappers its program is read past (as
// written, its first heavy reading that starts at no flag or number: `timeout 600 pnpm test` keeps
// its timeout, `stdbuf -o L pnpm test` and `xargs npx tsc` are their program), its redirects dropped (the job's log takes its output), joined by
// `&&`: the line the guard hands back, which onlyHeavyRuns takes. The rest of the line is left out.
// `withWrappers` keeps each heavy part's wrappers, to tell a line holding only them from one with more.
function heavyParts(command: string, withWrappers: boolean): string[] {
  return allCommands(command).flatMap((part) => {
    const bare = withoutHeap(bareCommand(part));
    if (invocation(bare, 'cd') !== null) return [bare];
    const heavy = readings(bare).find(({ words }) => !SKIPPED.test(words[0]) && runsHeavy(words));
    return heavy === undefined ? [] : [withWrappers ? bare : heavy.rest];
  });
}

export function heavyPart(command: string, withWrappers = false): string {
  const parts = heavyParts(command, withWrappers);
  while (parts.length > 0 && invocation(parts[parts.length - 1], 'cd') !== null) parts.pop();
  return parts.join(' && ');
}

// The line an agent registers the command with: its folder and environment go with it. `wait` holds
// the call until the job ends.
export const jobRunLine = (command: string, wait = false) => `node "$DASHBOARD_COMMAND" job run${wait ? ' --wait' : ''} -- ${posixQuoted(command)}`;

const END_TURN = 'then end your turn: the app runs it when the machine has room and types its exit code, last lines'
  + ' and log path into this session. Do not wait, poll or sleep for it.';

// A workflow subagent's way (the hook input carries `agent_id` in one): its turn's end returns to the
// session that started it, and a typed-in result reaches that session, never the subagent, so it waits
// on the job with --wait instead, in a call that holds nothing in the pane's memory.
const WAIT_IN_CALL = `in a call of its own with the Bash timeout at ${LONGEST_BASH_MS}: it waits until the app has run the job, a few`
  + ' at a time on the machine, then prints its exit code, last lines and log path. Do not poll or sleep for it.';

// Whether a hook's input is a workflow subagent's call: only one carries `agent_id`.
export const fromSubagent = (input: { agent_id?: unknown }) => typeof input.agent_id === 'string';

// The registration a refusal names, followed by what to do next: end the turn, or, in a subagent, wait.
export const registerLine = (command: string, subagent: boolean) => (subagent
  ? `${jobRunLine(command, true)} ${WAIT_IN_CALL}`
  : `${jobRunLine(command)}, ${END_TURN}`);

// The line a command is when it is a whole run and nothing else, the job the guard registers itself
// (jobs-decision-11), or null. A line with anything else, a redirect or a pipe to tail too, is
// refused as before: `sed -i … && pnpm test` registered alone would test the code before the edit.
export function loneHeavyRun(command: string): string | null {
  if (leavesScope(command) || !startsHeavyRun(command) || feedsHeavyRun(command) || startsRootedRun(command)) return null;
  const heavy = heavyPart(command);
  return onlyHeavyRuns(heavy) && heavy === withoutHeap(command) ? heavy : null;
}

// The refusal of a line the guard registered itself: `answer` is the app's, which names the job and
// says to end the turn.
export const registeredRefusal = (answer: string) => hookRefusal('Nothing ran in your call: a whole test suite, build,'
  + ` typecheck or lint runs in the app's job queue, and the guard registered it there for you, so do not register it again. ${answer}`);

// The refusal of a lone run the app would not take from the guard: the plain refusal's registration,
// with the app's reason. A subagent's call is never registered by the guard, so it names no wait.
export const unregisteredRefusal = (command: string, why: string) => hookRefusal('Nothing ran: a whole test suite, build,'
  + ` typecheck or lint runs in the app's job queue, never in your own call, and the guard's registration of \`${command}\` there was refused: ${why.replace(/\.?$/, '.')}`
  + ` Once that is fixed, register it with ${registerLine(command, false)}`);

// Whether the line is its heavy runs and nothing else, wrappers read past (`stdbuf -o L`) included.
const onlyTheRun = (command: string) => heavyPart(command, true) === withoutHeap(command);

// How a refusal opens: a line that held more than the run says the rest of it did not run either. 11
// of 26 refusals in a day chained an edit with a check (`sed -i … && npx vitest run`), and the edit was
// lost, sent again in full, or checked for by hand (2026-12-06). The rest may be only a read of the
// output (`pnpm check 2>&1 | tail -20`), so it is not called an edit.
const opening = (command: string) => (onlyTheRun(command) ? 'Nothing ran:'
  : 'Nothing on this line ran, the rest of it included: run anything but the check, other than reading its output, in a call of its own first.');

// Why a command line is no call of its own, worded for the agent, or undefined when it runs there: the
// guard's refusal (heavyRunGuard) and job run's of a line it does not take (jobRunRefusal) both read
// this, so the two never answer one command apart. `subagent` names registerLine's wait.
function heavyRunAdvice(command: string, subagent: boolean): string | undefined {
  const register = (line: string) => registerLine(line, subagent);
  if (leavesScope(command)) {
    return `Nothing ran: a command that leaves this pane's scope (systemd-run, cgroup.procs) is refused. A heavy run`
      + ` goes to the app's job queue: ${register('<command>')}`;
  }
  if (!startsHeavyRun(command)) return undefined;
  if (feedsHeavyRun(command)) {
    return `${opening(command)} xargs or a loop's variable hands a test runner or script files no line names, and without them`
      + ' it is the whole run, started once per file in a loop. Name the files on the line, one run for all of them, and'
      + ` they run here (\`npx vitest run a.test.ts b.test.ts\`), as do a filter and one folder; a whole run goes to the app's job queue: ${register('<command>')}`;
  }
  const heavy = heavyPart(command);
  if (!onlyHeavyRuns(heavy)) {
    return `${opening(command)} A whole test suite, build, typecheck or lint runs in the app's job queue, never in your`
      + ` own call, and job run takes only the run and the cd before it: ${JOB_HOLDS}. Drop that from \`${heavy}\` (cd to a`
      + ` folder in a call of its own first), then register the rest with ${register('<command>')}`;
  }
  if (startsRootedRun(command)) {
    return `${opening(command)} A test runner rooted at /, the home folder or /tmp crawls every file under it, even for one`
      + ' test file, past the memory a pane has: put the test file in the worktree and run it there with no root option.';
  }
  return `${opening(command)} A whole test suite, build, typecheck or lint runs in the app's job queue, a few at a time on`
    + ` the machine, never in your own call. Register it with ${register(heavy)} One test file, a filter or one folder`
    + ' runs here as before.';
}

// The hook's answer, as `board guard --jobs` prints it; undefined lets the call through.
// `subagent` when the call is a workflow subagent's, whose refusal names registerLine's wait.
export function heavyRunGuard(toolName: string, toolInput: unknown, subagent = false) {
  if (toolName !== 'Bash') return undefined;
  const advice = heavyRunAdvice(textField(toolInput, 'command').trim(), subagent);
  return advice === undefined ? undefined : hookRefusal(advice);
}

// Why job run refuses a line onlyHeavyRuns does not take: the guard's own refusal of that line, or,
// for a line the guard lets through, that it runs in the agent's own call. `npx eslint a.ts b.ts` was
// refused by job run with only what a job may hold, after the guard had let it through (2026-12-06).
export const jobRunRefusal = (command: string, subagent: boolean) => heavyRunAdvice(command, subagent)
  ?? 'job run takes only whole test suites, builds, typechecks and lints, and nothing on this line is one: files, a filter'
    + ' or one folder are a targeted run (`npx eslint a.ts b.ts`, `npx vitest run src/a.test.ts`), which runs in your own call.';

// What a subagent is told as it starts (the SubagentStart hook, guard-program.ts): the worker's line
// on heavy runs (HEAVY_RUNS) never reaches a subagent's prompt, and 15 of 26 refusals in a day were
// review and fix subagents running a suite in their own call (2026-12-06). It waits on its job, as its
// refusal says (registerLine).
const SUBAGENT_HEAVY_RUNS = `${HEAVY_RUN_KINDS}: register it with ${registerLine('<command>', true)} ${LIGHT_RUNS}`
  + ' Run an edit in a call of its own before the check.';

// The SubagentStart hook's answer, which Claude Code adds to the subagent's context.
export const SUBAGENT_START_ANSWER = JSON.stringify({ hookSpecificOutput: { hookEventName: 'SubagentStart', additionalContext: SUBAGENT_HEAVY_RUNS } });

const LONGEST_SHOWN = 160;

// A process's command line as a message names it, cut at LONGEST_SHOWN.
export const shownCommand = ({ commandLine }: Pick<RunningProcess, 'commandLine'>) => (commandLine.length > LONGEST_SHOWN ? `${commandLine.slice(0, LONGEST_SHOWN)}…` : commandLine);
