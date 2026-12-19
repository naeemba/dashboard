// What CI's board, version and README checks compare a pull request with: the commit of main its merge
// commit stands on, not the merge commit's first parent. A stacked pull request's base is another
// branch, whose board and version are main's as of that branch's own last merge of main, so against it
// the cards and the release main has had since read as the pull request's (workflow-rule-7).
// The one place main's merge base is found: `pnpm check` and `pnpm readme` (scripts/coverage.mjs) too.
import { execFileSync, spawnSync } from 'node:child_process';

// What main is: the local main of a worktree is as old as the worktree, so origin's comes first.
export const BASE_REFS = ['origin/main', 'main'];

// The merge base, from `git merge-base HEAD <ref>` run for each of BASE_REFS in turn: the first that
// found one, or undefined when none did.
export const mergeBase = (results) => results.find(({ status }) => status === 0)?.stdout.trim();

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });

// `mainReference` is a ref to main, `origin/main` in CI, and must be fetched with its history: CI
// throws without it, where a local check answers no files.
function mainBase(mainReference, cwd) {
  const base = mergeBase([spawnSync('git', ['merge-base', 'HEAD', mainReference], { cwd, encoding: 'utf8' })]);
  if (base === undefined) throw new Error(`No merge base with ${mainReference}: fetch it with its history.`);
  return base;
}

const namesChanged = (from, cwd) => git(cwd, 'diff', '--name-only', '-z', from, 'HEAD').split('\0').filter(Boolean);

export const filesChangedSinceMain = (mainReference, cwd) => namesChanged(mainBase(mainReference, cwd), cwd);

// The files a pull request's merge commit changes itself: changed against main's merge base and
// against its base branch too. The first alone counts a stacked pull request's base branch's files as
// its own; the second alone, main's newer files its merge of main carried in.
export function filesThePullRequestChanges(mainReference, cwd) {
  const againstBase = new Set(namesChanged('HEAD^1', cwd));
  return filesChangedSinceMain(mainReference, cwd).filter((file) => againstBase.has(file));
}

export const fileAtMainBase = (mainReference, file, cwd) => git(cwd, 'show', `${mainBase(mainReference, cwd)}:${file}`);
