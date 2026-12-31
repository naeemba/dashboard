import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import type { Board } from '../../shared/board/board';
import { rebaseBoardChange, sameBoard } from '../../shared/board/board-merge';
import { failureText } from '../../shared/errors/failure';
import { isManagerPath } from '../../shared/manager/manager';
import { git, gitMessage, NO_HOOKS } from '../app/git';
import { baseBranch } from '../app/base-branch';
import { realPath } from '../app/real-path';
import { BROKEN_SUFFIX } from '../app/set-aside';
import { readText } from '../app/missing-file';
import { BOARD_FILE_PATH, BOARD_FOLDER_PATH, BOARD_PATHSPECS, SEEDED_FILES, boardTexts, moveBoardFiles, peekBoard, readBoard, writeBoard } from './board-store';
import { fastForwardFailure } from '../ship/ship';
import { fastForwardWords } from '../command/fast-forward-checkout';
import { checkoutStep, damagedBoardRefusal, editsBase, publishesCheckout, syncCommitMessage, type CheckoutStep } from './board-sync';
import { boardAt, publishBoard } from './board-publish-git';
import { keepPublishedBoard, publishedBoard } from './published-board';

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
// The fetch, commit and push are publishBoard's (board-publish-git.ts), which the create-task program
// shares; this is what a checkout adds on top: its own board edits replayed, and the checkout brought up
// to what landed.

export type BoardEdit = (board: Board) => Board;

// What a write ends in. Synced: the board is on origin now, and `checkout` says where that leaves the
// folder asked about: `current`, it holds that board on disk too (it was up to date or was
// fast-forwarded); `stale`, it is the project's checkout but could not be moved (checkoutStep says
// why), and holds the edit on top of its own board; `elsewhere`, it is a worktree, whose board is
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

  const published = await publishBoard<Replayed>({
    cwd: top, gitDirectory, remote, branch,
    edit: async ({ board, tip, reseeded, folder: scratch }) => {
      if (board === null) return { refusal: `${remote}/${branch} has no board` };
      const pending = await checkoutPending(checkout, branch, tip, board, scratch);
      if (pending !== null && 'refusal' in pending) return pending;
      const before = pending === null || sameBoard(pending.base, pending.local) ? board : rebaseBoardChange(pending.base, pending.local, board);
      const after = edit(before);
      return { board: after, message: syncCommitMessage(board, after, reseeded), value: { pending, before, after } };
    },
  });
  if ('refusal' in published) return notSynced(published.refusal);
  const { pending, before, after } = published.value;
  const step = await updateCheckout(checkout, branch, published.tip, published.trackedSeeds, pending?.local ?? null);
  if (typeof step === 'string') return synced(checkout, top, step);
  // The same change, not the edit run again, whose new timestamps the next sync would publish as a second
  // comment. Written before it is kept as published: kept and not written, it would read as taken back.
  const editsHere = checkout === top && after !== before;
  if (editsHere) writeBoard(top, rebaseBoardChange(before, after, readBoard(top, false).board));
  if (pending !== null) {
    keepPublishedBoard(pending.gitDirectory, pending.headBoard, editsHere ? rebaseBoardChange(before, after, pending.local) : pending.local);
  }
  return synced(checkout, top, step);
}

// The checkout's own board: `base`, what its edits are measured from (editsBase); `local`, what is in its
// working tree; `headBoard`, git's name for the board at its HEAD; and git's own folder for it.
type Pending = { base: Board; local: Board; headBoard: string; gitDirectory: string };
// What a sync put up: origin's board with the checkout's edits on it, `before` the caller's edit and `after`.
type Replayed = { pending: Pending | null; before: Board; after: Board };

function synced(checkout: string, top: string, step: CheckoutStep): BoardSync {
  return { synced: true, checkout: checkout !== top ? 'elsewhere' : typeof step === 'string' ? 'current' : 'stale' };
}

function notSynced(reason: string): BoardSync {
  return { synced: false, reason };
}

async function answer(gitArguments: string[], cwd: string): Promise<string | null> {
  return git(gitArguments, cwd).catch(() => null);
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

// The checkout's own board edits, as the base its board was edited from and the board in its working
// tree; null when it has no board, or one that is not the default branch's to publish.
// A refusal when a board file there does not parse: the card is missing from the board read, and
// replaying that would push its deletion.
async function checkoutPending(
  checkout: string, branch: string, tip: string, origin: Board, folder: string,
): Promise<Pending | { refusal: string } | null> {
  const [onBranch, head, deleted, gitDirectory] = await Promise.all([
    answer(['symbolic-ref', '--short', '-q', 'HEAD'], checkout),
    answer(['rev-parse', 'HEAD'], checkout),
    answer(['ls-files', '--deleted', '--', ...BOARD_PATHSPECS], checkout),
    git(['rev-parse', '--absolute-git-dir'], checkout),
  ]);
  if (!publishesCheckout(onBranch, branch)) return null;
  // Unparsable where it is, or renamed to `.broken` by the app's read, which git sees as a deletion.
  // Named as git names them, with `/`, on every platform: the same paths `setAside` holds.
  const setAside = (deleted ?? '').split('\n').filter((file) => file !== '' && existsSync(join(checkout, `${file}${BROKEN_SUFFIX}`)));
  const damaged = [...readBoard(checkout, false).brokenFiles.map((file) => relative(checkout, file).split(sep).join('/')), ...setAside];
  if (damaged.length > 0) return { refusal: damagedBoardRefusal("the project's checkout", damaged) };
  const local = peekBoard(checkout);
  if (local === null || head === null) return null;
  const [headBoard, atHead] = await Promise.all([
    git(['ls-tree', head, '--', BOARD_FOLDER_PATH, BOARD_FILE_PATH], checkout),
    head === tip ? origin : boardAt(gitDirectory, head, folder).then((at) => ('board' in at ? at.board : null)),
  ]);
  if (atHead === null) return null;
  const base = head === tip ? atHead : editsBase(atHead, publishedBoard(gitDirectory, headBoard), local);
  return { base, local, headBoard, gitDirectory };
}

// The checkout brought up to `target`, when checkoutStep says it may be. A step at a time, so the app
// answers in between, and a save may land at any point (board-decision-39).
//
// No stash. The target's board, with the checkout's edits on it, is put in the checkout first (layBoard),
// so a sync in another process finds newer cards over the old HEAD, never old ones over the new. The index
// is then given the target's board, and the fast-forward leaves files that are already its own alone,
// whatever a save has put in them since. One that fails puts the board back, under any such save.
//
// A tracked explanation file holding the app's text goes into the index the same way: the app's read
// wrote it, and the target holds that text too. Any other text there is someone's edit, and is left to
// the fast-forward: carried through when the target did not change the file, a failed fast-forward when
// it did.
//
// `published` is the checkout's board as this sync published it, null when it did not: only an edit made
// since is laid over the new HEAD. Measured from the old HEAD, a card this checkout moved long ago would
// go back over the column origin has it in now.
//
// Never throws: the push has landed, and a caller told otherwise would make its edit a second time.
export async function updateCheckout(
  checkout: string, branch: string, target: string, trackedSeeds: readonly string[], published: Board | null,
): Promise<CheckoutStep> {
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
  if (head === null || step !== 'fast-forward') return step;
  try {
    return await fastForward(checkout, branch, head, target, trackedSeeds, published);
  } catch (error: unknown) {
    return { stay: failureText(error) };
  }
}

async function fastForward(
  checkout: string, branch: string, head: string, target: string, trackedSeeds: readonly string[], published: Board | null,
): Promise<CheckoutStep> {
  if (peekBoard(checkout, true) === null) return { stay: UNPARSED };
  const gitDirectory = await git(['rev-parse', '--absolute-git-dir'], checkout);
  // In git's folder, on the checkout's own disk, so layBoard can rename files out of it.
  const scratch = mkdtempSync(join(gitDirectory, 'board-sync-'));
  try {
    const boardIn = async (ref: string): Promise<BoardFiles> => {
      const at = await boardAt(gitDirectory, ref, join(scratch, ref));
      const folder = at.scratch.work;
      return { folder, board: 'board' in at ? at.board : peekBoard(folder) };
    };
    const landed = await boardIn(target);
    if (landed.board === null) return { stay: `${branch} on origin has no board` };
    const base = published ?? (await boardIn(head)).board;
    const laid = await layBoard(checkout, head, landed, base, landed.board);
    const seeds = trackedSeeds.filter((file) => readText(join(checkout, file)) === SEEDED_FILES[file]);
    const boardInIndexFrom = (ref: string) => git([...NO_HOOKS, 'restore', `--source=${ref}`, '--staged', '--', ...BOARD_PATHSPECS, ...seeds], checkout);
    try {
      await boardInIndexFrom(target);
      // A user's merge.autoStash would take the board's files away under a save.
      await git([...NO_HOOKS, '-c', 'merge.autoStash=false', ...fastForwardWords(target)], checkout);
    } catch (error: unknown) {
      // Each on its own: the lock that failed the fast-forward fails the index too, and the files still go back.
      await boardInIndexFrom('HEAD').catch(() => undefined);
      await boardIn(head).then((files) => layBoard(checkout, head, files, laid.after, laid.before)).catch(() => undefined);
      return { stay: `the fast-forward failed: ${fastForwardFailure(gitMessage(error))}` };
    }
    return 'fast-forward';
  } finally {
    // A folder left behind does not undo a fast-forward that landed.
    await rm(scratch, { recursive: true, force: true }).catch(() => undefined);
  }
}

const UNPARSED = 'its board files do not parse';

// A board's files written out in a scratch folder, and the board in them.
type BoardFiles = { folder: string; board: Board | null };

// The checkout's edits since `base` put onto the board `onto`, and that board put in the checkout by moving
// files out of `files`, the ones git has for it. Answers with the checkout's board before and after.
//
// A save made while the edits were worked out has changed a file about to be replaced, and they are worked
// out again; the last look and the moves are one step, so no save from the screen lands between them.
//
// Throws, with the checkout's files as they were, when a card file does not parse, which would read as a
// deleted card, or when HEAD is no longer `head`: another process has moved it, and laid its own board.
async function layBoard(
  checkout: string, head: string, files: BoardFiles, base: Board | null, onto: Board,
): Promise<{ before: Board; after: Board }> {
  const { folder } = files;
  let inFolder = files.board;
  for (;;) {
    await nextTurn();
    const here = boardTexts(checkout);
    const before = peekBoard(checkout, true);
    if (before === null) throw new Error(UNPARSED);
    await nextTurn();
    let after = before;
    // A replay of no edits still joins the comments of both boards, which would leave a failed fast-forward's.
    if (base !== null) after = sameBoard(base, before) ? onto : rebaseBoardChange(base, before, onto);
    await nextTurn();
    if (inFolder === null || !sameBoard(after, inFolder)) writeBoard(folder, after);
    inFolder = after;
    await nextTurn();
    const wanted = boardTexts(folder);
    const changed = [...new Set([...here.keys(), ...wanted.keys()])].filter((file) => here.get(file) !== wanted.get(file));
    if ((await answer(['rev-parse', 'HEAD'], checkout)) !== head) throw new Error('its HEAD moved meanwhile');
    if (moveBoardFiles(folder, checkout, changed, here)) return { before, after };
  }
}
