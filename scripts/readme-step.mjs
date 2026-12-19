// `pnpm readme`, one of `pnpm check`'s: the pull request README check of .github/workflows/readme.yml
// (workflow-decision-20) asked before the push, so a branch CI would refuse fails here with the same
// message. It reads the files the branch changes against main, committed or not, and the labels of
// the branch's open pull request when `gh` finds one, so a `readme-ok` label passes it here too.
// With a pull request it reads, as CI does, only the files its own commits change, not its stack's.
/* global process, console */
import { spawnSync } from 'node:child_process';
import { filesChangedAgainstMain, filesChangedSince, mainMergeBase } from './coverage.mjs';
import { filesCommittedOnlyOnHead } from './main-base.mjs';
import { pullRequestReadmeRefusal } from './release-checks.mjs';

const run = (command, ...args) => spawnSync(command, args, { encoding: 'utf8' });
const git = (...args) => run('git', ...args);

// The pull request is asked of GitHub only when it could pass a refusal. No gh, no sign-in or no pull
// request yet all read as none.
const pullRequest = () => {
  const found = run('gh', 'pr', 'view', '--json', 'labels,baseRefName',
    '--jq', '{ labels: [.labels[].name], base: .baseRefName }');
  return found.status === 0 ? JSON.parse(found.stdout) : undefined;
};

const files = filesChangedAgainstMain(git);
let refusal = pullRequestReadmeRefusal(files, []);
if (refusal) {
  const found = pullRequest();
  if (found !== undefined) {
    const ownFiles = [
      ...filesCommittedOnlyOnHead([mainMergeBase(git), `origin/${found.base}`]),
      ...filesChangedSince('HEAD', git),
    ];
    refusal = pullRequestReadmeRefusal(ownFiles, found.labels);
  }
}
if (refusal) {
  console.error(refusal);
  process.exit(1);
}
