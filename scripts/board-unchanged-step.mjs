// CI's way into board-unchanged.mjs, run on the pull request's merge commit:
//   node scripts/board-unchanged-step.mjs "$BASE_BRANCH"
/* global process, console */
import { spawnSync } from 'node:child_process';
import { boardRefusal } from './board-unchanged.mjs';
import { baseLine, filesChangedSinceMain } from './main-base.mjs';

if (process.argv.length !== 3) {
  console.error("Usage: board-unchanged-step.mjs <the pull request's base branch>");
  process.exit(1);
}
const main = baseLine(process.argv[2], (...args) => spawnSync('git', args, { encoding: 'utf8' }));
const refusal = boardRefusal(filesChangedSinceMain(`origin/${main}`), main);
if (refusal) {
  console.error(`::error::${refusal}`);
  process.exit(1);
}
