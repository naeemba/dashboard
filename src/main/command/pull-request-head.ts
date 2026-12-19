// One read of a pull request's head, shared by `pr ready` (pull-request-write-cli.ts) and `pr wait` and
// `pr land` (pull-request-cli.ts): its state, head, base and whether GitHub says it conflicts.

import type { ProgramAnswer } from './gh-answer';

// A conflicting pull request's base and head, for the files it conflicts on (conflictLine), and the
// head branch whose worker is handed the conflict (HandOff). checked: a land found every check passed
// on that head, or on the head it merged the base into, before GitHub refused it as conflicting; never
// set for a head that had no checks to pass.
export type Conflicts = { base: string; sha: string; branch: string; checked?: true };
// An answer that may be a conflict, printed as the files (pull-request-program.ts).
export type ConflictAnswer = ProgramAnswer & { conflicts?: Conflicts };

// The pull request's state, head commit, base branch, mergeability, url, head branch, whether it is
// a draft and its checks, as `OPEN <sha> main MERGEABLE https://... fix-it false [{...}]`.
export const stateAndHead = (target: string) => ['pr', 'view', target, '--json', 'state,headRefOid,baseRefName,mergeable,url,headRefName,isDraft,statusCheckRollup', '-q', '.state + " " + .headRefOid + " " + .baseRefName + " " + .mergeable + " " + .url + " " + .headRefName + " " + (.isDraft | tostring) + " " + (.statusCheckRollup | tojson)'];
export const readHead = (answer: ProgramAnswer) => {
  const [state = '', sha = '', base = '', mergeable = '', url = '', branch = '', draft = '', ...checks] = answer.output.trim().split(' ');
  return { state, sha, base, mergeable, url, branch, draft: draft === 'true', checks: checks.join(' ') };
};

export type PullRequestPlace = { host: string; name: string; number: string };

// The host, `owner/name` and number of a pull request, from its url.
export function pullRequestPlace(url: string): PullRequestPlace | undefined {
  const [, host, name, number] = /^https?:\/\/([^/]+)\/([^/]+\/[^/]+)\/pull\/(\d+)/.exec(url) ?? [];
  return host === undefined ? undefined : { host, name, number };
}

// The files the pull request changes, a line each.
export const changedFilesWords = ({ host, name, number }: PullRequestPlace) => ['api', '--hostname', host, `repos/${name}/pulls/${number}/files`, '--paginate', '-q', '.[].filename'];

// GitHub's word on the head as read now. UNKNOWN, while GitHub is still working it out after a push
// to either side, is not a conflict: pr ready reads it again a few times before marking, and CI and
// the wait after it read it again.
export const conflicting = (answer: ProgramAnswer) => answer.ok && readHead(answer).mergeable === 'CONFLICTING';

// The program prints the files in place of the output (conflictLine), so the output is only a fallback.
export const conflictAnswer = (target: string, conflicts: Conflicts): ConflictAnswer => ({ ok: false, output: `${target} conflicts with ${conflicts.base}`, conflicts });
