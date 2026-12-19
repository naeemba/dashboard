// What scripts/release.sh, the publish job in .github/workflows/release.yml,
// .github/workflows/release-retry.yml and .github/workflows/readme.yml decide, kept apart from the shell so each branch can be tested.
// release-checks-step.mjs is how each of them asks: a change here changes each of them.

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

// Whether a Release run other than `runId` is queued or going, from `gh run list --json
// databaseId,status`. A re-run joins Release's concurrency group, where GitHub keeps one pending run and
// cancels the other, so the retry waits for such a run rather than cancel a release someone dispatched.
export function otherRunGoing(runs, runId) {
  return runs.some((run) => run.databaseId !== runId && runOutcome(run) === 'pending');
}

// The jobs of `gh run view --json jobs` that failed: finished, and neither passed nor skipped.
function failedJobs(jobs) {
  return jobs.filter((job) => job.conclusion && job.conclusion !== 'success' && job.conclusion !== 'skipped');
}

// A build leg GitHub gave no runner: it cancels a hosted job no runner took after about 15 minutes, before
// any step ran ("The job was not acquired by Runner of type hosted even after multiple attempts").
// The macOS leg of the last four releases to 2026-12-03 ended this way, and passed when re-run.
// Only a build leg: a runnerless prepare or publish leaves no release to publish, so it is broken.
const isRunnerless = (job) => job.name.startsWith('build (') && job.conclusion === 'cancelled' && job.steps.length === 0;

const names = (jobs) => jobs.map((job) => job.name).join(', ');

// Every failed job but a runnerless build leg: the publish job keeps the release a
// draft on any, and release.sh stops on any (workflow-decision-17). From `gh run view --json jobs`.
export function brokenJobs({ jobs }) {
  return names(failedJobs(jobs).filter((job) => !isRunnerless(job)));
}

// The jobs GitHub gave no runner. With no broken job beside them, the release is published without
// their files and the Release retry workflow re-runs them (workflow-decision-17).
export function runnerlessLegs({ jobs }) {
  return names(jobs.filter(isRunnerless));
}

// What the Release retry workflow does next with a Release run, from `gh run view --json
// status,conclusion,attempt,createdAt,jobs`: 'pending' while it runs, or until GitHub starts the
// attempt after `rerunOf` (a re-run run reads as the finished attempt until then); 'done' once green;
// 'rerun <legs>' while only runnerless legs failed and the cap allows another attempt; else
// 'stop <why>'. `now` is an ISO time; the cap is the run's attempts, then the hours since it was made.
export function nextAttempt({ status, conclusion, attempt, createdAt, jobs }, rerunOf, now, maxAttempts, maxHours) {
  const outcome = runOutcome({ status, conclusion });
  if (outcome === 'pending' || attempt <= rerunOf) return 'pending';
  if (outcome === 'green') return 'done';
  const broken = brokenJobs({ jobs });
  if (broken) return `stop ${broken} failed or had no runner; re-run the failed jobs by hand`;
  const legs = runnerlessLegs({ jobs });
  if (!legs) return `stop the run ended ${conclusion} with no leg left without a runner`;
  if (attempt >= maxAttempts) return `stop ${legs} had no runner in ${attempt} attempts`;
  const hours = (Date.parse(now) - Date.parse(createdAt)) / 3_600_000;
  if (hours >= maxHours) return `stop ${legs} had no runner in ${maxHours} hours`;
  return `rerun ${legs}`;
}

// What makes a change one a person using the app would read about in README.md, by the files it
// changes. A test file never counts.
const userFacing = [
  ['a key or action', /^src\/shared\/keys\/[\w-]*actions\.ts$/],
  ['a setting', /^src\/shared\/settings\//],
  ['a screen or manager tab', /^src\/shared\/(keys\/modes|manager\/manager-sections)\.ts$/],
  ['a command verb or MCP tool', /^src\/main\/(.*-cli|command\/mcp-tools)\.ts$/],
  // keys-rule-2 has every key, mode or screen change update the help dialog, so a screen drawn only
  // under src/renderer/ still shows here.
  ['the help dialog', /^src\/renderer\/keys\/help\.ts$/],
  ['install or platform support', /^(forge\.config\.ts|scripts\/rebuild\.sh)$/],
];

// What makes these files user-facing, by userFacing's names, in its order; none for a test file.
function userFacingKinds(files) {
  const shipped = files.filter((file) => !file.endsWith('.test.ts'));
  return userFacing.filter(([, pattern]) => shipped.some((file) => pattern.test(file))).map(([kind]) => kind);
}

// The `git log` arguments, before the range, whose output changesFromLog reads.
export const logArguments = ['log', '--first-parent', '--format=%x1e%s%x1f%b%x1f', '--name-only'];

// The changes in a range, from `git` with logArguments: one per commit on main, a merged pull
// request titled `#<n> <its title>`, any other commit by its subject.
export function changesFromLog(log) {
  return log
    .split('\x1e')
    .filter(Boolean)
    .map((record) => {
      const [subject, body, files] = record.split('\x1f');
      const number = /^Merge pull request (#\d+)/.exec(subject)?.[1];
      return {
        title: number ? `${number} ${body.trim().split('\n')[0] || subject}` : subject,
        files: files.split('\n').filter(Boolean),
      };
    });
}

// Why a release since `tag` waits on README.md, or '' when it need not: some change is user-facing and
// none of them touched README.md. release.sh skips this with --readme-ok (workflow-decision-18).
export function readmeRefusal(changes, tag) {
  if (changes.some((change) => change.files.includes('README.md'))) return '';
  const lines = changes.flatMap(({ title, files }) => {
    const kinds = userFacingKinds(files);
    return kinds.length === 0 ? [] : [`  ${title} (${kinds.join(', ')})`];
  });
  if (lines.length === 0) return '';
  return [
    `README.md has not changed since ${tag}, and these change what a person sees or runs:`,
    ...lines,
    'Update the README in a pull request, or run again with --readme-ok if it needs nothing.',
  ].join('\n');
}

// The label that tells CI's README check a pull request needs no README change: --readme-ok's twin.
const readmeOkLabel = 'readme-ok';

// How pullRequestReadmeRefusal opens, which scripts/check.mjs finds it by in `pnpm readme`'s output.
export const README_UNCHANGED = 'README.md is unchanged';

// Why a pull request, by the files it changes itself since main's merge base and the labels it
// carries, waits on README.md, or '' when it need not: the release's question (readmeRefusal) asked
// before the merge, where the README is cheapest to write. Asked by .github/workflows/readme.yml.
export function pullRequestReadmeRefusal(files, labels) {
  if (labels.includes(readmeOkLabel) || files.includes('README.md')) return '';
  const kinds = userFacingKinds(files);
  if (kinds.length === 0) return '';
  return (
    `${README_UNCHANGED}, and this pull request changes what a person sees or runs (${kinds.join(', ')}). ` +
    `Update README.md here, or add the ${readmeOkLabel} label if it needs nothing (the release still asks, and --readme-ok answers it there).`
  );
}

// `pnpm readme`'s answer, the one CI would give: `pullRequest()` (labels and base branch, undefined
// with none) and `ownFiles(base)` (the files the branch's own commits and its uncommitted changes
// touch) are asked only when `stackFiles`, what it changes against main, holds a user-facing file.
// A README.md the base branch changed does not count for this branch, and neither does a file its
// commits changed and put back, so `ownFiles` is narrowed to `stackFiles`.
export function branchReadmeRefusal(stackFiles, pullRequest, ownFiles) {
  if (pullRequestReadmeRefusal(stackFiles.filter((file) => file !== 'README.md'), []) === '') return '';
  const found = pullRequest();
  if (found === undefined) return pullRequestReadmeRefusal(stackFiles, []);
  return pullRequestReadmeRefusal(ownFiles(found.base).filter((file) => stackFiles.includes(file)), found.labels);
}
