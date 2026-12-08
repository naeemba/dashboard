// Whether a pull request's review loop already finished at its head commit: what keeps the sweep from
// starting a second review of a card that waits in Review because merging is off (ship-decision-1).
// The sweep's own mark lasts one run, so without this every app restart re-cut the worktree and ran
// the review loop again at a pull request whose loop had converged hours before.
//
// The signal is the comment the review worker leaves on the pull request when the loop ends, `Review
// loop finished: <status>`: on GitHub it is posted from the close in review.ts's pullRequestSteps,
// whose heading has to stay this one. It is read off GitHub rather than the card: the card's line is
// the review agent's own words.
// A commit dated after that comment is work the loop has not seen, so it is reviewed again. The date
// is the commit's own committer date, not when it reached the pull request: a commit made before the
// comment and pushed after it reads as seen. On GitLab (forge.ts) /mr-loop leaves the same comment as
// a note on the merge request, read through glab's API in gh's shape.
//
// A merge of the base after the loop finished is not work the loop has not seen: a worker that merges
// main into a converged branch would otherwise get a whole second loop. Seen is read off what the pull
// request adds, not off the merge's own diff: the second parent is on the base branch (baseBranch),
// and the branch's diff against it is the one the loop reviewed, the diff from the two parents' merge
// base to the first parent, as what each file adds and removes, in no order (changedLines): main's
// changes move hunks, and git places an added block that begins with the lines just after it (a run
// of closing braces) by its context, so the same lines read as a new hunk. A resolution that drops or
// rewrites a line the branch removed or changed (taking the base's side, or keeping both where both
// sides edited the same line) changes that diff, and a merge of a branch that is not the base fails
// that check: both are reviewed again (`git diff-tree --cc` was empty for a one-sided resolution, so
// it read as clean). Keeping both where both sides only added lines leaves the branch's additions as
// they were and reads as seen.
// A commit git cannot read in the project's folder counts as new work.

import { baseBranch } from '../app/base-branch';
import { projectForge } from '../app/forge';
import type { runProgram } from '../app/git';

// The argument list for the gh call whose output reviewFinishedAtHead reads.
function reviewViewArguments(pullRequest: number): string[] {
  return ['pr', 'view', String(pullRequest), '--json', 'comments,commits'];
}

export const FINISHED = 'Review loop finished:';

// `reviews` are the pull request's reviews, each of the loop's inline threads posted in one, with who
// posted it.
type View = {
  comments?: { body?: unknown; createdAt?: unknown }[];
  commits?: { committedDate?: unknown; oid?: unknown }[];
  reviews?: { submittedAt?: unknown; author?: { login?: unknown } }[];
};

// `view` is gh's JSON. Anything it cannot read answers false: not knowing is the review going ahead,
// as it did before this was asked.
export function reviewFinishedAtHead(view: string): boolean {
  return commitsAfterFinish(viewOf(view))?.length === 0;
}

// gh's JSON, or nothing for what does not parse.
function viewOf(view: string): View {
  try {
    return (JSON.parse(view) ?? {}) as View;
  } catch {
    return {};
  }
}

// The two glab calls whose answers mergeRequestFinishedAtHead reads: the merge request's notes, newest
// first, and its commits. `:id` is glab's for the project of the folder it runs in.
function mergeRequestReviewArguments(mergeRequest: number): [string[], string[]] {
  const path = `projects/:id/merge_requests/${mergeRequest}`;
  return [mergeRequestNotesArguments(mergeRequest), ['api', `${path}/commits?per_page=100`]];
}

function mergeRequestNotesArguments(mergeRequest: number): string[] {
  return ['api', `projects/:id/merge_requests/${mergeRequest}/notes?sort=desc&per_page=100`];
}

type Note = { body?: unknown; created_at?: unknown; type?: unknown; author?: { username?: unknown } };
type Commit = { committed_date?: unknown; id?: unknown };

export function mergeRequestFinishedAtHead(notes: string, commits: string): boolean {
  return commitsAfterFinish(mergeRequestView(notes, commits))?.length === 0;
}

// GitLab's notes and commits in gh's shape.
function mergeRequestView(notes: string, commits: string): View {
  try {
    return { ...notesView(notes), commits: listOf(JSON.parse(commits) as Commit[]).map((commit) => ({ committedDate: commit.committed_date, oid: commit.id })) };
  } catch {
    return {};
  }
}

// GitLab's notes in gh's shape: a note on a line of the diff is one of the loop's threads. Throws on what
// does not parse.
function notesView(notes: string): View {
  const read = listOf(JSON.parse(notes) as Note[]);
  return {
    comments: read.map((note) => ({ body: note.body, createdAt: note.created_at })),
    reviews: read.filter((note) => note.type === 'DiffNote').map((note) => ({ submittedAt: note.created_at, author: { login: note.author?.username } })),
  };
}

// What a diff adds and removes, each line under its file's header and sorted, with blob ids and hunk
// headers left out: what moves when the base changes under the branch.
// ponytail: a resolution that only reorders a file's lines reads as seen; compare hunk by hunk if one ever matters.
function changedLines(diff: string): string {
  let file = '';
  const lines: string[] = [];
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) file = line;
    else if (!line.startsWith('index ') && !line.startsWith('@@')) lines.push(`${file}\n${line}`);
  }
  return lines.sort().join('\n');
}

// Whether this commit merges the base into the branch and leaves what the branch adds as it was. False
// when git cannot say.
async function cleanMerge(ask: (program: string, words: string[]) => Promise<string>, oid: string, base: string): Promise<boolean> {
  try {
    await ask('git', ['merge-base', '--is-ancestor', `${oid}^2`, base]);
    const fork = await ask('git', ['merge-base', `${oid}^1`, `${oid}^2`]);
    const [after, before] = await Promise.all([ask('git', ['diff', '-U0', `${oid}^2`, oid]), ask('git', ['diff', '-U0', fork, `${oid}^1`])]);
    return changedLines(after) === changedLines(before);
  } catch {
    return false;
  }
}

// Asked of the project's forge; false when it cannot answer (offline, signed out, off the VPN), which
// starts the review as before.
export async function reviewFinished(run: typeof runProgram, folder: string, pullRequest: number, timeout: number): Promise<boolean> {
  const ask = (program: string, words: string[]) => run(program, words, folder, { timeout });
  try {
    let view: View;
    if ((await projectForge(folder, run)) === 'gitlab') {
      const [notes, commits] = await Promise.all(mergeRequestReviewArguments(pullRequest).map((words) => ask('glab', words)));
      view = mergeRequestView(notes, commits);
    } else {
      view = viewOf(await ask('gh', reviewViewArguments(pullRequest)));
    }
    const after = commitsAfterFinish(view);
    if (after === null) return false;
    if (after.length === 0) return true;
    const { remote, branch } = await baseBranch(folder, run);
    const clean = await Promise.all(after.map((oid) => cleanMerge(ask, oid, `${remote}/${branch}`)));
    return clean.every(Boolean);
  } catch {
    return false;
  }
}

// How far a review's loop got on its pull request since the review started at `since`: its finish
// comment posted, its threads posted (a review on GitHub, a note on the diff on GitLab), or neither.
// What a review whose agent died is restarted at (review-restart.ts). Only threads from `account`, the
// one the loop posts as, count: a teammate's line comment or a bot's review during the loop's first
// round would otherwise restart it at re-review, and the full review of the diff would never run.
export type LoopProgress = 'finished' | 'threads' | 'none';

function loopProgress(view: View, since: number, account: string): LoopProgress {
  const after = (stamps: unknown[]) => (latest(stamps) ?? -Infinity) >= since;
  if (after(finishComments(view).map((comment) => comment.createdAt))) return 'finished';
  const own = listOf(view.reviews).filter((review) => review.author?.login === account);
  return after(own.map((review) => review.submittedAt)) ? 'threads' : 'none';
}

// loopProgress asked of the project's forge, or null when it cannot answer.
export async function loopProgressOn(run: typeof runProgram, folder: string, pullRequest: number, since: number, timeout: number): Promise<LoopProgress | null> {
  const ask = (program: string, words: string[]) => run(program, words, folder, { timeout });
  try {
    if ((await projectForge(folder, run)) === 'gitlab') {
      const [notes, user] = await Promise.all([ask('glab', mergeRequestNotesArguments(pullRequest)), ask('glab', ['api', 'user'])]);
      return loopProgress(notesView(notes), since, (JSON.parse(user) as { username?: string }).username ?? '');
    }
    const [view, login] = await Promise.all([ask('gh', ['pr', 'view', String(pullRequest), '--json', 'comments,reviews']), ask('gh', ['api', 'user', '--jq', '.login'])]);
    return loopProgress(viewOf(view), since, login.trim());
  } catch {
    return null;
  }
}

function finishComments(parsed: View): { createdAt?: unknown }[] {
  return listOf(parsed.comments).filter((comment) => typeof comment.body === 'string' && comment.body.trimStart().startsWith(FINISHED));
}

// The commits dated after the loop's last finish comment, by id ('' for one with none), or null when
// the loop has not finished or no commit has a date: the review goes ahead. An undated one is left out.
function commitsAfterFinish(parsed: View): string[] | null {
  const finished = latest(finishComments(parsed).map((comment) => comment.createdAt));
  const commits = listOf(parsed.commits);
  if (finished === null || latest(commits.map((commit) => commit.committedDate)) === null) return null;
  return commits
    .filter((commit) => (latest([commit.committedDate]) ?? finished) > finished)
    .map((commit) => (typeof commit.oid === 'string' ? commit.oid : ''));
}

// Only the elements that are objects: gh's JSON is read, not trusted, and a null element would throw.
function listOf<T extends object>(value: T[] | undefined): T[] {
  return Array.isArray(value) ? value.filter((element: unknown) => typeof element === 'object' && element !== null) : [];
}

// The newest of these timestamps in milliseconds, or null when none reads as one.
function latest(stamps: unknown[]): number | null {
  const times = stamps.map((stamp) => (typeof stamp === 'string' ? Date.parse(stamp) : Number.NaN)).filter((time) => !Number.isNaN(time));
  return times.length === 0 ? null : Math.max(...times);
}
