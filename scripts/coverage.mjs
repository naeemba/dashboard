// The coverage line of `pnpm check`: how much of each code file the branch changed against main its
// tests run, so a new branch with no test shows before review does (workflow-rule-2). It rides on the
// check's own `pnpm test`, which vitest.config.mts turns coverage on for when CHECK_COVERAGE names the
// files, so it costs no second run. It never fails the check: a view has no test environment.
// It also holds the list of files the branch changes against main, which `pnpm readme`
// (scripts/readme-step.mjs) reads too.
import { label, plural, relativePath } from './check.mjs';

// The code a test could cover: the TypeScript and Node scripts under src/ and scripts/, not a test or
// a declaration.
export const coveredFile = (file) => /^(src|scripts)\/.+\.(ts|mjs)$/.test(file)
  && !/\.test\.(ts|mjs)$/.test(file) && !file.endsWith('.d.ts');

// What main is: the local main of a worktree is as old as the worktree, so origin's comes first.
export const BASE_REFS = ['origin/main', 'main'];

// The merge base, from `git merge-base HEAD <ref>` run for each of BASE_REFS in turn: the first that
// found one, or undefined when none did.
export const mergeBase = (results) => results.find(({ status }) => status === 0)?.stdout.trim();

// The files the branch changes against main, committed or not, untracked ones too, by `git`, which
// runs git with its arguments and answers spawnSync's result; none when no main is found.
// `diffArguments` go to `git diff` (`--diff-filter=d`).
export function filesChangedAgainstMain(git, ...diffArguments) {
  const base = mergeBase(BASE_REFS.map((ref) => git('merge-base', 'HEAD', ref)));
  if (base === undefined) return [];
  return [
    ...git('diff', '--name-only', ...diffArguments, base).stdout.split('\n'),
    ...git('ls-files', '--others', '--exclude-standard').stdout.split('\n'),
  ].filter(Boolean);
}

// Each changed file a test leaves partly unrun, from vitest's json-summary (absolute paths, undefined
// when vitest wrote none), with the line that heads them.
export function coverageLines(summary, changed, root) {
  if (changed.length === 0) return [`${label('coverage')}no code changed against main`];
  if (summary === undefined) return [`${label('coverage')}no report: vitest wrote none`];
  const files = Object.entries(summary).filter(([file]) => file !== 'total');
  const untested = files
    .filter(([, { lines, branches }]) => lines.covered < lines.total || branches.covered < branches.total)
    .map(([file, { lines, branches }]) => `${relativePath(root, file)}  ${lines.covered === 0
      ? 'no test runs it'
      : `${branches.covered} of ${branches.total} branches, ${lines.covered} of ${lines.total} lines`}`);
  const head = `${label('coverage')}${plural(files.length, 'changed file')}, ${untested.length} not fully tested`;
  return [head, ...untested];
}
