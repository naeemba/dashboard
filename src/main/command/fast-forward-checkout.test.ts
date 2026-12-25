import { describe, expect, it } from 'vitest';
import { fastForwardCheckout } from './fast-forward-checkout';
import { codeOf, sourceFiles } from '../testing/source-files';
import type { ProgramAnswer } from './gh-answer';

const WORKTREES = [
  'worktree /work/api', 'HEAD 1111', 'branch refs/heads/main', '',
  'worktree /work/api.worktrees/fix', 'HEAD 2222', 'branch refs/heads/fix', '',
  'worktree /work/api.worktrees/old', 'HEAD 3333', 'detached',
].join('\n');

// A git that answers each command's first word from the table, and notes the folder it ran in.
function fakeGit(answers: Record<string, ProgramAnswer>) {
  const asked: string[] = [];
  return {
    asked,
    git: async (folder: string, words: string[]) => {
      asked.push(`${folder}: ${words.join(' ')}`);
      return answers[words[0]];
    },
  };
}

const listed = { ok: true, output: WORKTREES };

const lineOf = async (...given: Parameters<typeof fastForwardCheckout>) => (await fastForwardCheckout(...given)).line;

describe('fastForwardCheckout', () => {
  // origin/<base>, not the branch's upstream: a main with none set is fast-forwarded too, as a ship does.
  it('merges origin/<base> --ff-only in the checkout on the base branch when it is clean, the project\'s own or a worktree', async () => {
    const git = fakeGit({ worktree: listed, status: { ok: true, output: '' }, fetch: { ok: true, output: '' }, merge: { ok: true, output: 'Fast-forward' } });
    expect(await lineOf(git.git, '/work/api.worktrees/fix', 'origin', 'main')).toBe('fast-forwarded main in /work/api');
    expect(git.asked.slice(-2)).toEqual(['/work/api: fetch origin main', '/work/api: merge --ff-only origin/main']);
    expect(await lineOf(git.git, '/work/api', 'origin', 'fix')).toBe('fast-forwarded fix in /work/api.worktrees/fix');
  });

  it('fetches and merges from the remote it is given when it is not origin', async () => {
    const git = fakeGit({ worktree: listed, status: { ok: true, output: '' }, fetch: { ok: true, output: '' }, merge: { ok: true, output: '' } });
    expect(await lineOf(git.git, '/work/api', 'gitlab', 'main')).toBe('fast-forwarded main in /work/api');
    expect(git.asked.slice(-2)).toEqual(['/work/api: fetch gitlab main', '/work/api: merge --ff-only gitlab/main']);
  });

  // The board's own files change under the app all the time, and a pull never overwrites them unasked.
  it('fast-forwards over board changes, and leaves a checkout with other changes alone', async () => {
    const board = fakeGit({ worktree: listed, status: { ok: true, output: ' M .dashboard/board/a.json' }, fetch: { ok: true, output: '' }, merge: { ok: true, output: '' } });
    expect(await lineOf(board.git, '/work/api', 'origin', 'main')).toBe('fast-forwarded main in /work/api');
    const untracked = fakeGit({ worktree: listed, status: { ok: true, output: '?? notes.md' }, fetch: { ok: true, output: '' }, merge: { ok: true, output: '' } });
    expect(await lineOf(untracked.git, '/work/api', 'origin', 'main')).toBe('fast-forwarded main in /work/api');
    const dirty = fakeGit({ worktree: listed, status: { ok: true, output: ' M src/a.ts' } });
    expect(await lineOf(dirty.git, '/work/api', 'origin', 'main')).toBe('main in /work/api has uncommitted changes (src/a.ts), so it is not fast-forwarded');
    expect(dirty.asked.some((each) => each.includes('merge'))).toBe(false);
  });

  it('says so when no checkout is on the base branch, or the merge is refused', async () => {
    expect(await lineOf(fakeGit({ worktree: listed }).git, '/work/api', 'origin', 'release')).toBe('no checkout is on release, so none is fast-forwarded');
    const diverged = fakeGit({ worktree: listed, status: { ok: true, output: '' }, fetch: { ok: true, output: '' }, merge: { ok: false, output: 'fatal: Not possible to fast-forward, aborting.' } });
    expect(await lineOf(diverged.git, '/work/api', 'origin', 'main')).toBe('main in /work/api is not fast-forwarded: fatal: Not possible to fast-forward, aborting.');
    const overwrites = fakeGit({ worktree: listed, status: { ok: true, output: '?? notes.md' }, fetch: { ok: true, output: '' }, merge: { ok: false, output: 'error: The following untracked working tree files would be overwritten by merge:\n\tnotes.md\nAborting' } });
    expect(await lineOf(overwrites.git, '/work/api', 'origin', 'main')).toBe('main in /work/api is not fast-forwarded: untracked files it would write over (notes.md): move or remove them first');
  });

  it('says why when git cannot list the worktrees, read the status or fetch', async () => {
    const notRepository = fakeGit({ worktree: { ok: false, output: 'fatal: not a git repository' } });
    expect(await lineOf(notRepository.git, '/work/api', 'origin', 'main')).toBe('main is not fast-forwarded: fatal: not a git repository');
    // The app's board sync holding the index lock in the same checkout.
    const locked = fakeGit({ worktree: listed, status: { ok: false, output: 'fatal: Unable to create index.lock' } });
    expect(await lineOf(locked.git, '/work/api', 'origin', 'main')).toBe('main in /work/api is not fast-forwarded: fatal: Unable to create index.lock');
    const offline = fakeGit({ worktree: listed, status: { ok: true, output: '' }, fetch: { ok: false, output: 'fatal: unable to access' } });
    expect(await lineOf(offline.git, '/work/api', 'origin', 'main')).toBe('main in /work/api is not fast-forwarded: fatal: unable to access');
    expect(offline.asked.some((each) => each.includes('merge'))).toBe(false);
  });

  // A ship fetched already, under its own cap; it reads `behind` to log a checkout left where it was.
  it('skips the fetch when told the remote is fetched, and says whether a checkout stayed behind', async () => {
    const git = fakeGit({ worktree: listed, status: { ok: true, output: '' }, merge: { ok: false, output: 'fatal: Not possible to fast-forward, aborting.' } });
    expect(await fastForwardCheckout(git.git, '/work/api', 'origin', 'main', { fetch: false })).toEqual({ line: 'main in /work/api is not fast-forwarded: fatal: Not possible to fast-forward, aborting.', behind: true });
    expect(git.asked.some((each) => each.includes('fetch'))).toBe(false);
    expect(await fastForwardCheckout(fakeGit({ worktree: listed }).git, '/work/api', 'origin', 'release', { fetch: false })).toMatchObject({ behind: false });
    // A clean ship logs nothing; a checkout with changes is one left behind.
    const clean = fakeGit({ worktree: listed, status: { ok: true, output: '' }, merge: { ok: true, output: '' } });
    expect(await fastForwardCheckout(clean.git, '/work/api', 'origin', 'main', { fetch: false })).toMatchObject({ behind: false });
    const dirty = fakeGit({ worktree: listed, status: { ok: true, output: ' M src/a.ts' } });
    expect(await fastForwardCheckout(dirty.git, '/work/api', 'origin', 'main', { fetch: false })).toMatchObject({ behind: true });
  });
});

// Every fast-forward of a checkout (a ship, `pr land`, a board sync, a `--from` throwaway) goes through
// fastForwardWords, so each refusal names what git names. A door that runs its own `merge --ff-only` is silent again.
describe('the fast-forward of a checkout', () => {
  // The door reads the option in an agent's own git command and hands it on, for the agent's branch.
  const ofAgents = ['src/main/door/closed-update.ts', 'src/main/door/git-words.ts'];
  it('is written in one file of src/main, outside the tests', () => {
    const writers = sourceFiles('src/main').filter((file) => codeOf(file).includes('--ff-only'));
    expect(writers).toEqual(['src/main/command/fast-forward-checkout.ts', ...ofAgents]);
  });
});
