// CI's way into version-unchanged.mjs, run on the pull request's merge commit:
//   node scripts/version-unchanged-step.mjs "$DEFAULT_BRANCH"
/* global process, console */
import { readFileSync } from 'node:fs';
import { fileAtMainBase } from './main-base.mjs';
import { versionRefusal } from './version-unchanged.mjs';

if (process.argv.length !== 3) {
  console.error('Usage: version-unchanged-step.mjs <default branch>');
  process.exit(1);
}
const base = JSON.parse(fileAtMainBase(`origin/${process.argv[2]}`, 'package.json')).version;
const head = JSON.parse(readFileSync('package.json', 'utf8')).version;
const refusal = versionRefusal(base, head);
if (refusal) {
  console.error(`::error file=package.json::${refusal}`);
  process.exit(1);
}
