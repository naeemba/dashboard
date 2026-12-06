// One read of a pull request's head, shared by `pr ready` (pull-request-write-cli.ts) and `pr wait` and
// `pr land` (pull-request-cli.ts): its state, head, base and whether GitHub says it conflicts.

import type { ProgramAnswer } from './gh-answer';

// A conflicting pull request's base and head, for the files it conflicts on (conflictLine), and the
// head branch whose worker is handed the conflict (HandOff).
export type Conflicts = { base: string; sha: string; branch: string };
// An answer that may be a conflict, printed as the files (pull-request-program.ts).
export type ConflictAnswer = ProgramAnswer & { conflicts?: Conflicts };

// The pull request's state, head commit, base branch, mergeability, url, head branch, whether it is
// a draft, the base's commit and its checks, as `OPEN <sha> main MERGEABLE https://... fix-it false <base sha> [{...}]`.
export const stateAndHead = (target: string) => ['pr', 'view', target, '--json', 'state,headRefOid,baseRefName,mergeable,url,headRefName,isDraft,baseRefOid,statusCheckRollup', '-q', '.state + " " + .headRefOid + " " + .baseRefName + " " + .mergeable + " " + .url + " " + .headRefName + " " + (.isDraft | tostring) + " " + .baseRefOid + " " + (.statusCheckRollup | tojson)'];
export const readHead = (answer: ProgramAnswer) => {
  const [state = '', sha = '', base = '', mergeable = '', url = '', branch = '', draft = '', baseSha = '', ...checks] = answer.output.trim().split(' ');
  return { state, sha, base, mergeable, url, branch, draft: draft === 'true', baseSha, checks: checks.join(' ') };
};

// GitHub's word on the head as read now. UNKNOWN, while GitHub is still working it out after a push
// to either side, is not a conflict: pr ready reads it again a few times before marking, and CI and
// the wait after it read it again.
export const conflicting = (answer: ProgramAnswer) => answer.ok && readHead(answer).mergeable === 'CONFLICTING';

// The program prints the files in place of the output (conflictLine), so the output is only a fallback.
export const conflictAnswer = (target: string, conflicts: Conflicts): ConflictAnswer => ({ ok: false, output: `${target} conflicts with ${conflicts.base}`, conflicts });
