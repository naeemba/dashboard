// `pnpm readme`, one of `pnpm check`'s: the pull request README check of .github/workflows/readme.yml
// (workflow-decision-20) asked before the push, so a branch CI would refuse fails here with the same
// message. It reads the files the branch changes against main, committed or not, and the labels of
// the branch's open pull request when `gh` finds one, so a `readme-ok` label passes it here too.
/* global process, console */
import { spawnSync } from 'node:child_process';
import { filesChangedAgainstMain } from './coverage.mjs';
import { pullRequestReadmeRefusal } from './release-checks.mjs';

const run = (command, ...args) => spawnSync(command, args, { encoding: 'utf8' });
const files = filesChangedAgainstMain((...args) => run('git', ...args));

// The labels are asked of GitHub only when they could pass a refusal. No gh, no sign-in or no pull
// request yet all read as no labels.
const labels = () => {
  const pullRequest = run('gh', 'pr', 'view', '--json', 'labels', '--jq', '[.labels[].name]');
  return pullRequest.status === 0 ? JSON.parse(pullRequest.stdout) : [];
};
const refusal = pullRequestReadmeRefusal(files, []) && pullRequestReadmeRefusal(files, labels());
if (refusal) {
  console.error(refusal);
  process.exit(1);
}
