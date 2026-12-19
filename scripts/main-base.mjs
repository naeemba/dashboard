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

// The files a branch's own commits change: those on HEAD that none of `excluded` reaches, merges left
// out, as the release's `changesFromLog` leaves them out. A diff cannot answer this for a stacked pull
// request: a file its base branch and main both changed differs from main's merge base and from the
// base branch alike, though the pull request never touched it.
export function filesCommittedOnlyOnHead(excluded, cwd) {
  const log = git(cwd, 'log', '--no-merges', '--no-renames', '--name-only', '--format=', 'HEAD',
    ...excluded.map((reference) => `^${reference}`));
  return [...new Set(log.split('\n').filter(Boolean))];
}

// The files a pull request's merge commit (HEAD^1 its base branch) changes itself, for the README
// check, whose label is read from that pull request alone. Only those it still changes against main
// and against its base branch: the log also lists a file one commit changed and a later one put back,
// to main's version or to the base branch's.
export function filesThePullRequestChanges(mainReference, cwd) {
  const sinceMain = new Set(filesChangedSinceMain(mainReference, cwd));
  const sinceBase = new Set(namesChanged('HEAD^1', cwd));
  return filesCommittedOnlyOnHead([mainReference, 'HEAD^1'], cwd)
    .filter((file) => sinceMain.has(file) && sinceBase.has(file));
}

export const fileAtMainBase = (mainReference, file, cwd) => git(cwd, 'show', `${mainBase(mainReference, cwd)}:${file}`);
