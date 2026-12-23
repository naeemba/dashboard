// CI's way into version-unchanged.mjs, run on the pull request's merge commit, first asking whether it
// brings main into a maintenance branch, where a moved version is only the symptom:
//   node scripts/version-unchanged-step.mjs "$BASE_BRANCH"
/* global process, console */
import { readFileSync } from 'node:fs';
import { baseLine, fileAtMainBase, mergedMainRefusal } from './main-base.mjs';
import { versionRefusal } from './version-unchanged.mjs';

if (process.argv.length !== 3) {
  console.error("Usage: version-unchanged-step.mjs <the pull request's base branch>");
  process.exit(1);
}
const line = baseLine(process.argv[2]);
const mergedMain = mergedMainRefusal(line);
if (mergedMain) {
  console.error(`::error::${mergedMain}`);
  process.exit(1);
}
const base = JSON.parse(fileAtMainBase(`origin/${line}`, 'package.json')).version;
const head = JSON.parse(readFileSync('package.json', 'utf8')).version;
const refusal = versionRefusal(base, head);
if (refusal) {
  console.error(`::error file=package.json::${refusal}`);
  process.exit(1);
}
