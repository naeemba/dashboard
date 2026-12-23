// The way into release-checks.mjs for scripts/release.sh, the publish job in
// .github/workflows/release.yml, .github/workflows/release-retry.yml and the pull request README check
// in .github/workflows/readme.yml. Prints the answer on stdout;
// the usage line below is the argument list.
/* global process, console */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  branchRefusal,
  brokenJobs,
  changesFromLog,
  ciOutcome,
  lastReleaseArguments,
  logArguments,
  makesLatest,
  nextAttempt,
  nextVersion,
  otherRunGoing,
  previousReleaseArguments,
  pullRequestReadmeRefusal,
  readmeRefusal,
  releaseCommitsOnTop,
  releasedTag,
  releaseTagsArguments,
  runOutcome,
  runnerlessLegs,
} from './release-checks.mjs';
import { baseLine, filesThePullRequestChanges, maintenanceBranches, runGit } from './main-base.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

// A log of a range can outgrow one argument, so it is read here.
const changesIn = (...range) => changesFromLog(git(...logArguments, ...range));

const [step, ...rest] = process.argv.slice(2);
if (step === 'branch' && rest.length === 4) {
  process.stdout.write(branchRefusal(...rest));
} else if (step === 'next' && rest.length === 2) {
  process.stdout.write(nextVersion(JSON.parse(readFileSync('package.json', 'utf8')).version, ...rest, maintenanceBranches(runGit)));
} else if (step === 'previous' && rest.length === 1) {
  process.stdout.write(git(...previousReleaseArguments(rest[0])).trim());
} else if (step === 'latest' && rest.length === 2) {
  process.stdout.write(String(makesLatest(...rest)));
} else if (step === 'released' && rest.length === 2) {
  process.stdout.write(releasedTag(git(...releaseTagsArguments(rest[0])), rest[1]));
} else if (step === 'readme' && rest.length === 0) {
  const last = git(...lastReleaseArguments).trim();
  process.stdout.write(readmeRefusal(changesIn(`${last}..HEAD`), last));
} else if (step === 'readme-pr' && rest.length === 2) {
  // Only the pull request's own files: the readme-ok label is read from it alone, not its stack.
  process.stdout.write(pullRequestReadmeRefusal(filesThePullRequestChanges(`origin/${baseLine(rest[1])}`), JSON.parse(rest[0])));
} else if (step === 'run' && rest.length === 1) {
  process.stdout.write(runOutcome(JSON.parse(rest[0])));
} else if (step === 'ci-commit' && rest.length === 0) {
  // Twenty is more releases than are ever cut in a row.
  process.stdout.write(git('rev-parse', `HEAD~${releaseCommitsOnTop(changesIn('--max-count=20', 'HEAD'))}`).trim());
} else if (step === 'ci' && rest.length === 1) {
  process.stdout.write(ciOutcome(JSON.parse(rest[0])));
} else if (step === 'busy' && rest.length === 2) {
  process.stdout.write(otherRunGoing(JSON.parse(rest[0]), Number(rest[1])) ? 'busy' : 'free');
} else if (step === 'runnerless' && rest.length === 1) {
  process.stdout.write(runnerlessLegs(JSON.parse(rest[0])));
} else if (step === 'broken' && rest.length === 1) {
  process.stdout.write(brokenJobs(JSON.parse(rest[0])));
} else if (step === 'retry' && rest.length === 5) {
  const [state, rerunOf, now, maxAttempts, maxHours] = rest;
  process.stdout.write(nextAttempt(JSON.parse(state), Number(rerunOf), now, Number(maxAttempts), Number(maxHours)));
} else {
  console.error("Usage: release-checks-step.mjs branch <bump|resume> <branch> <clean|dirty> <same|behind|other> | next <branch> <bump> | previous <bump, '' for a pushed tag> | latest <tag> <GitHub's latest tag> | released <branch> <the commit the run ran on> | readme | readme-pr <label names json> <the pull request's base branch> | run <gh status,conclusion json> | ci-commit | ci <gh run list status,conclusion json> | busy <gh run list databaseId,status json> <run id> | runnerless <gh run view jobs json> | broken <gh run view jobs json> | retry <gh run view status,conclusion,attempt,createdAt,jobs json> <attempt re-run, 0 for none> <now, ISO> <max attempts> <max hours>");
  process.exit(1);
}
