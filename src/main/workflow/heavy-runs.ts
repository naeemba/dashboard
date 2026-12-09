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
import { allCommands, HOME_WORD, feedsShell, heredocWord, hookRefusal, resolveWord, invocation, nestedCommands, parentheses, partsWithFolders, pastWrappers, pipelines, simpleCommands, textField, withoutHeredocBodies, WRAPPERS, wordsOf, writtenWords } from './hook-answer';
import { JOB_HEAP_FLAG } from '../processes/scope';
import type { RunningProcess } from './running-app-guard';
import { posixQuoted } from '../../shared/panes/shell';
import { HEAVY_RUN_KINDS, LIGHT_RUNS, LONGEST_BASH_MS, MOST_FOLDERS } from '../jobs/job-cli';
import { heavyRunsRule } from '../jobs/known-checks';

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
// those of them that are no flag and no root a root option is given (`rest`, rootValue), or null when they run
// none. `runner` is a test runner's name and `manager` a package manager's. `values` are the words of
// `rest` that may be a flag's value (flagValue).
export function commandProgram(words: readonly string[]) {
  let index = 0;
  while (index < words.length && (SKIPPED.test(words[index]) || ASSIGNMENT.test(words[index]) || LAUNCHER.test(basename(words[index])))) index += 1;
  if (index >= words.length) return null;
  const name = programName(words[index]);
  const after = words.slice(index + 1);
  const manager = MANAGER.test(name);
  const { own, script } = manager ? managerWords(name, after) : { own: [], script: after };
  const runner = RUNNER.test(name);
  const rest = script.filter((word, at) => !word.startsWith('-') && !rootValue(script, at, runner || manager));
  return { name, after, own, script, rest, runner, manager, values: new Set(script.filter((_, at) => flagValue(script, at))) };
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

// A source root named bare, which a runner reads as a filter matching every file under it.
const SOURCE_ROOT = /^(?:src|lib|app|apps|packages|tests?)$/;

// Whether a target is the project's root (`.`, `./`, `/`) or a source root: a folder one level down
// written as a path (`src/`, `./features`), or a SOURCE_ROOT bare. Any other bare word is a filter.
// ponytail: the worktree's root as an absolute path reads as a folder; the cwd would tell it.
function topTarget(word: string): boolean {
  const path = word.replace(/^\.\//, '').replace(/\/+$/, '');
  if (path === '' || path === '.') return true;
  return !/[/.:]/.test(path) && (path !== word || SOURCE_ROOT.test(path));
}

// Why what a test runner, linter or script is given is a whole run, or undefined when it is the
// targeted rerun that confirms a failure: files, a filter, or up to MOST_FOLDERS folders, none of them
// a topTarget (jobs-decision-13). More is most of a suite (`jest src/leads src/deals src/contacts
// src/users`). A word of `values` is a filter, never a topTarget.
function wholeRunReason(targets: readonly string[], values: ReadonlySet<string> = new Set()): string | undefined {
  if (targets.length === 0) return 'it names no file, filter or folder';
  const top = targets.find((word) => topTarget(word) && !values.has(word));
  if (top !== undefined) return `\`${top}\` is the project's root or a source root`;
  const folders = targets.filter((word) => FOLDER.test(word)).length;
  return folders > MOST_FOLDERS ? `it names ${folders} folders, and more than ${MOST_FOLDERS} count as a whole run` : undefined;
}

// A test runner's option naming the folder it crawls from: vitest's `--root`, `-r` and `--dir`, jest's
// `--rootDir` and `--roots`, pytest's `--rootdir`.
const ROOT_FLAG = /^(?:--root|-r|--dir|--rootDir|--rootdir|--roots)(?:=(.*))?$/;
// The ones naming where the runner starts, never what it runs, and the ones naming the folder it runs.
const STARTS_AT = /^(?:--root|--rootDir|--rootdir)$/;
const CRAWLS = /^(?:--dir|--roots)$/;

// Whether the word at `at` is no target but the folder a ROOT_FLAG given apart starts the runner at:
// any value of a STARTS_AT one, in any spelling (`--root . src/a.test.ts`, `--root web`), so with
// nothing else named it is the whole run, or a topTarget given to a CRAWLS one. A deeper folder there
// (`--dir src/features/board`) is the one folder it runs. `-r` is vitest's `--root` only to a test
// runner or a package manager's script (`testRunner`): to cargo it is `--release`.
function rootValue(words: readonly string[], at: number, testRunner: boolean): boolean {
  const flag = words[at - 1] ?? '';
  return (flag === '-r' ? testRunner : STARTS_AT.test(flag)) || (CRAWLS.test(flag) && topTarget(words[at]));
}

// The flags that take a value given apart from them: a filter or a project's name.
const VALUED_FLAG = /^(?:-[kmtg]|--(?:grep|project|testNamePattern|selectProjects))$/;

// Whether the word at `at` is a bare SOURCE_ROOT after a VALUED_FLAG, whose value it is
// (`pytest -k test tests/test_a.py`, `vitest run --project app src/a.test.ts`): it reads as a filter.
// After any other flag (`eslint --fix src`, `pytest -x tests`) it is the source root.
// ponytail: a valued flag VALUED_FLAG does not name (`--shard`) leaves a source root after it the
// whole run, refused; add the flag there.
const flagValue = (words: readonly string[], at: number) => SOURCE_ROOT.test(words[at]) && VALUED_FLAG.test(words[at - 1] ?? '');
// Whether a folder is a drive's or the filesystem's root, the home folder or one above it (`/home`), or
// /tmp. It is read as the shell would (`~/`, `$HOME` or another HOME_WORD, `/tmp/..`, Git Bash's `/d`); a relative one is
// never one of them, `$PWD` included. On Windows `relative` answers a path on another drive with that
// path itself, which is no folder above home.
function topFolder(folder: string): boolean {
  if (!/^(?:\/|[A-Za-z]:[\\/])/.test(folder) && !HOME_WORD.test(folder)) return false;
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

const WHOLE_PROJECT = 'it builds or checks the whole project';

// Why these words, a command typed or a process's argv, run a whole suite, build, typecheck or lint,
// worded to finish "`<run>` is a whole run: …", or undefined when they run none. A run naming what to
// run (`vitest run src/a.test.ts lib/payees`, `pnpm test -- board`, `cargo test name`) is the targeted
// rerun that confirms a failure, and is light (wholeRunReason); `go test ./...` is the whole module,
// and `eslint .` the whole repository. A linter is read as a runner is: light to the guard and refused
// by job run, `eslint src/a src/b` was refused there three times in a row (2026-12-04).
// ponytail: a flag's value given apart from it (`--reporter dot`) reads as a target.
// What never ends is no heavy run either (runsForever): one rule, so the guard never sends the queue a
// run the queue refuses.
export function heavyReason(words: readonly string[]): string | undefined {
  const program = commandProgram(words);
  if (program === null || runsForever(words) || words.some((word) => ASKS.test(word))) return undefined;
  const { name, rest } = program;
  const named = (targets: readonly string[]) => wholeRunReason(targets, program.values);
  const whole = (targets: readonly string[]) => named(targets)
    ?? (rootedAtTop(program.script) ? 'its root option is /, the home folder or /tmp' : undefined);
  if (program.runner) return whole(rest.filter((word) => word !== 'run'));
  if (TYPECHECKER.test(name)) return 'a typecheck reads the whole project';
  if (BUNDLER.test(name)) return rest[0] === 'build' ? WHOLE_PROJECT : undefined;
  if (LINTER.test(name)) {
    if (name === 'biome' && /^(?:check|lint|ci)$/.test(rest[0] ?? '') && rest.length === 1) return 'it names no file or folder';
    return rest.length === 0 ? undefined : named(rest);
  }
  if (name === 'playwright') return rest[0] === 'test' ? named(rest.slice(1)) : undefined;
  // Compose's build, or its `up --build`: never `run` or `exec`, which run any command in a container,
  // and with no option before it, which can name another Docker host (`--context=prod`, `-H=ssh://…`).
  // Never `--push`, which sends the images to their registry: that ships.
  if (name === 'docker' || name === 'docker-compose') {
    const { after } = program;
    const compose = name === 'docker' ? (after[0] === 'compose' ? after.slice(1) : []) : after;
    if (words.some((word) => /^--push(?:=|$)/.test(word))) return undefined;
    return compose[0] === 'build' || (compose[0] === 'up' && words.includes('--build')) ? 'it builds the images' : undefined;
  }
  if (BUILD_TOOL.test(name)) {
    const goal = (word: string) => BUILD_GOAL.test(word) && (!name.startsWith('mvn') || MAVEN_GOAL.test(word));
    return rest.some((word) => word !== 'clean') && rest.every(goal) ? WHOLE_PROJECT : undefined;
  }
  if (name === 'cargo') return /^(?:test|build|check)$/.test(rest[0] ?? '') && rest.length === 1 ? WHOLE_PROJECT : undefined;
  if (name === 'go') return /^(?:test|build|vet)$/.test(rest[0] ?? '') && rest.slice(1).every((word) => word === './...') ? WHOLE_PROJECT : undefined;
  if (!program.manager || rest.length === 0) return undefined;
  if (rest[0] === 'run' || rest[0] === 'run-script') return HEAVY_SCRIPT.test(rest[1] ?? '') ? whole(rest.slice(2)) : undefined;
  return HEAVY_SCRIPT.test(rest[0]) ? whole(rest.slice(1)) : heavyReason(program.script);
}

// Whether these words run a whole suite, build, typecheck or lint (heavyReason).
export const runsHeavy = (words: readonly string[]) => heavyReason(words) !== undefined;

// Whether these words run a check the queue knows: a whole run, or a runner, linter or script given
// what to run, which the same words naming the project's root as well would make whole (`npx eslint
// a.ts`, `vitest related --run` and 60 files). job run takes one beside a whole run, or alone when the
// agent chose to queue it (jobs-decision-14). `npx tsc --noEmit -p . && npx eslint a.tsx` was refused
// four times in 71 s, as part of it was targeted (2026-12-06).
// ponytail: a targeted `cargo test name`, `go test ./pkg` or `gradle test --tests X` reads as no check.
export const runsCheck = (words: readonly string[]) => runsHeavy(words) || runsHeavy([...words, '.']);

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

// The words of the whole run xargs or a variable feeds (feedsHeavyRun), without what it is fed, and the
// name of the first variable that fed it, or undefined when the line holds none.
function fedRunOf(command: string): { run: string[]; variable?: string } | undefined {
  for (const part of allCommands(command)) {
    const bare = bareCommand(part);
    const xargs = invocation(bare, 'xargs') !== null;
    for (const { words } of readings(bare)) {
      if (xargs && fedRun(words)) return { run: words };
      const named = words.filter((word, at) => !variableTarget(word, at, words));
      if (xargs || named.length === words.length || runsHeavy(words) || !fedRun(named)) continue;
      return { run: named, variable: /\$\{?(\w+)/.exec(words.find((word, at) => variableTarget(word, at, words)) ?? '')?.[1] };
    }
  }
  return undefined;
}
const feedsHeavyRun = (command: string) => fedRunOf(command) !== undefined;

// A `NAME=value` that is a command of its own (or exported), its value a literal: bare with no `$`,
// quote, backtick or operator, single-quoted, or double-quoted with no `$` or backtick. One set by `$(
// )` is no literal, and stays a variable the guard cannot read.
const LITERAL_ASSIGNMENT = /(?<=(?:^|[;&|(\n])\s*(?:export\s+)?)(\w+)=('[^']*'|"[^"$`\\]*"|[^\s;&|<>()$`'"\\]*)(?=\s*(?:[;&|)\n]|$))/;

// The line with each `$NAME` or `${NAME}` after a literal `NAME=value` read as that value, as the
// shell will: `T=src/a.test.tsx && vitest run $T` is a run of one file, not one fed by a variable
// (2026-12-07, an agent rewrote a 60-line heredoc to get past the guard). Not one before it, and none
// past the next `NAME=`, which sets it again (`T=a.test.ts && T=src && vitest run $T` runs src). One
// inside single quotes is read only when the assignment is exported: the shell leaves it as written,
// and the child shell that reads it (`bash -c 'vitest run $T'`) holds no variable that is not.
// Only an assignment that is a simple command of the line as the shared reader splits it: one in a
// heredoc's body or inside quotes (`echo 'a; T=x ;b'`) sets nothing.
// ponytail: a `'` inside double quotes (`"it's"`) opens a single-quoted span here, so a `$NAME` after
// it stays a variable and the line is refused as one fed by it; a quote-aware walk would read it.
export function withLiterals(command: string): string {
  const own = new Set(simpleCommands(withoutHeredocBodies(command)).map((part) => part.replace(/^export\s+/, '')));
  const assignment = new RegExp(LITERAL_ASSIGNMENT, 'g');
  let text = command;
  for (let match = assignment.exec(text); match !== null; match = assignment.exec(text)) {
    const [whole, name, value] = match;
    if (!own.has(whole)) continue;
    const literal = value.replace(/^(['"])([\s\S]*)\1$/, '$2');
    const exported = /\bexport\s+$/.test(text.slice(0, match.index));
    const from = assignment.lastIndex;
    const again = text.slice(from).search(new RegExp(String.raw`(?<![\w$])${name}=`));
    const to = again === -1 ? text.length : from + again;
    const use = String.raw`\$(?:${name}\b|\{${name}\})`;
    const read = (span: string) => span.replace(new RegExp(use, 'g'), () => literal);
    const between = text.slice(from, to).replace(new RegExp(`'[^']*'|${use}`, 'g'), (found) => (found.startsWith("'") && !exported ? found : read(found)));
    text = text.slice(0, from) + between + text.slice(to);
  }
  return text;
}

// The one run a loop over literal words would be, its variable given all of them
// (`for f in a.test.ts b.test.ts; do npx vitest run $f; done` is `npx vitest run a.test.ts
// b.test.ts`), or undefined for a glob, a variable, or no `for` loop over the variable that fed the
// run: another loop on the line holds none of its files.
function loopAsOneRun(command: string, run: readonly string[], variable = ''): string | undefined {
  const loop = variable === '' ? null : new RegExp(String.raw`\bfor\s+${variable}\s+in\s+([^;\n]*?)\s*(?:;|\n)\s*do\b`).exec(command);
  if (loop === null || /[*?[$`]/.test(loop[1])) return undefined;
  const words = [...run, ...wordsOf(loop[1])];
  return runsHeavy(words) ? undefined : words.join(' ');
}

// Whether a command line starts a heavy run, behind wrappers, a loop's `do` and xargs too (`timeout -s
// KILL 60 pnpm test`): what xargs or a variable will feed it is not on the line, so a runner given
// nothing else is read as the whole run it may be (feedsHeavyRun).
export const startsHeavyRun = (command: string) => anyReading(command, runsHeavy) || feedsHeavyRun(command);

// Whether a command line starts a heavy run rooted at the top (rootedAtTop), read as runsHeavy reads it:
// over what the program is given, so a package manager's own `--dir` is no runner's root. The guard
// never registers one, which would crawl the same folders at the job's cap: its refusal says to move
// the file instead.
const startsRootedRun = (command: string) => anyReading(command, (words) => runsHeavy(words) && rootedAtTop(commandProgram(words)?.script ?? []));

const CGROUP_PROCS = /(?:^|\/)cgroup\.procs$/;

// Whether a command line moves work out of the pane's systemd scope: a `systemd-run` of its own, which
// reaches the user's manager over D-Bus and starts an uncapped scope anywhere, or a pid written into a
// cgroup's `cgroup.procs`, read in the files each command writes (writtenWords), so a
// quoted spelling (`> /sys/fs/cgroup/x/cgroup.pro''cs`) is the same file. The scope is no wall
// (jobs-decision-1); this is the rail.
export function leavesScope(command: string): boolean {
  return allCommands(command).some((part) => invocation(part, 'systemd-run') !== null
    || writtenWords(part).some((word) => CGROUP_PROCS.test(word)));
}

// What a job may hold: checks (runsCheck) and the `cd`s that reach their folder, with no redirect, command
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

function holdsOnlyChecks(part: string): boolean {
  if (SUBSTITUTES.test(part)) return false;
  if (invocation(part, 'cd') !== null) return true;
  const allWords = wordsOf(part);
  const index = allWords.findIndex((word) => !ASSIGNMENT.test(word));
  const programStart = index === -1 ? allWords.length : index;
  const words = allWords.slice(programStart);
  const { before, own } = launcherWords(words);
  return allWords.slice(0, programStart).every(plainAssignment) && words.every(plainWord)
    && ![...before, ...own].some((word) => EVALUATES.test(word))
    && before.every((word) => !word.includes('=') || NUMBER_VALUE.test(word)) && runsCheck(words);
}

export const onlyChecks = (command: string) => simpleCommands(command).every(holdsOnlyChecks);

// A NODE_OPTIONS that sets only a heap, before a program (`NODE_OPTIONS=--max-old-space-size=12288 tsc`)
// or exported ahead of the line (`export NODE_OPTIONS=--max-old-space-size=6144 && pnpm check`): 4 of 8
// job run refusals in a sweep of 51 sessions (2026-12-02). It loads no code, and on Linux the job's own
// heap (JOB_HEAP_FLAG) fits the scope where a bigger one is killed by it, so the line is taken without
// it. Any other NODE_OPTIONS stays on the line, for onlyChecks to refuse.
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

// The first reading of a command's bare text that is a heavy run (or meets `test`), past the skipped
// programs: as written, its first heavy reading that starts at no flag or number.
const heavyReading = (bare: string, test = runsHeavy) => readings(bare).find(({ words }) => !SKIPPED.test(words[0]) && test(words));

// The heavy runs of a command line and the `cd`s before them, as a tree of the `( … )` subshells they
// ran in (subshellTree), a `sh -c` or `find -exec` body being one of its own, each read past the
// wrappers its program is (heavyReading: `timeout 600 pnpm test` keeps its timeout, `stdbuf -o L pnpm
// test` and `xargs npx tsc` are their program), its redirects dropped (the job's log takes its
// output). `heavyPart` writes the tree out with its brackets (written): the line the guard hands back,
// which onlyChecks takes. The rest of the line is left out.
// A `cd` holds until its subshell or `sh -c` body ends, read before bareCommand drops the brackets:
// one with no run after it there goes, so `(cd web && sed -i s/a/b/ x.ts) && pnpm test` hands back
// `pnpm test`, and one with a run keeps its brackets when a run follows them, so `(cd web && pnpm
// test) && pnpm lint` still runs its lint where the line did.
function heavyParts(command: string): Written[] {
  return subshellTree(simpleCommands(command), (part) => withoutHeap(bareCommand(part)), (bare, open, part) => {
    const current = open[open.length - 1];
    if (isCd(bare)) current.push(fromCdVerb(bare));
    else {
      const heavy = heavyReading(bare);
      if (heavy !== undefined) current.push(heavy.rest);
    }
    for (const nested of nestedCommands(part)) current.push(heavyParts(nested.command));
    return false;
  });
}

export const heavyPart = (command: string): string => written(withoutIdleCds(heavyParts(command)));

// The line an agent registers the command with: its folder and environment go with it. `wait` holds
// the call until the job ends.
export const jobRunLine = (command: string, wait = false) => `node "$DASHBOARD_COMMAND" job run${wait ? ' --wait' : ''} -- ${posixQuoted(command)}`;

const END_TURN = 'then end your turn: the app runs it when the machine has room and types its exit code, last lines'
  + ' and log path into this session. Do not wait, poll or sleep for it.';

// A workflow subagent's way (the hook input carries `agent_id` in one): its turn's end returns to the
// session that started it, and a typed-in result reaches that session, never the subagent, so it waits
// on the job with --wait instead, in a call that holds nothing in the pane's memory.
const WAIT_IN_CALL = `in a call of its own with the Bash timeout at ${LONGEST_BASH_MS}, never in the background or piped: it waits`
  + ' until the app has run the job, a few at a time on the machine, then prints its exit code first and last, the last lines'
  + ' and log path. Do not poll or sleep for it.';

// Whether a hook's input is a workflow subagent's call: only one carries `agent_id`.
export const fromSubagent = (input: { agent_id?: unknown }) => typeof input.agent_id === 'string';

// The registration a refusal names, followed by what to do next: end the turn, or, in a subagent, wait.
export const registerLine = (command: string, subagent: boolean) => (subagent
  ? `${jobRunLine(command, true)} ${WAIT_IN_CALL}`
  : `${jobRunLine(command)}, ${END_TURN}`);

// The line a command is when it holds a whole run and nothing a job may not hold (onlyChecks), the
// job the guard registers itself (jobs-decision-11), or null: `pnpm check`, or `npx tsc && npx eslint
// a.ts` with its targeted run (jobs-decision-14). A line with anything else, a redirect or a pipe to
// tail too, is refused as before: `sed -i … && pnpm test` registered alone would test the code before the edit.
export function loneHeavyRun(command: string): string | null {
  if (leavesScope(command) || !startsHeavyRun(command) || feedsHeavyRun(command) || startsRootedRun(command)) return null;
  const whole = withoutHeap(command);
  return onlyChecks(whole) ? whole : null;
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

const LONGEST_SHOWN = 160;
const cutShown = (text: string) => (text.length > LONGEST_SHOWN ? `${text.slice(0, LONGEST_SHOWN)}…` : text);

// A part of a line that is only a compound command's keyword and its words (`for f in a b`, `done`).
const COMPOUND = /^(?:(?:for|while|until|if|case)\s|(?:done|fi|esac)$)/;

// A line's pipelines, one that holds its heavy run inside a `sh -c` or `find -exec` given as that
// body's own (nestedCommands, as heavyParts and tripped read it): `bash -c 'sed -i … && pnpm test'`
// is the sed and the run, or the sed would go unnamed. Any other is left as written. A body is handed
// back in a subshell's brackets, which it is: a `cd` in it ends with it (besideRun).
const aroundRuns = (command: string): string[] => pipelines(command).flatMap((part) => {
  const bodies = simpleCommands(part).flatMap((simple) => nestedCommands(simple)).map((nested) => nested.command);
  return bodies.some(startsHeavyRun) ? bodies.flatMap((body) => aroundRuns(`(${body})`)) : [part];
});

const isCd = (part: string) => invocation(part, 'cd') !== null;

// A `cd` part from its verb on (invocation), the wrappers and brackets before it left to the subshell
// parentheses reads: `time (cd web` is `cd web`, which a hand-back writes inside its own brackets (#603).
const fromCdVerb = (part: string) => invocation(part, 'cd')?.rest ?? part;

// Commands and the `( … )` subshells they stand in, a subshell being a list of its own.
type Written = string | Written[];

// A subshell's commands without the `cd`s nothing runs behind; a subshell left empty or with no cd
// is spliced into its parent, and one that is all its parent holds is read as the parent, since
// nothing stands after it to move. `unwrap` false keeps that last one's brackets: a run stands after it.
function withoutIdleCds(items: readonly Written[], unwrap = true): Written[] {
  const kept = items.flatMap((item) => {
    if (typeof item === 'string') return [item];
    const inner = withoutIdleCds(item);
    return inner.some((each) => typeof each === 'string' && isCd(each)) ? [inner] : inner;
  });
  const idle = (item: Written | undefined) => typeof item === 'string' && isCd(item);
  while (idle(kept[kept.length - 1])) kept.pop();
  return unwrap && kept.length === 1 && typeof kept[0] !== 'string' ? kept[0] : kept;
}

// The `( … )` subshells a line's parts were written in (parentheses), a subshell being a list in its
// parent: `push` is given each part's text (`read`), the subshells open around it, innermost last, and
// the part, and ends the walk by returning true.
function subshellTree(parts: readonly string[], read: (part: string) => string, push: (text: string, open: Written[][], part: string) => boolean): Written[] {
  const root: Written[] = [];
  const open = [root];
  const enter = () => {
    const subshell: Written[] = [];
    open[open.length - 1].push(subshell);
    open.push(subshell);
  };
  for (const part of parts) {
    const text = read(part);
    const { before, after } = parentheses(part, isCd(text));
    for (let entered = 0; entered < before; entered += 1) enter();
    if (push(text, open, part)) break;
    for (let entered = 0; entered < after; entered += 1) enter();
    for (let left = after; left < 0 && open.length > 1; left += 1) open.pop();
  }
  return root;
}

// What a part's heredoc is: a body dropped as text, one fed to a shell as its script, or none.
type Heredoc = 'text' | 'shell' | undefined;

const written = (items: readonly Written[]): string => items.map((item) => (typeof item === 'string' ? item : `(${written(item)})`)).join(' && ');

// What stands before or after the first heavy run of a line's parts (aroundRuns) and is `named`, in
// the subshells it was written in (parentheses), behind the `cd`s before it: one inside `( … )` ends
// at the `)`, wherever that closes, so `(cd web && pnpm test && pnpm lint) && git add .` stages from
// the folder the line started in, and `pnpm test && (cd web && sed -i … x.ts) && git add .` keeps its
// brackets. Empty on a line with no heavy run. Before it, a subshell the run stands in is the run's
// folder, and one that closed first keeps its brackets: `(cd web && sed -i … x.ts) && pnpm test` runs
// the sed in them, or its call would leave the session in web for the job. A heredoc's opener whose
// body was dropped (`heredocOf` 'text') is left out before it: `cat > notes.md <<'EOF'` run as shown would
// write an empty file. After it, that opener is kept and said to run with its body (runAfter), or a
// commit goes in before the check. One fed to a shell (`heredocOf` 'shell', `bash <<'EOF'`) is left out
// on both sides: its body is already the `( … )` subshell after it, so the opener would run it twice.
// ponytail: leaving a shell-fed opener out drops its redirect, flags and prefix (`bash -e <<'EOF' >
// log.txt`), so the body handed back runs without them; keep the opener unless it is a bare `bash <<WORD`.
function besideRun(parts: readonly string[], named: (text: string) => boolean, heredocOf: (text: string) => Heredoc, side: 'before' | 'after'): string {
  let ran = false;
  const root = subshellTree(parts, (part) => part.replace(BRACKETS, ''), (text, open) => {
    if (startsHeavyRun(text)) ran = true;
    else if (isCd(text)) open[open.length - 1].push(fromCdVerb(text));
    else if (ran === (side === 'after') && named(text) && (heredocOf(text) === undefined || (side === 'after' && heredocOf(text) === 'text'))) open[open.length - 1].push(text);
    if (!ran || side === 'after') return false;
    for (let at = open.length - 1; at > 0; at -= 1) open[at - 1].splice(-1, 1, ...open[at]);
    return true;
  });
  return ran ? cutShown(written(withoutIdleCds(root, side === 'after'))) : '';
}

// The commands of a line beside its heavy runs, as written, a NODE_OPTIONS heap left out, each cut
// at LONGEST_SHOWN: what did not run either. `rest` is all of them once, in the line's order, for the
// refusal's opening. `before` stands before the line's first heavy run, with the `cd`s that set its
// folder, and runs first in a call of its own; `after` stands after it (`pnpm check && git push`),
// behind the `cd`s before the run that still hold there (besideRun), as the refused call never moved
// there, and runs once the job has ended, or the push would go out unchecked. A side is empty when it
// holds only `cd`s, which the run handed back keeps, only reads the run's output (`pnpm check 2>&1 |
// tail -20`), which shares its pipeline, or only sets variables, which a call of its own would lose.
// A redirect's `&` (`2>&1`, `&>`) is dropped first, as the split cuts there. `afterBody` is whether
// `after` holds a heredoc's opener whose body was dropped (`heredocOf` 'text', besideRun).
export const REDIRECT_AMPERSAND = /\d*>&\d*-?|&(?=>)/g;
function restOfLine(command: string, heredocOf: (text: string) => Heredoc): { rest: string; before: string; after: string; afterBody: boolean } {
  const named = (text: string) => text !== '' && !COMPOUND.test(text) && !wordsOf(text.replace(/^export\s+/, '')).every((word) => ASSIGNMENT.test(word));
  const read = aroundRuns(withoutHeap(command).replace(REDIRECT_AMPERSAND, ''));
  const parts = read.map((part) => part.replace(BRACKETS, '')).filter(named);
  const first = parts.findIndex(startsHeavyRun);
  const shown = (side: readonly string[]) => {
    const kept = side.filter((part) => !startsHeavyRun(part));
    while (kept.length > 0 && isCd(kept[kept.length - 1])) kept.pop();
    return cutShown(kept.join(' && '));
  };
  const rest = shown(parts);
  return {
    rest,
    before: first === -1 ? rest : besideRun(read, named, heredocOf, 'before'),
    after: besideRun(read, named, heredocOf, 'after'),
    afterBody: first !== -1 && parts.slice(first + 1).some((part) => heredocOf(part) === 'text'),
  };
}

// What tripped the guard on a line with a heavy run: its first heavy run, read as heavyReading reads it,
// and why it is one (heavyReason).
function tripped(command: string): string {
  for (const part of allCommands(command)) {
    const heavy = heavyReading(withoutHeap(bareCommand(part)));
    if (heavy !== undefined) return `\`${heavy.rest.trim()}\` is a whole run, as ${heavyReason(heavy.words)}`;
  }
  return 'the line holds a whole run';
}

// How a refusal opens: what tripped it, and on a line that held more than the run, the rest of it
// named as not run either, in the first sentence. 11 of 26 refusals in a day chained an edit with a
// check (`sed -i … && npx vitest run`), and the edit was lost, sent again in full, or checked for by
// hand (2026-12-06); 16 of 32 the next day, read as "the rest of it". The hook answers for the whole
// call, so the edit cannot run with only the check refused (jobs-decision-13).
const opening = (rest: string, why: string) => (rest === '' ? `Nothing ran: ${why}.` : `Nothing on this line ran, \`${rest}\` included: ${why}.`);

// What to do with each side of the rest (restOfLine), said before the registration.
const runBefore = (before: string) => (before === '' ? '' : `Run \`${before}\` first, in a call of its own, as you wrote it. `);
const runAfter = (after: string, body: boolean) => (after === ''
  ? ''
  : `Run \`${after}\`${body ? ', with its heredoc body as you wrote it,' : ''} only once the job has ended, never before it. `);

// Why a command line is no call of its own, worded for the agent, or undefined when it runs there: the
// guard's refusal (heavyRunGuard) and job run's of a line it does not take (jobRunRefusal) both read
// this, so the two never answer one command apart. The line is read with its literal variables
// substituted (withLiterals), and the lines it hands back are too: only here, as a literal assignment
// is a command of its own, so loneHeavyRun and onlyChecks never take a line holding one. A heredoc's
// body is text a command reads, so it is dropped before anything reads the line (withoutHeredocBodies):
// one holding `pnpm test` trips nothing and is never handed back, and one fed to `bash <<EOF` is kept
// as the subshell it runs in. A part opens one (`heredocOf`) only when withoutHeredocBodies closed its
// word: `git commit -m "a << b"` opens none. 'shell' when the body was a shell's script, 'text' else.
// ponytail: read by word, so a quoted `<< EOF` beside a real `<<EOF` heredoc counts as one too.
// `subagent` names registerLine's wait.
function heavyRunAdvice(written: string, subagent: boolean): string | undefined {
  const closed = new Set<string>();
  const command = withoutHeredocBodies(withLiterals(written), closed);
  const heredocOf = (text: string): Heredoc => {
    const word = heredocWord(text);
    if (word === undefined || !closed.has(word)) return undefined;
    return feedsShell(text) ? 'shell' : 'text';
  };
  const register = (line: string) => registerLine(line, subagent);
  if (leavesScope(command)) {
    return `Nothing ran: a command that leaves this pane's scope (systemd-run, cgroup.procs) is refused. A heavy run`
      + ` goes to the app's job queue: ${register('<command>')}`;
  }
  if (!startsHeavyRun(command)) return undefined;
  const { rest, before, after, afterBody } = restOfLine(command, heredocOf);
  const fed = fedRunOf(command);
  if (fed !== undefined) {
    const run = fed.run.join(' ');
    const why = `xargs or a loop's variable hands \`${run}\` files no line names, and without them it is the whole run,`
      + ' started once per file in a loop';
    const oneRun = loopAsOneRun(command, fed.run, fed.variable) ?? `${run} a.test.ts b.test.ts`;
    return `${opening(rest, why)} Name the files on the line, one run for all of them, and they run here (\`${oneRun}\`), as`
      + ` do a filter and up to ${MOST_FOLDERS} folders; a whole run goes to the app's job queue: ${register(run)}`;
  }
  const heavy = heavyPart(command);
  const opens = opening(rest, tripped(command));
  if (!onlyChecks(heavy)) {
    return `${opens} A whole test suite, build, typecheck or lint runs in the app's job queue, never in your`
      + ` own call, and job run takes only checks and the cd before them: ${JOB_HOLDS}. Drop that from \`${heavy}\` (cd to a`
      + ` folder in a call of its own first), then register the rest with ${register('<command>')}`;
  }
  if (startsRootedRun(command)) {
    return `${opens} A test runner rooted at /, the home folder or /tmp crawls every file under it, even for one`
      + ' test file, past the memory a pane has: put the test file in the worktree and run it there with no root option.';
  }
  // A line job run takes as it is, a targeted run beside the whole one, is handed back whole.
  const whole = withoutHeap(command);
  const takesWhole = onlyChecks(whole);
  const job = takesWhole ? whole : heavy;
  const sides = takesWhole ? '' : `${runBefore(before)}${runAfter(after, afterBody)}`;
  return `${opens} A whole test suite, build, typecheck or lint runs in the app's job queue, a few at a`
    + ` time on the machine, never in your own call. ${sides}Register it with ${register(job)}`
    + ` Files, a filter or up to ${MOST_FOLDERS} folders run here as before.`;
}

// The hook's answer, as `board guard --jobs` prints it; undefined lets the call through.
// `subagent` when the call is a workflow subagent's, whose refusal names registerLine's wait.
export function heavyRunGuard(toolName: string, toolInput: unknown, subagent = false) {
  if (toolName !== 'Bash') return undefined;
  const advice = heavyRunAdvice(textField(toolInput, 'command').trim(), subagent);
  return advice === undefined ? undefined : hookRefusal(advice);
}

// Whether any command of a line, read as heavyReading reads it, runs a check the queue knows (runsCheck).
const holdsKnownCheck = (command: string) => anyCommand(command, (bare) => heavyReading(withoutHeap(bare), runsCheck) !== undefined);

// Why job run refuses a line onlyChecks does not take: the guard's own refusal of that line, or, for a
// line the guard lets through, that it runs in the agent's own call, worded for a command the queue
// knows of no kind apart: `python3 tech_news.py --check` was told about targeted runs, 14 times in a
// day (2026-12-06).
export const jobRunRefusal = (command: string, subagent: boolean) => heavyRunAdvice(command, subagent)
  ?? (holdsKnownCheck(command)
    ? 'Nothing on this line is a whole test suite, build, typecheck or lint, and job run takes only checks and the cd'
      + ` before them: files, a filter or up to ${MOST_FOLDERS} folders are a targeted run (\`npx vitest run src/a.test.ts\`),`
      + ' which runs in your own call.'
    : `\`${cutShown(command)}\` is not a whole suite, build, typecheck or lint the job queue knows (such as`
      + ' `pnpm test`, `tsc`, `eslint .`, `cargo test`, `pytest`): run it in your own call.');

// What a subagent is told as it starts (the SubagentStart hook, guard-program.ts): the worker's line
// on heavy runs (HEAVY_RUNS) never reaches a subagent's prompt, and 15 of 26 refusals in a day were
// review and fix subagents running a suite in their own call (2026-12-06). It waits on its job, as its
// refusal says (registerLine).
const SUBAGENT_HEAVY_RUNS = `${HEAVY_RUN_KINDS}: register it with ${registerLine('<command>', true)} ${LIGHT_RUNS}`;

// The SubagentStart hook's answer, which Claude Code adds to the subagent's context: the queue's line
// in a project with a check it knows, else that its checks run in the subagent's own call
// (knowsChecks, jobs-decision-14).
export const subagentStartAnswer = (folder: string) => JSON.stringify({ hookSpecificOutput: {
  hookEventName: 'SubagentStart', additionalContext: heavyRunsRule(folder, SUBAGENT_HEAVY_RUNS),
} });

// A process's command line as a message names it, cut at LONGEST_SHOWN.
export const shownCommand = ({ commandLine }: Pick<RunningProcess, 'commandLine'>) => cutShown(commandLine);
