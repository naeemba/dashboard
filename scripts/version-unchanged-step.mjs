// CI's way into version-unchanged.mjs, run on the pull request's merge commit with the repository's
// default branch, where releases bump the version, whatever the pull request's own base:
//   node scripts/version-unchanged-step.mjs "$DEFAULT_BRANCH"
/* global process, console */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mainBase } from './main-base.mjs';
import { versionRefusal } from './version-unchanged.mjs';

if (process.argv.length !== 3) {
  console.error('Usage: version-unchanged-step.mjs <default branch>');
  process.exit(1);
}
const basePackage = execFileSync('git', ['show', `${mainBase(`origin/${process.argv[2]}`)}:package.json`], { encoding: 'utf8' });
const base = JSON.parse(basePackage).version;
const head = JSON.parse(readFileSync('package.json', 'utf8')).version;
const refusal = versionRefusal(base, head);
if (refusal) {
  console.error(`::error file=package.json::${refusal}`);
  process.exit(1);
}
