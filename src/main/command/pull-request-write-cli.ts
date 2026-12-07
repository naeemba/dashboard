// `pr create`, `pr ready` and `pr comment`: the gh calls that change a pull request, tried again on a
// GitHub 5xx or lost answer only once GitHub says the lost try did not go through. A worker retrying
// `gh pr create` by hand after a 502 met `a pull request already exists`, since the 502 had opened it.

import { type GitHubPorts, isNetworkError, type Look, type ProgramAnswer, retried, RETRY_MINUTES } from './gh-answer';
import { readFlagWords } from './flags';
import { conflictAnswer, type ConflictAnswer, conflicting, readHead, stateAndHead } from './pull-request-head';

export const WRITE_LINES = `  pr create <gh pr create's flags>
  pr ready <number|url|branch> [--undo] [--project <name|aka>]
  pr comment <number|url|branch> --body <text> | --body-file <file> [--project <name|aka>]`;

export const WRITE_HELP = `create, ready and comment are gh's, made safe to run again: create prints the branch's open
pull request when it has one (its --head branch, in its --repo), and ready says when it is ready
already (a draft already, with --undo). ready refuses a draft GitHub says conflicts with its base,
naming the files, so the merge of the base is pushed while it is still a draft and CI runs once;
while GitHub is still working out whether it conflicts, ready reads it again for a few seconds
first. On a network error or a 5xx from GitHub each looks at the pull request before trying again,
for about ${RETRY_MINUTES} minutes, so a lost answer never opens a second pull request or posts a
comment twice. comment's --body-file (-F) is read as gh reads it, - for standard input; -b is
--body. create runs in the folder you are in and refuses --project, whose folder is the
project's main checkout and not the branch's worktree, and takes --repo only with --head, since gh
cannot look a pull request up in another repository without it.`;

const WRITE_VERBS = ['create', 'ready', 'comment'] as const;
export type WriteVerb = typeof WRITE_VERBS[number];
export const isWriteVerb = (verb: string): verb is WriteVerb => (WRITE_VERBS as readonly string[]).includes(verb);
export type WriteCommand =
  | { verb: 'create'; words: string[] }
  | { verb: 'ready'; target: string; undo: boolean }
  | { verb: 'comment'; target: string; body: string };
// A comment whose body is still in its --body-file, `-` for standard input: the program reads it
// (readCommentBody) before anything is asked of GitHub.
export type CommentFromFile = { verb: 'comment'; target: string; bodyFile: string };
export type ParsedWrite = WriteCommand | CommentFromFile;
type Parsed = { ok: true; write: ParsedWrite } | { ok: false; message: string };

// The one pull request a verb's words name, or null: a flag where it goes (`pr land --help`) would
// reach gh as the pull request.
export function onePullRequest(read: ReturnType<typeof readFlagWords>): string | null {
  if ('message' in read || read.positional.length !== 1 || read.positional[0].startsWith('-')) return null;
  return read.positional[0];
}

export function parseWriteCommand(verb: WriteVerb, words: readonly string[]): Parsed {
  if (verb === 'create') {
    // gh pr view refuses --repo without a target, so the look could never find the pull request.
    if (flagValue(words, '--repo', '-R') !== undefined && flagValue(words, '--head', '-H') === undefined) return { ok: false, message: 'pr create takes --repo only with --head <branch>' };
    return { ok: true, write: { verb, words: [...words] } };
  }
  if (verb === 'ready') {
    const read = readFlagWords(words, [], ['undo']);
    const target = onePullRequest(read);
    if (target === null || 'message' in read) return { ok: false, message: 'pr ready takes one pull request, and --undo to make it a draft' };
    return { ok: true, write: { verb, target, undo: read.flags.length > 0 } };
  }
  // gh's own short -b and -F are read as --body and --body-file. A worker's `--body-file x.md` was
  // refused three times, and once the refusal hid behind `| tail -1` while a chained command ran on.
  const read = readFlagWords(words.map((word) => GH_SHORT_FLAGS[word] ?? word), ['body', 'body-file']);
  const target = onePullRequest(read);
  // A repeated flag keeps its last value, as gh's does; a --body and a --body-file both is refused.
  const flags = 'message' in read ? [] : read.flags;
  const last = flags.at(-1);
  if (target === null || last === undefined || flags.some(([name]) => name !== last[0])) return { ok: false, message: 'pr comment takes one pull request and --body <text> or --body-file <file>' };
  const [name, value] = last;
  return { ok: true, write: name === 'body' ? { verb, target, body: value } : { verb, target, bodyFile: value } };
}

const GH_SHORT_FLAGS: Record<string, string> = { '-b': '--body', '-F': '--body-file' };

// The folder gh runs in. create's is the one the command ran in, whose branch gh opens the pull
// request for. The project's folder is projectRoot's answer, which for a worktree with no board of
// its own is its checkout, on another branch: 12 of 12 workers' first create there was refused `you
// must first push the current branch`, and a checkout on a pushed branch would have had its own
// branch's pull request opened. --project names a checkout too, so create refuses it. Every other
// verb names its pull request, which gh finds from any folder of the repository.
export function gitHubFolder(verb: string, folders: { here: string; project: string; named: boolean }): { ok: true; folder: string } | { ok: false; message: string } {
  if (verb !== 'create') return { ok: true, folder: folders.project };
  if (folders.named) return { ok: false, message: 'pr create runs in the folder you are in, the branch\'s worktree: cd there, without --project' };
  return { ok: true, folder: folders.here };
}

// The comment with its body read: a file's text, or standard input's for `-`, as gh reads --body-file.
export async function readCommentBody(write: ParsedWrite, read: (file: string) => Promise<string>): Promise<WriteCommand> {
  if (!('bodyFile' in write)) return write;
  return { verb: write.verb, target: write.target, body: await read(write.bodyFile) };
}

// `words` once, and again after a network error only when `look` finds the lost try did not go through.
async function safely(ports: GitHubPorts, words: string[], look: () => Promise<Look>, doing: string): Promise<ProgramAnswer> {
  const answer = await retried(ports, words, look);
  return isNetworkError(answer)
    ? { ok: false, output: `${answer.output}\n\nlost gh's answer for ${RETRY_MINUTES} minutes ${doing}; look before running it again` }
    : answer;
}

// One read of the pull request: its answer, or unknown when that was lost too.
async function readPullRequest(ports: GitHubPorts, words: string[], done: (output: string) => string | undefined): Promise<Look> {
  const answer = await ports.gh(words);
  if (isNetworkError(answer)) return 'unknown';
  const line = answer.ok ? done(answer.output.trim()) : undefined;
  return line === undefined ? 'not done' : { done: line };
}

// The value of a flag of gh pr create's, as `--head x`, `-H x` or `--head=x`.
function flagValue(words: readonly string[], long: string, short: string): string | undefined {
  const at = words.findIndex((word) => word === long || word === short);
  return at === -1 ? words.find((word) => word.startsWith(`${long}=`))?.slice(long.length + 1) : words[at + 1];
}

// The open pull request, by its url, of the branch gh pr create opens one for: its --head, in its
// --repo, else the folder's branch.
function branchOpenPullRequest(ports: GitHubPorts, createWords: readonly string[]) {
  const head = flagValue(createWords, '--head', '-H');
  const repository = flagValue(createWords, '--repo', '-R');
  const target = [...(head === undefined ? [] : [head]), ...(repository === undefined ? [] : ['--repo', repository])];
  return readPullRequest(ports, ['pr', 'view', ...target, '--json', 'state,url', '-q', 'select(.state == "OPEN") | .url'],
    (url) => url === '' ? undefined : `${url}\nalready open for this branch`);
}

const readiness = (ports: GitHubPorts, target: string, undo: boolean) => readPullRequest(ports, ['pr', 'view', target, '--json', 'isDraft', '-q', '.isDraft'],
  (draft) => draft === String(undo) ? `${target} is ${undo ? 'a draft' : 'ready for review'}` : undefined);

// Whether one of the comments made since the post was asked (the `before`th on) has its body: an
// earlier comment with the same words, or someone else's after it, says nothing about this post.
const postedSince = (ports: GitHubPorts, target: string, body: string, before: string) => readPullRequest(ports, ['pr', 'view', target, '--json', 'comments', '-q', `.comments[${before}:] | map(.body)`],
  (bodies) => {
    const posted: unknown = JSON.parse(bodies || '[]');
    return Array.isArray(posted) && posted.some((each) => typeof each === 'string' && each.trim() === body.trim()) ? `commented on ${target}` : undefined;
  });

// A draft marked ready that conflicts gets no CI and is waited on for nothing: new-crm #1353 was marked
// ready 17 minutes after its review's check said MERGEABLE, a merge into main having come between, and
// the merge pushed after had to be approved by hand since the pull request was no longer a draft.
// Read at the moment of marking, so no gate before it is trusted to still hold. GitHub works
// mergeability out lazily, and the first read after the base moves is the one likeliest to answer
// UNKNOWN, so a draft is read again a few times before it is marked on that answer.
export const MERGEABILITY_WAITS_MS = [2_000, 4_000, 8_000];
const stillWorkingOut = (head: ProgramAnswer) => head.ok && readHead(head).draft && readHead(head).mergeable === 'UNKNOWN';

// `pr ready` itself, made safe to run again, without the conflict check markReady makes: a draft mark,
// and the review start's taking back of its own draft mark (review-mark.ts).
export const plainReady = (ports: GitHubPorts, target: string, undo: boolean) =>
  safely(ports, ['pr', 'ready', target, ...(undo ? ['--undo'] : [])], () => readiness(ports, target, undo), `marking ${target}`);

async function markReady(ports: GitHubPorts, target: string): Promise<ConflictAnswer> {
  let head = await retried(ports, stateAndHead(target));
  for (const milliseconds of MERGEABILITY_WAITS_MS) {
    if (!stillWorkingOut(head)) break;
    await ports.wait(milliseconds);
    head = await retried(ports, stateAndHead(target));
  }
  const { draft, base, sha, branch } = readHead(head);
  if (head.ok && !draft) return { ok: true, output: `${target} is ready for review already` };
  if (conflicting(head)) return conflictAnswer(target, { base, sha, branch });
  return safely(ports, ['pr', 'ready', target], () => readiness(ports, target, false), `marking ${target}`);
}

export async function writePullRequest(ports: GitHubPorts, command: WriteCommand): Promise<ConflictAnswer> {
  if (command.verb === 'create') {
    const before = await branchOpenPullRequest(ports, command.words);
    if (typeof before === 'object') return { ok: true, output: before.done };
    return safely(ports, ['pr', 'create', ...command.words], () => branchOpenPullRequest(ports, command.words), 'opening the pull request');
  }
  if (command.verb === 'ready') {
    const { target, undo } = command;
    if (!undo) return markReady(ports, target);
    const before = await readiness(ports, target, true);
    if (typeof before === 'object') return { ok: true, output: `${before.done} already` };
    return plainReady(ports, target, true);
  }
  // Not looked for first: the same words posted twice on purpose, a round apart, are two comments. The
  // count before is what tells this post from an earlier one with the same words.
  const { target, body } = command;
  const count = await retried(ports, ['pr', 'view', target, '--json', 'comments', '-q', '.comments | length']);
  if (isNetworkError(count)) return { ok: false, output: `${count.output}\n\nlost gh's answer for ${RETRY_MINUTES} minutes reading ${target}'s comments; nothing is posted, run it again` };
  if (!count.ok) return count;
  const before = count.output.trim();
  return safely(ports, ['pr', 'comment', target, '--body', body], () => postedSince(ports, target, body, before), `commenting on ${target}`);
}
