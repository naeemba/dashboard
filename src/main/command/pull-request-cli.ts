// The `pr` noun: a pull request landed as a command instead of steps a session copies out of a prompt.
// A review worker with merging on runs it too (reviewPrompt in ship/review.ts). Note the head
// commit, wait for every check on it, merge that commit and no other. It is a merge by whoever runs it,
// so review.autoMerge, which gates only what a review worker does unasked, does not gate it. `pr wait`
// is the same wait without the merge, so nobody hand-rolls a sleep and gh loop around CI.

import { NO_HOOKS } from '../app/git';
import { readUntilAnswered } from '../app/read-once';
import { failureLine } from './failure-line';
import { readFlagWords } from './flags';
import { isWriteVerb, onePullRequest, parseWriteCommand, type ParsedWrite, WRITE_HELP, WRITE_LINES } from './pull-request-write-cli';
import { type GitHubPorts, isNetworkError, lines, type ProgramAnswer, retried, RETRY_MINUTES, RETRY_WAITS_MS } from './gh-answer';
import { checksRunning, onlySkipped } from '../board/pull-request-status';
import { workflowRuns } from './workflow-triggers';
import { baseMoved, BASE_MOVED_TRIES, BASE_MOVED_WAIT_MS } from './base-moved';
import { changedFilesWords, conflictAnswer, type ConflictAnswer, conflicting, type Conflicts, pullRequestPlace, type PullRequestPlace, readHead, stateAndHead } from './pull-request-head';
import { failedChecks } from './failed-checks';

// How many times one land hands a conflict to the branch's agent, and how long it waits on pushes in all,
// across every hand-off: well inside the two-hour background run (LONGEST_BACKGROUND_RUN), so the land
// prints its own verdict before it is stopped and rerun, which would send /pr-conflicts again.
// ponytail: counts only the push waits, not CI between them; a clock deadline if CI eats the margin.
export const HAND_OFFS = 3;
export const NEW_HEAD_POLL_MS = 60_000;
export const NEW_HEAD_WAIT_MS = 90 * 60_000;

export const PULL_REQUEST_USAGE = `pr — open, mark, comment on, wait on or land a pull request of the project you are in

  pr wait <number|url|branch> [--project <name|aka>]
  pr land <number|url|branch> [--keep] [--project <name|aka>]
${WRITE_LINES}

wait notes the pull request's head commit and waits for every check on it (gh pr checks --watch),
merging nothing. A head that moved during the watch, which follows the head, is waited on from
the start, after a line \`the head moved from <old> to <new> during the wait; waiting on <new>\`.
land waits the same, then merges that commit: gh pr merge --merge --match-head-commit <sha>, so a
push after the wait is refused rather than merged unchecked. A check still queued once the watch
ends is watched again a minute on, and so is a workflow run on the head that has reported no check
yet (queued behind a busy runner). No checks reported a minute after asking, or only skipped ones,
which are no run, is refused on a draft, since a repository's CI may skip one. On a ready one
it passes in a repository whose recently merged pull requests reported no check (unless its own
checks skipped, which is CI), or whose checks all came from
GitHub Actions when no workflow's pull_request or push filters (branches, paths) match its
changed files, each workflow read at the head and at the base; anywhere else it is refused, since
its CI did not start on that commit (a push, or gh pr merge by hand, if it never will). A ready
one with no checks is not kept the minute where nothing is coming: no workflow runs on the change,
no outside service reported on the merged pull requests, and its head commit is over a minute old.
A pull request GitHub says conflicts with its base is refused at once, naming the files, since CI
does not run on it. A merge call that fails is checked against the pull request: merged at that
commit is merged. One refused because the base branch moved (another land merged) starts the land
over ${BASE_MOVED_WAIT_MS / 1000} seconds on, at most ${BASE_MOVED_TRIES} times: the head read again,
waited on, merged.
A conflict git merges cleanly (GitHub ignores a merge driver in .gitattributes) is merged and
pushed to the branch by wait and land themselves, printing \`merged <remote>/<base> into <branch>
cleanly at <sha>\`. A land whose checks had passed merges that merge without waiting on CI again,
since it adds only what the base gained. A land that finds a real conflict sends /pr-conflicts to the agent
working its branch (pane conflicted), prints \`sent /pr-conflicts <n> to <pane>\`. Either then waits
for a new head commit and starts over, at most ${HAND_OFFS} times and ${NEW_HEAD_WAIT_MS / 60_000}
minutes of waiting in all; a real conflict on a wait, or a land with no agent on the branch, stops
at the conflict. A network error on any gh call is tried again for about ${RETRY_MINUTES} minutes,
waiting longer each time. A failed check is printed as each failing check's name and link, its
job's log lines naming a test or an assertion, and whether each test file they name is in the diff.
The last line is the verdict: \`merged <n> at <sha>\`, \`checks passed on
<sha>\`, \`conflicts with <base>: <files>\`, or why not. The wait is as long as CI takes: run it in
the background with the longest timeout allowed; one stopped at that limit has not failed, run it
again. Once merged, the checkout on the base branch (the project's own, or the worktree that has it)
is fast-forwarded when it has nothing uncommitted, so no git pull is needed after, and the worker
pane on its branch is released, unless it is the pane the land runs in: a line before the verdict
says \`released <pane>\`, and the verdict ends \`kept <pane> (<why>); pane finish <pane> once it is
done\` for one kept (the keyboard, a question, mid-turn, typed into by you, or no main handed it
work). --keep merges without releasing it. It runs in the project of the folder you are in, or with
--project in that project's folder from ~/.dashboard/projects.yaml.

${WRITE_HELP}`;

export type PullRequestVerb = 'wait' | 'land';
type Parsed =
  | { ok: true; verb: PullRequestVerb; target: string; keep: boolean }
  | { ok: true; write: ParsedWrite }
  | { ok: false; message: string };

// The words after `pr`, with --project already taken out by boardTarget, as `board` takes it.
export function parsePullRequestCommand(commandArguments: readonly string[]): Parsed {
  const [verb, ...words] = commandArguments;
  if (verb === undefined) return { ok: false, message: PULL_REQUEST_USAGE };
  if (isWriteVerb(verb)) return parseWriteCommand(verb, words);
  if (verb !== 'land' && verb !== 'wait') return { ok: false, message: `no such command: ${verb}\n\n${PULL_REQUEST_USAGE}` };
  const read = readFlagWords(words, [], verb === 'land' ? ['keep'] : []);
  // `pr land --help`, or any flag where the pull request goes, would reach gh as the pull request.
  if ('message' in read || read.positional.some((word) => word.startsWith('-'))) return { ok: false, message: PULL_REQUEST_USAGE };
  const target = onePullRequest(read);
  if (target === null) return { ok: false, message: `pr ${verb} takes one pull request: its number, url or branch` };
  return { ok: true, verb, target, keep: read.flags.length > 0 };
}

// A landed pull request says the branch it merged into, for the fast-forward after (fast-forward-checkout.ts).
// One that conflicts says its base and head (pull-request-head.ts).
// A landed one says its head branch too, whose worker pane the app is asked to release (releaseLanded).
// One whose branch got a clean merge pushed says to pull it, after whichever verdict is printed (pullFirst).
// One whose head moved during the wait says from which to which, before whichever verdict (movedFrom).
export type LandAnswer = ConflictAnswer & { base?: string; branch?: string; pull?: string; moved?: string };

// gh's words for a pull request whose CI has not started, or that runs none.
const NO_CHECKS = 'no checks reported';
export const NO_CHECKS_WAIT_MS = 60_000;
const reportsNoChecks = (answer: ProgramAnswer) => !answer.ok && answer.output.includes(NO_CHECKS);

const lost = (answer: ProgramAnswer, doing: string): ProgramAnswer => ({ ok: false, output: `${answer.output}\n\nlost gh's answer for ${RETRY_MINUTES} minutes ${doing}; nothing is merged, run it again` });

// A gh call that only reads, tried again on a network error as long as RETRY_WAITS_MS lasts.
const patiently = (ports: GitHubPorts, words: string[]) => retried(ports, words);

// The head's checks as gh printed them, or undefined when they do not parse.
const headRollup = (answer: ProgramAnswer): unknown => {
  const { checks } = readHead(answer);
  if (!answer.ok || checks === '') return [];
  try {
    return JSON.parse(checks);
  } catch {
    return undefined;
  }
};
// gh pr checks --watch passes a head whose checks all skipped; that is no run yet (onlySkipped). Checks
// gh printed that do not parse are no run either, so a misread never passes as green.
const headChecksSkipped = (answer: ProgramAnswer) => {
  const rollup = headRollup(answer);
  return rollup === undefined || onlySkipped(rollup);
};

// How many checks the last few merged pull requests of the pull request's own repository reported (read
// from its url, since a url target may name another repository than the folder's): none is a repository
// without CI on pull requests. It asks the pull requests, not Actions, so CI on a push trigger or from an
// outside service counts, and Dependabot or Pages workflows that never report on a pull request do not.
// Printed as `<checks> <not from Actions>`: a check with no workflow name came from an outside service
// or a commit status, whose triggers no workflow file says.
const recentCheckCount = (repository: string) => ['pr', 'list', '--repo', repository, '--state', 'merged', '--limit', '20', '--json', 'statusCheckRollup', '-q', '[.[].statusCheckRollup[]] | "\\(length) \\(map(select((.workflowName // "") == "")) | length)"'];

// The first workflow that would start on the pull request's changes, or none: a failed gh answer is
// returned as it is. Every workflow is read at the head commit and at the base branch, and any copy
// running counts: pull_request runs the merge commit's copy and pull_request_target the base's, so
// one the base gained or changed since the branch was cut counts as well as one the head changes.
async function workflowToRun(ports: GitHubPorts, pull: PullRequestPlace, sha: string, base: string, branch: string): Promise<ProgramAnswer & { workflow?: string }> {
  const api = (path: string, ...words: string[]) => patiently(ports, ['api', '--hostname', pull.host, `repos/${pull.name}/${path}`, ...words]);
  const files = await patiently(ports, changedFilesWords(pull));
  if (!files.ok) return files;
  const change = { base, branch, files: lines(files.output) };
  const copies: { workflow: string; ref: string }[] = [];
  for (const ref of [sha, encodeURIComponent(base)]) {
    const listed = await api(`contents/.github/workflows?ref=${ref}`, '-q', '.[] | select(.type == "file") | .path | select(test("\\\\.ya?ml$"))');
    // No workflows folder at that ref is no workflows there, not a failed read.
    if (!listed.ok && listed.output.includes('HTTP 404')) continue;
    if (!listed.ok) return listed;
    copies.push(...lines(listed.output).map((workflow) => ({ workflow, ref })));
  }
  for (const { workflow, ref } of copies) {
    const text = await api(`contents/${workflow}?ref=${ref}`, '-H', 'Accept: application/vnd.github.raw');
    if (!text.ok) return text;
    if (workflowRuns(text.output, change)) return { ok: true, output: '', workflow };
  }
  return { ok: true, output: '' };
}

// What is asked of the repository about a head with no checks, each answered once however many ask:
// the wait, before its minute, and whyNoneRan after. recentCheckCount's answer, and its two counts.
// committed is when the head commit was made, as an ISO date.
type Asked = { recentChecks(): Promise<ProgramAnswer>; toRun(): Promise<ProgramAnswer & { workflow?: string }>; committed(): Promise<ProgramAnswer> };
const checkCounts = (answer: ProgramAnswer) => answer.output.trim().split(' ');

// What the wait found: every check passed on the noted commit, or the answer to print. A failure's
// detail comes first and its verdict last, so the last line is always the one to read. moved is a line
// per head the wait started over from, printed before the verdict.
// noChecks is why nothing had to run: a repository with no CI, or no workflow that runs on the change.
// checkedBelow is the head the land's clean merge of the base went onto, whose checks passed: this one's
// are not waited on (command-decision-18).
type Passed = { ok: true; sha: string; base: string; branch: string; url: string; noChecks?: string; moved?: string; checkedBelow?: string };
type Checked = Passed | LandAnswer;

// A clean merge the land pushed (merge) onto a head whose checks passed (checked). That merge, and only
// that commit, is merged without waiting on its checks (command-decision-18).
type PushedOnChecked = { merge: string; checked: string };

// A line a wait that started over prints before whatever the new wait says.
const saidFirst = <T extends { moved?: string }>(line: string, answer: T): T => ({ ...answer, moved: `${line}\n${answer.moved ?? ''}` });
const movedFrom = (from: string, to: string, checked: Checked): Checked => saidFirst(`the head moved from ${from} to ${to} during the wait; waiting on ${to}`, checked);

// What wait and land do once the checks passed, with the heads the wait moved through kept for the verdict.
async function onceChecked(ports: CheckPorts, target: string, then: (passed: Passed) => LandAnswer | Promise<LandAnswer>, pushedOnChecked?: PushedOnChecked): Promise<LandAnswer> {
  const checked = await checksPassed(ports, target, { pushedOnChecked });
  if (!('sha' in checked)) return checked;
  const answer = await then(checked);
  return checked.moved === undefined ? answer : { ...answer, moved: `${checked.moved}${answer.moved ?? ''}` };
}

// What `pr wait` and `pr land` tell the pane pool around their wait on the checks (workers-decision-11):
// the slot given back while the checks run, and asked for again once they are done, which may wait
// for room. Both nothing outside a main's worker pane.
export type CiSlot = { giveBack(): Promise<void>; reclaim(): Promise<void> };
export type CheckPorts = GitHubPorts & { slot?: CiSlot };

// The wait on the checks, with the slot given back for as long as it lasts, however it ends.
async function slotGivenBack<T>(ports: CheckPorts, wait: () => Promise<T>): Promise<T> {
  await ports.slot?.giveBack();
  try {
    return await wait();
  } finally {
    await ports.slot?.reclaim();
  }
}

// How checksPassed goes on. read: a head already read (the one a moved wait read last), not asked for
// again. waitedOnSkipped: the minute after a head whose checks all skipped has been waited out once
// already.
type Going = { read?: ProgramAnswer; waitedOnSkipped?: boolean; pushedOnChecked?: PushedOnChecked };

// A workflow run on the head that has not finished. One queued behind a busy runner reports no check
// until a runner takes it: seen, new-crm's one self-hosted runner, refused as CI that never started.
async function runWaiting(ports: GitHubPorts, pull: PullRequestPlace | undefined, sha: string): Promise<boolean> {
  if (pull === undefined) return false;
  const waiting = await patiently(ports, ['run', 'list', '--repo', `${pull.host}/${pull.name}`, '--commit', sha, '--json', 'status', '-q', '[.[] | select(.status != "completed")] | length']);
  return waiting.ok && /^[1-9]/.test(waiting.output.trim());
}

async function checksPassed(ports: CheckPorts, target: string, going: Going = {}): Promise<Checked> {
  const { read, waitedOnSkipped = false, pushedOnChecked } = going;
  const head = read ?? await patiently(ports, stateAndHead(target));
  if (isNetworkError(head)) return lost(head, `reading ${target}`);
  if (!head.ok) return head;
  const { state, sha, base, url, branch, draft } = readHead(head);
  if (state !== 'OPEN') return { ok: false, output: `pull request ${target} is ${state.toLowerCase()}, not open` };
  const pull = pullRequestPlace(url);
  // A head anybody pushed since, even a merge onto the same checked head, is waited on.
  const checkedBelow = pushedOnChecked?.merge === sha ? pushedOnChecked.checked : undefined;
  // CI does not run on a pull request that conflicts: waiting on it would end in "no checks reported".
  if (conflicting(head)) return conflictAnswer(target, { base, sha, branch, ...(checkedBelow === undefined ? {} : { checked: true }) });
  if (checkedBelow !== undefined) return { ok: true, sha, base, branch, url, checkedBelow };
  const watch = () => patiently(ports, ['pr', 'checks', target, '--watch']);
  // Answered once, to the first watch reporting none or to whyNoneRan, whichever comes first.
  const asked = pull === undefined ? undefined : {
    recentChecks: readUntilAnswered(() => patiently(ports, recentCheckCount(`${pull.host}/${pull.name}`))),
    toRun: readUntilAnswered(() => workflowToRun(ports, pull, sha, base, branch)),
    committed: () => patiently(ports, ['api', '--hostname', pull.host, `repos/${pull.name}/commits/${sha}`, '-q', '.commit.committer.date']),
  };
  const checks = await slotGivenBack(ports, async () => {
    const first = await watch();
    if (!reportsNoChecks(first)) return first;
    // Where no workflow would run on the change, no outside service reports and the head is over a
    // minute old, nothing is coming to wait a minute for: seen, nine lands of tech-news-channel waiting
    // a minute each before "a repository with no CI". A draft is refused whatever its repository, so it
    // is not asked.
    if (!draft && asked !== undefined && await nothingToStart(asked)) return first;
    // Right after a push CI may not have started: ask once more a minute on.
    await ports.wait(NO_CHECKS_WAIT_MS);
    return watch();
  });
  if (isNetworkError(checks)) return lost(checks, `waiting on the checks of ${target}`);
  const none = reportsNoChecks(checks);
  // gh pr checks --watch follows the pull request's head, not the commit noted: after a push during the
  // wait it ends on the new commit's checks. Seen: a wait printed "checks passed" on a commit whose check
  // had failed. So the head is read again, and a moved one is waited on from the start.
  const after = await patiently(ports, stateAndHead(target));
  if (isNetworkError(after)) return lost(after, `reading ${target} after its checks`);
  if (!after.ok) return after;
  const { sha: now } = readHead(after);
  if (now !== sha) return movedFrom(sha, now, await checksPassed(ports, target, { read: after }));
  // A run queued after the watch ended (pr ready, then land at once) is waited on, never passed. gh's
  // watch may end at once while it stays queued, so a pause comes first, or the re-watch spins.
  if (checks.ok && checksRunning(headRollup(after))) {
    await slotGivenBack(ports, () => ports.wait(NO_CHECKS_WAIT_MS));
    return checksPassed(ports, target, { read: after, waitedOnSkipped });
  }
  const skipped = checks.ok && headChecksSkipped(after);
  if (skipped && !waitedOnSkipped) {
    await slotGivenBack(ports, () => ports.wait(NO_CHECKS_WAIT_MS));
    return checksPassed(ports, target, { read: after, waitedOnSkipped: true });
  }
  if (!checks.ok && !none) {
    const failed = pull === undefined ? undefined : await failedChecks(ports, pull, target);
    return { ok: false, output: `${failed ?? checks.output}\n\na check failed on ${sha}; ${target} is not merged` };
  }
  if (!none && !skipped) return { ok: true, sha, base, branch, url };
  // Still none a minute on is a repository without CI on pull requests, CI that never started on this
  // commit, a change no workflow's filters take, or a pull request that came to conflict after the first look.
  if (conflicting(after)) return conflictAnswer(target, { base, sha, branch });
  // A run that is there but has reported nothing is asked after each minute until it ends, then the
  // head is waited on from the start, its checks reported by then.
  if (none && await runWaiting(ports, pull, sha)) {
    await slotGivenBack(ports, async () => {
      do await ports.wait(NO_CHECKS_WAIT_MS); while (await runWaiting(ports, pull, sha));
    });
    return checksPassed(ports, target, { waitedOnSkipped });
  }
  // Still skipped a minute on is no run, judged as none is: never a pass on its own (command-decision-14).
  const nothing = `${skipped ? 'only skipped checks' : NO_CHECKS} on ${sha}`;
  // Some repositories' CI skips a draft and some runs on it, so only a draft with no checks is refused.
  if (draft) return { ok: false, output: `${nothing}, and ${target} is a draft, which CI may skip; mark it ready (pr ready ${target}) and run it again if it should run` };
  const reason = await whyNoneRan(target, asked, skipped, nothing);
  return typeof reason === 'string' ? { ok: true, sha, base, branch, url, noChecks: reason } : reason;
}

// Whether no CI is coming for the head: every check the repository's merged pull requests reported
// came from Actions (or none did) and no workflow would run on this change. Then the minute's wait for
// one to start is skipped, and whyNoneRan says which. A failed read is not that, so the wait goes on
// as before; a pull request adding the repository's first workflow has one to run, and is given it.
// The merged pull requests cannot show a service installed since they merged, which has no file to
// read either, so a head under a minute old is given the minute too: a service silent that long after
// the commit is what the second watch would have found.
// ponytail: the commit's date stands in for the push's, which GitHub does not give; an old commit
// pushed just now skips the minute. The push's time from the events API if that is ever seen.
async function nothingToStart(asked: Asked): Promise<boolean> {
  const counted = await asked.recentChecks();
  const [total, outside] = checkCounts(counted);
  if (!counted.ok || (total !== '0' && outside !== '0')) return false;
  const toRun = await asked.toRun();
  if (!toRun.ok || toRun.workflow !== undefined) return false;
  // A date that does not parse is no age: the minute is waited.
  const committed = await asked.committed();
  return committed.ok && Date.now() - Date.parse(committed.output.trim()) >= NO_CHECKS_WAIT_MS;
}

// Why no check had to run on the head, or the refusal: a repository whose merged pull requests reported
// none has no CI; one whose checks all came from Actions needs none when no workflow's filters take the
// change (command-decision-14). Anything else is CI that did not start. A skipped head proves the
// repository has CI, so it goes to the workflows whatever its merged pull requests reported.
async function whyNoneRan(target: string, asked: Asked | undefined, skipped: boolean, nothing: string): Promise<string | LandAnswer> {
  if (asked === undefined) return { ok: false, output: `${nothing}, and gh gave no repository for ${target} to ask whether it has CI; ${target} is not merged` };
  const checksBefore = await asked.recentChecks();
  if (isNetworkError(checksBefore)) return lost(checksBefore, `asking whether ${target}'s repository has CI`);
  if (!checksBefore.ok) return { ok: false, output: `${checksBefore.output}\n\n${nothing}, and gh could not say whether the repository has CI; ${target} is not merged` };
  const [total, outside] = checkCounts(checksBefore);
  if (total === '0' && !skipped) return 'a repository with no CI';
  // A check from an outside service says nothing of its triggers here.
  if (outside !== '0') return { ok: false, output: `${nothing} a minute on, in a repository whose pull requests run CI; ${target} is not merged` };
  const toRun = await asked.toRun();
  if (isNetworkError(toRun)) return lost(toRun, `reading the workflows of ${target}`);
  if (!toRun.ok) return { ok: false, output: `${toRun.output}\n\n${nothing}, and gh could not read the workflows that would run on it; ${target} is not merged` };
  if (toRun.workflow !== undefined) return { ok: false, output: `${nothing} a minute on, and ${toRun.workflow} should run on it; ${target} is not merged` };
  return 'no workflow runs on its changed files';
}

// A wait resolves only a conflict git merges cleanly; a real one is its verdict, for the session that ran it.
export const waitOnPullRequest = (ports: CheckPorts, target: string, cleanMerge?: CleanMerge): Promise<LandAnswer> => resolvingConflicts(ports, target, () => waitOnce(ports, target), { cleanMerge });

const waitOnce = (ports: CheckPorts, target: string) => onceChecked(ports, target, ({ sha, noChecks }) =>
  ({ ok: true, output: noChecks === undefined ? `checks passed on ${sha}` : `no checks to wait on at ${sha}, ${noChecks}` }));

// Who resolves a conflict while the wait goes on: the merge of the base pushed for it (pushCleanMerge),
// undefined when none was, or true when an agent on the branch was sent /pr-conflicts.
export type CleanMerge = (conflicts: Conflicts, target: string) => Promise<string | undefined>;
export type HandOff = (conflicts: Conflicts, target: string) => Promise<boolean>;
type Resolvers = { cleanMerge?: CleanMerge; agent?: HandOff };

// A land tries the clean merge first and hands the agent only a real conflict.
export const landPullRequest = (ports: CheckPorts, target: string, resolvers: Resolvers = {}): Promise<LandAnswer> => resolvingConflicts(ports, target, (pushedOnChecked) => landOnce(ports, target, pushedOnChecked), resolvers);

// A conflict handed off is waited out: once its merge is pushed (a new head, or the pull request no
// longer open) the wait or land starts over. Nobody took it, NEW_HEAD_WAIT_MS spent waiting, or
// HAND_OFFS spent, and the conflict is the answer, as without a hand-off. A clean merge pushed onto a
// head whose checks passed is handed to the next attempt, so a land merges it without waiting on CI
// again (command-decision-18).
async function resolvingConflicts(ports: CheckPorts, target: string, attempt: (pushedOnChecked?: PushedOnChecked) => Promise<LandAnswer>, { cleanMerge, agent }: Resolvers): Promise<LandAnswer> {
  const budget = { left: NEW_HEAD_WAIT_MS };
  let pushedMerge: Conflicts | undefined;
  let pushedOnChecked: PushedOnChecked | undefined;
  for (let handedOff = 0; ; handedOff += 1) {
    const answer = await attempt(pushedOnChecked);
    const { conflicts } = answer;
    if (conflicts === undefined || handedOff === HAND_OFFS || conflicts.branch === '' || budget.left <= 0) return pullFirst(answer, pushedMerge);
    const merge = await cleanMerge?.(conflicts, target);
    if (merge !== undefined) pushedMerge = conflicts;
    pushedOnChecked = merge !== undefined && conflicts.checked === true ? { merge, checked: conflicts.sha } : undefined;
    const handed = merge !== undefined || (await agent?.(conflicts, target)) === true;
    if (!handed || !(await newHead(ports, target, conflicts.sha, budget))) return pullFirst(answer, pushedMerge);
  }
}

// The verdict is the only line its session reads, so a clean merge pushed to the branch is said in it:
// the session's own checkout is behind, and its next push is refused until it pulls. A land that
// merged needs no more pushes to the branch. It is a field, not part of the output, since a conflict's
// verdict is the files it conflicts on, printed in place of the output.
function pullFirst(answer: LandAnswer, pushedMerge: Conflicts | undefined): LandAnswer {
  if (pushedMerge === undefined || (answer.ok && answer.base !== undefined)) return answer;
  const { base, branch } = pushedMerge;
  return { ...answer, pull: `a merge of ${base} was pushed to ${branch}, so pull ${branch} before pushing to it again` };
}

// Polls for the head to move, drawing each minute from the land's one budget.
async function newHead(ports: GitHubPorts, target: string, sha: string, budget: { left: number }): Promise<boolean> {
  while (budget.left > 0) {
    await ports.wait(NEW_HEAD_POLL_MS);
    budget.left -= NEW_HEAD_POLL_MS;
    const head = await patiently(ports, stateAndHead(target));
    const now = readHead(head);
    if (head.ok && (now.sha !== sha || now.state !== 'OPEN')) return true;
  }
  return false;
}

// tries: how many times the land has started over on a moved base.
const landOnce = (ports: CheckPorts, target: string, pushedOnChecked?: PushedOnChecked, tries = 0): Promise<LandAnswer> =>
  onceChecked(ports, target, (passed) => mergeChecked(ports, target, passed, tries, pushedOnChecked), pushedOnChecked);

async function mergeChecked(ports: CheckPorts, target: string, passed: Passed, tries: number, pushedOnChecked: PushedOnChecked | undefined): Promise<LandAnswer> {
  const { sha, base, branch, noChecks, checkedBelow } = passed;
  const merged = await mergeAt(ports, target, sha);
  // The checks passed on this head, or on the one below it: a clean merge of the base needs none of its
  // own. A head with no checks had none to pass, so its clean merge is waited on as any other head.
  if (merged.conflicting === true) return conflictAnswer(target, { base, sha, branch, ...(noChecks === undefined ? { checked: true } : {}) });
  if (isNetworkError(merged)) return { ok: false, output: `${merged.output}\n\nlost gh's answer merging ${target} at ${sha}; it may have merged, check before running it again` };
  if (baseMoved(merged) && tries < BASE_MOVED_TRIES) {
    await ports.wait(BASE_MOVED_WAIT_MS);
    return saidFirst(`${base} moved under the merge of ${sha}; waiting on ${target} again`, await landOnce(ports, target, pushedOnChecked, tries + 1));
  }
  // Refused unwatched (a base whose rules require the checks on every head): its checks are waited on.
  if (!merged.ok && checkedBelow !== undefined) return landOnce(ports, target, undefined, tries);
  if (!merged.ok) return { ok: false, output: `${merged.output}\n\ngh refused to merge ${target} at ${sha}` };
  const why = checkedBelow === undefined ? noChecks : `its checks passed on ${checkedBelow}, before ${base} was merged into it`;
  return { ok: true, output: `merged ${target} at ${sha}${why === undefined ? '' : `, ${why}`}`, base, branch };
}

// What a land prints before its verdict: the app's answer to `pane landed` for the branch it merged, a
// line per worker pane on it released or kept (workers-decision-1), and nothing for a land that merged
// nothing, with --keep, or with no pane on it. Main's own command closes a finished worker, never a timer.
export async function releaseLanded(landed: (branch: string) => Promise<string>, answer: LandAnswer, keep: boolean): Promise<string> {
  return !answer.ok || keep || answer.branch === undefined || answer.branch === '' ? '' : landed(answer.branch);
}

const KEPT = /^kept (\S+): (.*)$/;

// releaseLanded's lines and the verdict, as printed: a kept pane is said in the verdict, with its reason
// and what finishes it, since main reads only the last line. Seen: main called a kept pane empty twice
// and the person asked why it was open, the `kept` line sitting above the verdict. Released panes and
// any other line stay above it.
export function landedAroundVerdict(landed: string, verdict: string): string {
  const above: string[] = [];
  const kept: string[] = [];
  for (const line of lines(landed)) {
    const [, id, why] = KEPT.exec(line) ?? [];
    if (id === undefined) above.push(line);
    else kept.push(`kept ${id} (${why}); pane finish ${id} once it is done`);
  }
  return [...above, [verdict, ...kept].join('; ')].join('\n');
}

// A merge whose answer was lost may have gone through: a failed call is read back from the
// pull request, merged at the noted commit is merged, conflicting is said as that, and a network
// error is tried again as long as RETRY_WAITS_MS lasts.
async function mergeAt(ports: GitHubPorts, target: string, sha: string, tries = 0): Promise<ProgramAnswer & { conflicting?: true }> {
  const merged = await ports.gh(['pr', 'merge', target, '--merge', '--match-head-commit', sha]);
  if (merged.ok) return merged;
  // One read per try: the tries around it are the retry, and nesting patiently here would make an
  // outage of four minutes one of half an hour.
  const state = await ports.gh(stateAndHead(target));
  if (state.ok && readHead(state).state === 'MERGED' && readHead(state).sha === sha) return state;
  if (conflicting(state)) return { ...merged, conflicting: true };
  if (tries === RETRY_WAITS_MS.length || !isNetworkError(merged)) return merged;
  await ports.wait(RETRY_WAITS_MS[tries]);
  return mergeAt(ports, target, sha, tries + 1);
}

// git in a folder, as gh is in GitHubPorts: the conflicts here and the fast-forward after (fast-forward-checkout.ts).
export type GitPort = (folder: string, words: string[]) => Promise<ProgramAnswer>;

// The files a conflicting pull request conflicts on, merged in git's own memory (merge-tree), so no
// checkout is touched: the base and the head commit fetched from the project's remote first, then the
// line conflictLine says. A failed fetch, or a git that throws, is the line without the files.
export async function conflictedFiles(git: GitPort, folder: string, remote: string, conflicts: Conflicts): Promise<string> {
  return conflictLine(remote, conflicts.base, await mergedTree(git, folder, remote, conflicts));
}

// A git that throws (none installed) is a failed answer, said in its line.
const caught = (answer: Promise<ProgramAnswer>) => answer.catch((error: unknown): ProgramAnswer => ({ ok: false, output: failureLine(error) }));

const mergedTree = (git: GitPort, folder: string, remote: string, { base, sha }: Conflicts) => caught(git(folder, ['fetch', remote, base, sha])
  .then((fetched) => fetched.ok ? git(folder, mergeTreeWords(remote, base, sha)) : fetched));

// The id merge-tree prints first: its tree, a SHA-1 or a SHA-256.
const TREE_ID = /^[0-9a-f]{40,64}$/;
// A tree merge-tree wrote with nothing conflicted: exit 0 and the tree's id alone.
const cleanTree = (mergeTree: ProgramAnswer) => mergeTree.ok && TREE_ID.test(mergeTree.output.trim()) ? mergeTree.output.trim() : undefined;

// GitHub calls a pull request CONFLICTING that git merges cleanly when .gitattributes merges a file
// its own way (docs/**/history.md is merge=union, which GitHub ignores). That merge needs no agent:
// the clean tree is committed onto the head with the base as second parent (commit-tree, no checkout
// touched) and pushed to the branch, refused unless the branch is still at the head merged. merge is
// the commit pushed, none when nothing was; the line is empty on a real conflict, which goes to the
// agent or the verdict as before.
export async function pushCleanMerge(git: GitPort, folder: string, remote: string, conflicts: Conflicts): Promise<{ merge?: string; line: string }> {
  const { base, sha, branch } = conflicts;
  const tree = cleanTree(await mergedTree(git, folder, remote, conflicts));
  if (tree === undefined) return { line: '' };
  const failed = (doing: string, answer: ProgramAnswer) => ({ line: `git merges ${remote}/${base} into ${branch} cleanly, but ${doing} failed: ${answer.output.trim() || 'no answer'}` });
  const commit = await caught(git(folder, ['commit-tree', tree, '-p', sha, '-p', `${remote}/${base}`, '-m', `Merge ${remote}/${base} into ${branch}`]));
  if (!commit.ok) return failed('committing the merge', commit);
  const merge = commit.output.trim();
  // NO_HOOKS: a pre-push test run is minutes for a merge the branch's CI checks anyway. The lease
  // refuses a branch the remote has anywhere but the merged head: one pushed to since, or a fork's
  // branch name the project's remote lacks or has as another branch (its main).
  const pushed = await caught(git(folder, [...NO_HOOKS, 'push', `--force-with-lease=refs/heads/${branch}:${sha}`, remote, `${merge}:refs/heads/${branch}`]));
  if (!pushed.ok) return failed('the push', pushed);
  return { merge, line: `merged ${remote}/${base} into ${branch} cleanly at ${merge} and pushed it; pull ${branch} before pushing to it again` };
}

// The words for git to merge the head into the base without touching any checkout: exit 1 and the
// conflicted files after the tree's id when they conflict (git 2.38 on).
const mergeTreeWords = (remote: string, base: string, sha: string) => ['merge-tree', '--write-tree', '--name-only', '--no-messages', `${remote}/${base}`, sha];

// The line main relays to the worker whose branch conflicts: the files, from what merge-tree answered,
// and what to do about them.
export function conflictLine(remote: string, base: string, mergeTree: ProgramAnswer): string {
  if (cleanTree(mergeTree) !== undefined) return `GitHub says it conflicts with ${base}, but git merges it cleanly — merge ${remote}/${base} into the branch, push, and run it again`;
  const [treeId = '', ...files] = mergeTree.output.trim().split('\n');
  const named = !mergeTree.ok && TREE_ID.test(treeId) && files.length > 0
    ? files.join(', ')
    : `git could not name the files (${mergeTree.output.trim() || 'no answer'})`;
  return `conflicts with ${base}: ${named} — merge ${remote}/${base} into the branch, resolve, push, and run it again`;
}
