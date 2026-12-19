import { baseNamed, chosenRemote, defaultBranch, noDefaultBranchMessage } from './default-branch';
import { git, gitNowOrNull, runProgram } from './git';

// Where a project's work is cut from and its board is written: a remote (chosenRemote's rule) and a
// branch on it (defaultBranch's rule: `<remote>/HEAD`, else main, else master, since `<remote>/HEAD`
// is not set in every clone). One answer for the ship, a dispatched task's worktree, the board's git
// sync and the seeded docs, so none of them cuts from or writes to a branch the others do not. A
// project whose base is none of those names it with `project set --base`, which sets `<remote>/HEAD`
// (git remote set-head), and with `--base <remote>/<branch>` also the remote, in the project's git
// config under NAMED_REMOTE: every reader of them, these and the skills' `git symbolic-ref`, agrees.
export type BaseBranch = { remote: string; branch: string };

const lines = (text: string | null): string[] => (text ?? '').split('\n').filter((line) => line !== '');

const upstreamQuestion = (branch: string): string[] => ['config', '--get', `branch.${branch}.remote`];
const DEFAULT_NAMES = ['main', 'master'];
const headQuestion = (remote: string): string[] => ['symbolic-ref', '--short', `refs/remotes/${remote}/HEAD`];
const branchQuestion = (remote: string, name: string): string[] => ['rev-parse', '--verify', '--quiet', `refs/remotes/${remote}/${name}`];
const REMOTES = ['remote'];
// A key of the project's own git config, not one git reads: chosenRemote's `named`.
const NAMED_REMOTE = 'dashboard.remote';
const NAMED_QUESTION = ['config', '--get', NAMED_REMOTE];

// `run` is runProgram, handed in by a caller whose test fakes its programs (forge.ts).
export async function projectRemote(folder: string, run: typeof runProgram = runProgram): Promise<string> {
  const answer = (gitArguments: string[]) => run('git', gitArguments, folder).catch(() => null);
  const [remotes, named, ...upstreams] = await Promise.all([answer(REMOTES), answer(NAMED_QUESTION), ...DEFAULT_NAMES.map((name) => answer(upstreamQuestion(name)))]);
  return chosenRemote(lines(remotes), upstreams, named);
}

export async function baseBranch(folder: string, run: typeof runProgram = runProgram): Promise<BaseBranch> {
  const answer = (gitArguments: string[]) => run('git', gitArguments, folder).catch(() => null);
  const remote = await projectRemote(folder, run);
  const [head, main, master] = await Promise.all([
    answer(headQuestion(remote)), answer(branchQuestion(remote, 'main')), answer(branchQuestion(remote, 'master')),
  ]);
  const branch = defaultBranch(remote, head, (name) => (name === 'main' ? main : master) !== null);
  if (branch === null) throw new Error(noDefaultBranchMessage(remote));
  return { remote, branch };
}

// The same three, blocking: for a caller that is synchronous itself (seeding a board's docs, the
// create-task program) and asks only of local refs. defaultBranchNow takes the remote, so a caller
// told which one (create-task's --remote) asks of that one.
export function projectRemoteNow(folder: string): string {
  const answer = (gitArguments: string[]) => gitNowOrNull(gitArguments, folder);
  return chosenRemote(lines(answer(REMOTES)), DEFAULT_NAMES.map((name) => answer(upstreamQuestion(name))), answer(NAMED_QUESTION));
}

export function defaultBranchNow(folder: string, remote: string): string | null {
  const answer = (gitArguments: string[]) => gitNowOrNull(gitArguments, folder);
  return defaultBranch(remote, answer(headQuestion(remote)), (name) => answer(branchQuestion(remote, name)) !== null);
}

// null where baseBranch throws.
export function baseBranchNow(folder: string): BaseBranch | null {
  const remote = projectRemoteNow(folder);
  const branch = defaultBranchNow(folder, remote);
  return branch === null ? null : { remote, branch };
}

// `project set --base`: `<remote>/HEAD` pointed at the branch, and a remote it names kept as the
// project's. git refuses a branch it has no remote-tracking ref for, and that refusal is the answer,
// before the remote is kept.
export async function setBase(folder: string, value: string): Promise<BaseBranch> {
  const named = baseNamed(value, lines(await git(REMOTES, folder)));
  const remote = named.remote ?? await projectRemote(folder);
  await git(['remote', 'set-head', remote, named.branch], folder);
  if (named.remote !== null) await git(['config', NAMED_REMOTE, remote], folder);
  return { remote, branch: named.branch };
}
