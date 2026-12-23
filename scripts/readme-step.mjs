// `pnpm readme`, one of `pnpm check`'s: the pull request README check of .github/workflows/readme.yml
// (workflow-decision-20) asked before the push, so a branch CI would refuse fails here with the same
// message. It reads the files the branch changes against main, committed or not, and the labels of
// the branch's open pull request when `gh` finds one, so a `readme-ok` label passes it here too.
// With a pull request it reads, as CI does, only the files its own commits change, not its stack's.
/* global process, console */
import { spawnSync } from 'node:child_process';
import { filesChangedAgainstMain, filesChangedSince } from './coverage.mjs';
import { filesCommittedOnlyOnHead, lineMergeBase } from './main-base.mjs';
import { branchReadmeRefusal } from './release-checks.mjs';

const run = (command, ...args) => spawnSync(command, args, { encoding: 'utf8' });
const git = (...args) => run('git', ...args);

// No gh, no sign-in or no pull request yet all read as none.
const pullRequest = () => {
  const found = run('gh', 'pr', 'view', '--json', 'labels,baseRefName',
    '--jq', '{ labels: [.labels[].name], base: .baseRefName }');
  return found.status === 0 ? JSON.parse(found.stdout) : undefined;
};

// A file put back to the base branch's version is not the branch's own, as in CI's check.
const ownFiles = (base) => {
  const sinceBase = new Set(filesChangedSince(`origin/${base}`, git));
  return [...filesCommittedOnlyOnHead([lineMergeBase(git), `origin/${base}`]), ...filesChangedSince('HEAD', git)]
    .filter((file) => sinceBase.has(file));
};

const refusal = branchReadmeRefusal(filesChangedAgainstMain(git), pullRequest, ownFiles);
if (refusal) {
  console.error(refusal);
  process.exit(1);
}
