// CI's way into board-unchanged.mjs, run on the pull request's merge commit with the repository's
// default branch, where every board write lands, whatever the pull request's own base:
//   node scripts/board-unchanged-step.mjs "$DEFAULT_BRANCH"
/* global process, console */
import { boardRefusal } from './board-unchanged.mjs';
import { filesChangedSinceMain } from './main-base.mjs';

if (process.argv.length !== 3) {
  console.error('Usage: board-unchanged-step.mjs <default branch>');
  process.exit(1);
}
const main = process.argv[2];
const refusal = boardRefusal(filesChangedSinceMain(`origin/${main}`), main);
if (refusal) {
  console.error(`::error::${refusal}`);
  process.exit(1);
}
