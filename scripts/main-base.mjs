// What CI's board and version checks compare a pull request with: the commit of main its merge commit
// stands on, not the merge commit's first parent. A stacked pull request's base is another branch,
// whose board and version are main's as of that branch's own last merge of main, so against it the
// cards and the release main has had since read as the pull request's (workflow-rule-7).
import { execFileSync } from 'node:child_process';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });

// `mainReference` is a ref to main, `origin/main` in CI, and must be fetched with its history.
export const mainBase = (mainReference, cwd) => git(cwd, 'merge-base', 'HEAD', mainReference).trim();

export const filesChangedSinceMain = (mainReference, cwd) =>
  git(cwd, 'diff', '--name-only', '-z', mainBase(mainReference, cwd), 'HEAD').split('\0').filter(Boolean);
