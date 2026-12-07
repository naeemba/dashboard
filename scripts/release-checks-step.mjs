// The way into release-checks.mjs for scripts/release.sh, the publish job in
// .github/workflows/release.yml, .github/workflows/release-retry.yml and the pull request README check
// in .github/workflows/readme.yml. Prints the answer on stdout;
// the usage line below is the argument list.
/* global process, console */
import { execFileSync } from 'node:child_process';
import {
  brokenJobs,
  changesFromLog,
  ciOutcome,
  logArguments,
  mainRefusal,
  nextAttempt,
  otherRunGoing,
  pullRequestReadmeRefusal,
  readmeRefusal,
  runOutcome,
  runnerlessLegs,
} from './release-checks.mjs';

// A log of a range can outgrow one argument, so it is read here.
const gitLog = (range) => execFileSync('git', [...logArguments, range], { encoding: 'utf8' });

const [step, ...rest] = process.argv.slice(2);
if (step === 'main' && rest.length === 4) {
  process.stdout.write(mainRefusal(...rest));
} else if (step === 'readme' && rest.length === 1) {
  process.stdout.write(readmeRefusal(changesFromLog(gitLog(`${rest[0]}..HEAD`)), rest[0]));
} else if (step === 'readme-pr' && rest.length === 1) {
  // CI checks out the pull request's merge commit, whose first parent is the base.
  const files = execFileSync('git', ['diff', '--name-only', '-z', 'HEAD^1', 'HEAD'], { encoding: 'utf8' });
  process.stdout.write(pullRequestReadmeRefusal(files.split('\0').filter(Boolean), JSON.parse(rest[0])));
} else if (step === 'run' && rest.length === 1) {
  process.stdout.write(runOutcome(JSON.parse(rest[0])));
} else if (step === 'ci' && rest.length === 1) {
  process.stdout.write(ciOutcome(JSON.parse(rest[0])));
} else if (step === 'busy' && rest.length === 2) {
  process.stdout.write(otherRunGoing(JSON.parse(rest[0]), Number(rest[1])) ? 'busy' : 'free');
} else if (step === 'runnerless' && rest.length === 1) {
  process.stdout.write(runnerlessLegs(JSON.parse(rest[0])));
} else if (step === 'broken' && rest.length === 1) {
  process.stdout.write(brokenJobs(JSON.parse(rest[0])));
} else if (step === 'retry' && rest.length === 5) {
  const [run, rerunOf, now, maxAttempts, maxHours] = rest;
  process.stdout.write(nextAttempt(JSON.parse(run), Number(rerunOf), now, Number(maxAttempts), Number(maxHours)));
} else {
  console.error('Usage: release-checks-step.mjs main <bump|resume> <branch> <clean|dirty> <same|behind|other> | readme <last release tag> | readme-pr <label names json> | run <gh status,conclusion json> | ci <gh run list status,conclusion json> | busy <gh run list databaseId,status json> <run id> | runnerless <gh run view jobs json> | broken <gh run view jobs json> | retry <gh run view status,conclusion,attempt,createdAt,jobs json> <attempt re-run, 0 for none> <now, ISO> <max attempts> <max hours>');
  process.exit(1);
}
