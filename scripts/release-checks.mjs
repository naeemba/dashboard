// What scripts/release.sh decides, kept apart from the shell so each branch can be tested.
// release-checks-step.mjs is how the script asks.

// Why main cannot be released from, or '' when it can. A bump dispatches from main, so main has to be
// exactly origin/main. A resume pulls origin/main and builds it, and the run it watches pushed its
// release commit to main, so origin/main ahead of a clean main is the expected case: the install
// fast-forwards to it. Only commits main has and origin/main lacks are refused there.
//   mode      'bump' or 'resume'
//   branch    the checked-out branch, '' when detached
//   tree      'clean' or 'dirty'
//   relation  main against origin/main: 'same', 'behind' (an ancestor) or 'other' (ahead or diverged)
export function mainRefusal(mode, branch, tree, relation) {
  if (branch !== 'main') return 'check out main first; the release builds main.';
  if (tree !== 'clean') return 'main has uncommitted changes. Commit or remove them first.';
  if (relation === 'same') return '';
  if (mode === 'resume' && relation === 'behind') return '';
  if (mode === 'resume') return 'main has commits origin/main does not. Push or drop them, then resume.';
  return 'main is not origin/main. Pull or push until they match.';
}

// Where a GitHub Actions run stands, from `gh run ... --json status,conclusion`: 'pending' until it has
// completed, then 'green' or 'failed <conclusion>'. The CI gate and the wait for the Release run both
// ask this, so they agree on what green means.
export function runOutcome({ status, conclusion }) {
  if (status !== 'completed') return 'pending';
  return conclusion === 'success' ? 'green' : `failed ${conclusion}`;
}

// Where CI stands on a commit, from `gh run list ... --json status,conclusion`, every run on it: 'none' when
// there is none yet, the first failed one's outcome as soon as one has failed (nothing later turns it
// green), 'pending' while any is still going, so a release waits rather than stopping on a run not done,
// else 'green'.
export function ciOutcome(runs) {
  if (runs.length === 0) return 'none';
  const outcomes = runs.map(runOutcome);
  const failed = outcomes.find((outcome) => outcome.startsWith('failed'));
  if (failed) return failed;
  return outcomes.includes('pending') ? 'pending' : 'green';
}

// The jobs of `gh run view --json jobs` that failed: finished, and neither passed nor skipped.
function failedJobs(jobs) {
  return jobs.filter((job) => job.conclusion && job.conclusion !== 'success' && job.conclusion !== 'skipped');
}

// The names of a finished run's failed jobs, for the line release.sh stops with.
export function failedJobNames({ jobs }) {
  return failedJobs(jobs).map((job) => job.name).join(', ');
}

// The build legs to re-run when GitHub gave them no runner, or '' when the run has to stop. On
// 2026-12-01 three Release runs in a row had their macOS leg sit without a runner until it was
// cancelled, no step run, and each passed when re-run. So a first attempt whose failures are only
// such legs, and the publish job that fails because a leg did, is re-run once; a second attempt
// that fails stops like any other, and so does a run cancelled from the Actions tab, which finishes
// 'cancelled' where a runnerless leg's finishes 'failure'. From `gh run view --json conclusion,attempt,jobs`.
export function runnerlessLegs({ conclusion, attempt, jobs }) {
  if (attempt !== 1 || conclusion !== 'failure') return '';
  const failed = failedJobs(jobs);
  const isRunnerless = (job) => job.conclusion === 'cancelled' && job.steps.length === 0;
  if (failed.some((job) => job.name !== 'publish' && !isRunnerless(job))) return '';
  return failed.filter(isRunnerless).map((job) => job.name).join(', ');
}
