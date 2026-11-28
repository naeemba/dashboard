import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { join, relative, sep } from 'node:path';
import type { Board } from '../../shared/board/board';
import { rebaseBoardChange, sameBoard } from '../../shared/board/board-merge';
import { failureText } from '../../shared/errors/failure';
import { isManagerPath } from '../../shared/manager/manager';
import { git, gitNow, NO_HOOKS } from '../app/git';
import { baseBranch } from '../app/base-branch';
import { realPath } from '../app/real-path';
import { BROKEN_SUFFIX } from '../app/set-aside';
import { readText } from '../app/missing-file';
import { BOARD_PATHSPECS, SEEDED_FILES, peekBoard, seedBoardDirectory, staleSeededFiles, readBoard, writeBoard } from './board-store';
import { fastForwardFailure } from '../ship/ship';
import {
  FETCH_TIMEOUT,
  PUSH_TIMEOUT,
  checkoutStep,
  damagedBoardRefusal,
  droppedConnection,
  droppedPushReason,
  publishesCheckout,
  retryAfter,
  syncCommitMessage,
  type CheckoutStep,
} from './board-sync';

// The board's git sync: every write to a board git tracks lands on the project's base branch on its
// remote (base-branch.ts; origin below means that remote, whatever it is called), and the
// project's checkout is brought up to it. The decisions are board-sync.ts's; this is the git and the
// files, and nothing in it decides. docs/board/README.md says what it does and board-decision-5 why.
//
// One path for every writer. The `board` command hands its edit in; the app has written its edit
// already and hands in none, so what goes up is the checkout's uncommitted board. Either way the board
// committed is origin's as just fetched, with the checkout's own board edits replayed onto it
// (rebaseBoardChange), with the edit on top — never the checkout's copy written whole, which is how a
// copy 19 commits old once put cards back in columns they had left.
//
// The commit is made in a scratch folder holding only origin's board files, with an index of its own
// read from origin's tip: the checkout's branch, HEAD, index and working tree are not touched by it, a
// board change never rides in a feature branch, and nothing is left registered with `git worktree` if
// the program is killed half way.

export type BoardEdit = (board: Board) => Board;

// What a write ends in. Synced: the board is on origin now, and `checkout` says where that leaves the
// folder asked about: `current`, it holds that board on disk too (it was up to date or was
// fast-forwarded); `stale`, it is the project's checkout but could not be moved (checkoutStep says
// why), so a caller with an edit writes it there as well; `elsewhere`, it is a worktree, whose board is
// its branch's and is left alone. Not synced: the caller writes the board where it is, as before there
// was a sync, or refuses (notSyncedRefusal), and says why when there is a reason: notSyncedWarning
// words it. A board git does not track has no reason: there is nothing for it to be in step with.
export type BoardSync = { synced: true; checkout: 'current' | 'stale' | 'elsewhere' } | { synced: false; reason: string | null };

export async function syncBoard(folder: string, edit: BoardEdit = (board) => board): Promise<BoardSync> {
  if (isManagerPath(folder)) return { synced: false, reason: null };
  const top = await answer(['rev-parse', '--show-toplevel'], folder);
  if (top === null) return { synced: false, reason: null };
  const [tracked, base, checkout, gitDirectory] = await Promise.all([
    answer(['ls-files', '--', ...BOARD_PATHSPECS], top),
    baseBranch(top).catch((error: unknown) => new Error(failureText(error))),
    checkoutOf(top),
    git(['rev-parse', '--absolute-git-dir'], top),
  ]);
  if ((tracked ?? '') === '') return { synced: false, reason: null };
  if (base instanceof Error) return notSynced(base.message);
  const { remote, branch } = base;

  // The commit a try pushed whose answer never came back: the push may have landed all the same.
  let pushed: string | null = null;
  for (let attempt = 1; ; attempt += 1) {
    try {
      await git(['fetch', '--quiet', remote, branch], top, { timeout: FETCH_TIMEOUT });
    } catch (error: unknown) {
      const pause = retryAfter(attempt, gitMessage(error), false);
      if (pause === null) return notSynced(`cannot fetch ${remote}/${branch}: ${gitMessage(error)}`);
      await delay(pause);
      continue;
    }
    const tip = await git(['rev-parse', '--verify', `refs/remotes/${remote}/${branch}^{commit}`], top);
    // Already on origin: the edit is not run again, since a `comment` or an `add` run twice is two.
    if (pushed !== null && (await answer(['merge-base', '--is-ancestor', pushed, tip], top)) !== null) {
      const trackedSeeds = ((await answer(['ls-tree', '-r', '--name-only', tip, '--', ...Object.keys(SEEDED_FILES)], top)) ?? '').split('\n').filter((file) => file !== '');
      return synced(checkout, top, await updateCheckout(checkout, branch, tip, trackedSeeds));
    }
    const scratch = mkdtempSync(join(tmpdir(), 'board-sync-'));
    try {
      const origin = await boardAt(gitDirectory, tip, join(scratch, 'origin'));
      if ('refusal' in origin) return notSynced(origin.refusal);
      const pending = await checkoutPending(checkout, gitDirectory, branch, tip, origin.board, join(scratch, 'base'));
      if (pending !== null && 'refusal' in pending) return notSynced(pending.refusal);
      const next = edit(pending === null ? origin.board : rebaseBoardChange(pending.base, pending.local, origin.board));
      let target = tip;
      const reseeded = origin.staleSeeds.length > 0;
      if (!sameBoard(origin.board, next) || reseeded) {
        const message = syncCommitMessage(origin.board, next, reseeded);
        const commit = await commitBoard(origin.scratch, next, origin.staleSeeds, tip, message);
        try {
          await git([...NO_HOOKS, 'push', '--quiet', remote, `${commit}:refs/heads/${branch}`], top, { timeout: PUSH_TIMEOUT });
        } catch (error: unknown) {
          pushed = commit;
          const pause = retryAfter(attempt, gitMessage(error), true);
          if (pause === null) return notSynced(droppedConnection(gitMessage(error)) ? droppedPushReason(`${remote}/${branch}`, gitMessage(error)) : `the push to ${remote}/${branch} was refused: ${gitMessage(error)}`);
          await delay(pause);
          continue;
        }
        target = commit;
      }
      return synced(checkout, top, await updateCheckout(checkout, branch, target, origin.trackedSeeds));
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

function synced(checkout: string, top: string, step: CheckoutStep): BoardSync {
  return { synced: true, checkout: checkout !== top ? 'elsewhere' : typeof step === 'string' ? 'current' : 'stale' };
}

function notSynced(reason: string): BoardSync {
  return { synced: false, reason };
}

async function answer(gitArguments: string[], cwd: string): Promise<string | null> {
  return git(gitArguments, cwd).catch(() => null);
}

// git's own sentence when it gave one, which is what lostRace reads.
function gitMessage(error: unknown): string {
  const stderr = (error as { stderr?: unknown } | null)?.stderr;
  return typeof stderr === 'string' && stderr.trim() !== '' ? stderr.trim() : failureText(error);
}

// The checkout whose board the app shows: the repository's main working tree, which for a card's
// worktree or a throwaway one is the project the worktree was made from. A bare repository has none, so
// a worktree of one is its own checkout. `git worktree list` names the main working tree first.
async function checkoutOf(top: string): Promise<string> {
  const list = await answer(['worktree', 'list', '--porcelain'], top);
  const [first] = (list ?? '').split('\n\n');
  const main = /^worktree (.*)$/m.exec(first ?? '')?.[1];
  if (main === undefined || /^bare$/m.test(first)) return top;
  return realPath(main) === realPath(top) ? top : main;
}

// A scratch work tree and index of its own, against the repository's objects and refs, and git run there.
type Scratch = { work: string; git(gitArguments: string[]): Promise<string> };

// The board at `ref`, read the way the app reads any board, from its files written into `folder`;
// with it, the explanation files the app seeds that git tracks at `ref`, and those of them that are not
// the app's current text, which the commit rewrites (board-decision-8).
type BoardAt = { board: Board; scratch: Scratch; trackedSeeds: string[]; staleSeeds: string[] };

async function boardAt(gitDirectory: string, ref: string, folder: string): Promise<BoardAt | { refusal: string }> {
  const work = join(folder, 'work');
  mkdirSync(work, { recursive: true });
  const environment = { GIT_DIR: gitDirectory, GIT_WORK_TREE: work, GIT_INDEX_FILE: join(folder, 'index') };
  const scratch: Scratch = { work, git: (gitArguments) => git(gitArguments, work, { environment }) };
  await scratch.git(['read-tree', ref]);
  const tracked = (await scratch.git(['ls-files', '--', ...BOARD_PATHSPECS, ...Object.keys(SEEDED_FILES)])).split('\n').filter((file) => file !== '');
  const trackedSeeds = tracked.filter((file) => file in SEEDED_FILES);
  if (tracked.length === trackedSeeds.length) return { refusal: `${ref.slice(0, 8)} has no board` };
  await scratch.git([...NO_HOOKS, 'checkout', '--quiet', '--', ...BOARD_PATHSPECS, ...trackedSeeds]);
  const read = readBoard(work, false);
  if (read.brokenFiles.length > 0) return { refusal: `board files at ${ref.slice(0, 8)} do not parse` };
  const staleSeeds = staleSeededFiles(work, trackedSeeds);
  return { board: read.board, scratch, trackedSeeds, staleSeeds };
}

// The commit of `board` on top of `parent`, made in the scratch folder its parent's board was read
// into, with each of `staleSeeds` rewritten to the app's text. -A, so a card removed or a board leaving
// board.json is a removal in the commit.
async function commitBoard(scratch: Scratch, board: Board, staleSeeds: readonly string[], parent: string, message: string): Promise<string> {
  writeBoard(scratch.work, board);
  // Every seeded file is written, but only the stale tracked ones are staged: one git leaves out stays out.
  // The scratch folder is origin's default branch, so a stale doc there is rewritten.
  seedBoardDirectory(scratch.work, true);
  await scratch.git(['add', '-A', '--', ...BOARD_PATHSPECS, ...staleSeeds]);
  const tree = await scratch.git(['write-tree']);
  return scratch.git(['commit-tree', tree, '-p', parent, '-m', message]);
}

// The checkout's own board edits, as the base its board was edited from (the board at its HEAD) and the
// board in its working tree; null when there are none or they are not the default branch's to publish.
// A refusal when a board file there does not parse: the card is missing from the board read, and
// replaying that would push its deletion. updateCheckout has the same blind spot and needs no check
// of its own: it only moves a checkout on the default branch, which this has already refused.
async function checkoutPending(
  checkout: string, gitDirectory: string, branch: string, tip: string, origin: Board, folder: string,
): Promise<{ base: Board; local: Board } | { refusal: string } | null> {
  const [onBranch, head, deleted] = await Promise.all([
    answer(['symbolic-ref', '--short', '-q', 'HEAD'], checkout),
    answer(['rev-parse', 'HEAD'], checkout),
    answer(['ls-files', '--deleted', '--', ...BOARD_PATHSPECS], checkout),
  ]);
  if (!publishesCheckout(onBranch, branch)) return null;
  // Unparsable where it is, or renamed to `.broken` by the app's read, which git sees as a deletion.
  // Named as git names them, with `/`, on every platform: the same paths `setAside` holds.
  const setAside = (deleted ?? '').split('\n').filter((file) => file !== '' && existsSync(join(checkout, `${file}${BROKEN_SUFFIX}`)));
  const refusal = damagedBoardRefusal([...readBoard(checkout, false).brokenFiles.map((file) => relative(checkout, file).split(sep).join('/')), ...setAside]);
  if (refusal !== null) return { refusal };
  const local = peekBoard(checkout);
  if (local === null || head === null) return null;
  const base = head === tip ? { board: origin } : await boardAt(gitDirectory, head, folder);
  if ('refusal' in base || sameBoard(base.board, local)) return null;
  return { base: base.board, local };
}

// The checkout brought up to `target`, when checkoutStep says it may be. What git says of it is asked
// first; the fast-forward itself is synchronous, so in the app no save from the screen lands between
// putting the board's files back to HEAD and laying the checkout's own edits over the new one.
//
// No stash: the board's files are the only ones touched. They are put back as HEAD has them (restore,
// and clean for a card file git does not know yet), the fast-forward then has nothing in its way, and
// the edits the checkout had are replayed onto what it lands on. A fast-forward that fails anyway puts
// the checkout's board back as it was. A tracked explanation file holding the app's text is put back
// too: the app's read wrote it, and git refuses a fast-forward over a file changed on both sides even
// when the two changes are the same. The target holds that text, so the fast-forward brings it back.
// Any other text there is someone's edit, and is left to the fast-forward: carried through when the
// target did not change the file, a failed fast-forward when it did.
async function updateCheckout(checkout: string, branch: string, target: string, trackedSeeds: readonly string[]): Promise<CheckoutStep> {
  const [head, onBranch, porcelain, behind] = await Promise.all([
    answer(['rev-parse', 'HEAD'], checkout),
    answer(['symbolic-ref', '--short', '-q', 'HEAD'], checkout),
    answer(['status', '--porcelain'], checkout),
    // Exit 0, nothing printed, when HEAD is an ancestor of the target.
    answer(['merge-base', '--is-ancestor', 'HEAD', target], checkout),
  ]);
  const step = checkoutStep({
    branch: onBranch,
    defaultBranch: branch,
    current: head === target,
    behind: head !== null && behind !== null,
    porcelain: porcelain ?? '',
  });
  if (step !== 'fast-forward') return step;
  const local = peekBoard(checkout);
  if (local === null) return { stay: 'its board files do not parse' };
  try {
    const written = trackedSeeds.filter((file) => readText(join(checkout, file)) === SEEDED_FILES[file]);
    gitNow(['restore', '--source=HEAD', '--staged', '--worktree', '--', ...BOARD_PATHSPECS, ...written], checkout);
    gitNow(['clean', '-f', '-q', '--', ...BOARD_PATHSPECS], checkout);
    const base = peekBoard(checkout);
    gitNow([...NO_HOOKS, 'merge', '--ff-only', '--quiet', target], checkout);
    const landed = peekBoard(checkout);
    const merged = base === null || landed === null ? local : rebaseBoardChange(base, local, landed);
    if (landed === null || !sameBoard(merged, landed)) writeBoard(checkout, merged);
    return step;
  } catch (error: unknown) {
    writeBoard(checkout, local);
    return { stay: `the fast-forward failed: ${fastForwardFailure(gitMessage(error))}` };
  }
}
