// `pnpm readme`, one of `pnpm check`'s: the pull request README check of .github/workflows/readme.yml
// (workflow-decision-20) asked before the push, so a branch CI would refuse fails here with the same
// message. It reads the files the branch changes against main, committed or not, and the labels of
// the branch's open pull request when `gh` finds one, so a `readme-ok` label passes it here too.
/* global process, console */
import { spawnSync } from 'node:child_process';
import { BASE_REFS, mergeBase } from './coverage.mjs';
import { pullRequestReadmeRefusal } from './release-checks.mjs';

const run = (command, ...args) => spawnSync(command, args, { encoding: 'utf8' });
const base = mergeBase(BASE_REFS.map((ref) => run('git', 'merge-base', 'HEAD', ref)));
const files = base === undefined ? [] : [
  ...run('git', 'diff', '--name-only', base).stdout.split('\n'),
  ...run('git', 'ls-files', '--others', '--exclude-standard').stdout.split('\n'),
].filter(Boolean);
// No gh, no sign-in or no pull request yet all read as no labels.
const pullRequest = run('gh', 'pr', 'view', '--json', 'labels', '--jq', '[.labels[].name]');
const labels = pullRequest.status === 0 ? JSON.parse(pullRequest.stdout) : [];

const refusal = pullRequestReadmeRefusal(files, labels);
if (refusal) {
  console.error(refusal);
  process.exit(1);
}
