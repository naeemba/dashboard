import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { join, relative, sep } from 'node:path';
import type { Board } from '../../shared/board/board';
import { sameBoard } from '../../shared/board/board-merge';
import { git, gitFailure, gitMessage, NO_HOOKS } from '../app/git';
import { BOARD_PATHSPECS, SEEDED_FILES, seedBoardDirectory, staleSeededFiles, readBoard, writeBoard } from './board-store';
import {
  FETCH_TIMEOUT,
  PUSH_TIMEOUT,
  SYNC_ATTEMPTS,
  damagedBoardRefusal,
  droppedConnection,
  droppedPushReason,
  lostRace,
  retryAfter,
  stoppedPush,
} from './board-sync';

// One board edit put onto `<remote>/<branch>`: the one loop every writer of the default branch's board
// goes through, the `board` command and the app through syncBoard (board-sync-git.ts) and the
// create-task program. Fetch, the board at the fetched tip read into a scratch folder, the caller's
// edit of it, one commit on that tip, one push; a lost race, a dropped connection or a push stopped on
// its timeout fetched and tried again (retryAfter), and a push that landed with its answer lost, on
// any try, not made twice.
//
// The commit is made in a scratch folder holding only the tip's board files, with an index of its own:
// the branch, HEAD, index and working tree of the checkout it runs from are not touched, and a program
// killed half way leaves a folder in the temp folder, never a `git worktree` record (board-decision-5).

// What the edit is handed: the board at the fetched tip (null when it has none), the tip, whether the
// commit will rewrite stale explanation files there (board-decision-8), and a folder of its own inside
// this try's scratch folder.
export type PublishBase = { board: Board | null; tip: string; reseeded: boolean; folder: string };

// What the edit answers: the board to commit, with its commit message and what the caller says of it,
// or a refusal in the caller's words. A board the same as the tip's is not committed.
export type PublishChange<T> = { board: Board; message: string; value: T } | { refusal: string };

export type PublishRequest<T> = {
  // The folder git runs in: the repository's working tree, or any folder inside it.
  cwd: string;
  gitDirectory: string;
  remote: string;
  branch: string;
  edit(base: PublishBase): Promise<PublishChange<T>>;
  dryRun?: boolean;
};

// Published: origin's branch is at `tip`, which holds `commit` when the edit made one, with
// `trackedSeeds` the explanation files git tracks there. Staged, on a dry run: what the commit would
// have held, as `git add --dry-run` says it, and nothing pushed.
export type Published<T> = { tip: string; commit: string | null; trackedSeeds: string[]; value: T };
export type Staged<T> = { staged: string; value: T };
export type Refused = { refusal: string };

export function publishBoard<T>(request: PublishRequest<T> & { dryRun: true }): Promise<Staged<T> | Refused>;
export function publishBoard<T>(request: PublishRequest<T> & { dryRun?: false }): Promise<Published<T> | Refused>;
export async function publishBoard<T>(request: PublishRequest<T>): Promise<Published<T> | Staged<T> | Refused> {
  const { cwd, gitDirectory, remote, branch, edit } = request;
  const target = `${remote}/${branch}`;
  // Every commit a try pushed whose answer never came back, and what its edit said: any of them may
  // have landed all the same, and late: a push stopped on its timeout can move the ref after the next
  // try's fetch, so the one before last can be the one on origin.
  const pushed: { commit: string; value: T }[] = [];
  for (let attempt = 1; ; attempt += 1) {
    try {
      await git(['fetch', '--quiet', remote, branch], cwd, { timeout: FETCH_TIMEOUT });
    } catch (error: unknown) {
      const pause = retryAfter(attempt, gitMessage(error), false);
      if (pause === null) return { refusal: `cannot fetch ${target}: ${gitFailure(error, FETCH_TIMEOUT)}` };
      await delay(pause);
      continue;
    }
    const tip = await git(['rev-parse', '--verify', `refs/remotes/${target}^{commit}`], cwd);
    // Already on origin: the edit is not run again, since a `comment` or an `add` run twice is two.
    const landed = await landedPush(pushed, tip, cwd);
    if (landed !== undefined) {
      const trackedSeeds = (await git(['ls-tree', '-r', '--name-only', tip, '--', ...Object.keys(SEEDED_FILES)], cwd)).split('\n').filter((file) => file !== '');
      return { tip, commit: landed.commit, trackedSeeds, value: landed.value };
    }
    const scratch = mkdtempSync(join(tmpdir(), 'board-sync-'));
    try {
      const origin = await boardAt(gitDirectory, tip, join(scratch, 'origin'));
      if ('brokenFiles' in origin) return { refusal: damagedBoardRefusal(target, origin.brokenFiles) };
      const reseeded = origin.staleSeeds.length > 0;
      const change = await edit({ board: origin.board, tip, reseeded, folder: join(scratch, 'edit') });
      if ('refusal' in change) return change;
      if (request.dryRun === true) return { staged: await stageBoard(origin.scratch, change.board, origin.staleSeeds, true), value: change.value };
      if (origin.board !== null && sameBoard(origin.board, change.board) && !reseeded) {
        return { tip, commit: null, trackedSeeds: origin.trackedSeeds, value: change.value };
      }
      const commit = await commitBoard(origin.scratch, change.board, origin.staleSeeds, tip, change.message);
      try {
        await git([...NO_HOOKS, 'push', '--quiet', remote, `${commit}:refs/heads/${branch}`], cwd, { timeout: PUSH_TIMEOUT });
      } catch (error: unknown) {
        pushed.push({ commit, value: change.value });
        const gitWords = gitFailure(error, PUSH_TIMEOUT);
        const pause = retryAfter(attempt, gitWords, true);
        if (pause === null) return { refusal: pushRefusal(target, gitWords) };
        await delay(pause);
        continue;
      }
      return { tip: commit, commit, trackedSeeds: origin.trackedSeeds, value: change.value };
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

// The first of `pushed` that `tip` holds, if any.
async function landedPush<T>(pushed: readonly { commit: string; value: T }[], tip: string, cwd: string): Promise<{ commit: string; value: T } | undefined> {
  for (const push of pushed) {
    if (await git(['merge-base', '--is-ancestor', push.commit, tip], cwd).then(() => true, () => false)) return push;
  }
  return undefined;
}

// Why the last try's push did not go through: the race it lost every time, the connection that dropped
// or ran out of time under it, or what origin answered.
function pushRefusal(target: string, gitWords: string): string {
  if (lostRace(gitWords)) return `the push to ${target} lost a race to another writer on the last of ${SYNC_ATTEMPTS} tries`;
  if (droppedConnection(gitWords) || stoppedPush(gitWords)) return droppedPushReason(target, gitWords);
  return `the push to ${target} was refused: ${gitWords}`;
}

// A scratch work tree and index of its own, against the repository's objects and refs, and git run there.
type Scratch = { work: string; git(gitArguments: string[]): Promise<string> };

// The board at `ref`, read the way the app reads any board, from its files written into `folder` (null
// when `ref` has none); with it, the explanation files the app seeds that git tracks at `ref`, and those
// of them that are not the app's current text, which the commit rewrites (board-decision-8). The board
// files that do not parse instead, named as git names them, with `/`: a card missing from what was read,
// and committing that would be committing its deletion.
type BoardAt = { board: Board | null; scratch: Scratch; trackedSeeds: string[]; staleSeeds: string[] };

export async function boardAt(gitDirectory: string, ref: string, folder: string): Promise<BoardAt | { brokenFiles: string[]; scratch: Scratch }> {
  const work = join(folder, 'work');
  mkdirSync(work, { recursive: true });
  const environment = { GIT_DIR: gitDirectory, GIT_WORK_TREE: work, GIT_INDEX_FILE: join(folder, 'index') };
  const scratch: Scratch = { work, git: (gitArguments) => git(gitArguments, work, { environment }) };
  await scratch.git(['read-tree', ref]);
  const tracked = (await scratch.git(['ls-files', '--', ...BOARD_PATHSPECS, ...Object.keys(SEEDED_FILES)])).split('\n').filter((file) => file !== '');
  const trackedSeeds = tracked.filter((file) => file in SEEDED_FILES);
  const hasBoard = tracked.length > trackedSeeds.length;
  // The pathspecs rather than every card's name, which on a big board would pass Windows' command-line
  // length; with no board they match nothing, and git refuses a pathspec that does.
  const checkedOut = hasBoard ? [...BOARD_PATHSPECS, ...trackedSeeds] : trackedSeeds;
  if (checkedOut.length > 0) await scratch.git([...NO_HOOKS, 'checkout', '--quiet', '--', ...checkedOut]);
  const staleSeeds = staleSeededFiles(work, trackedSeeds);
  if (!hasBoard) return { board: null, scratch, trackedSeeds, staleSeeds };
  const read = readBoard(work, false);
  if (read.brokenFiles.length > 0) return { brokenFiles: read.brokenFiles.map((file) => relative(work, file).split(sep).join('/')), scratch };
  return { board: read.board, scratch, trackedSeeds, staleSeeds };
}

// `board` written into the scratch folder its parent's board was read into, with each of `staleSeeds`
// rewritten to the app's text, and staged: -A, so a card removed or a board leaving board.json is a
// removal in the commit. With `dryRun`, nothing is staged, and git's list of what would be is answered.
async function stageBoard(scratch: Scratch, board: Board, staleSeeds: readonly string[], dryRun: boolean): Promise<string> {
  writeBoard(scratch.work, board);
  // Every seeded file is written, but only the stale tracked ones are staged: one git leaves out stays out.
  // The scratch folder is origin's default branch, so a stale doc there is rewritten.
  seedBoardDirectory(scratch.work, true);
  return scratch.git(['add', ...(dryRun ? ['--dry-run'] : []), '-A', '--', ...BOARD_PATHSPECS, ...staleSeeds]);
}

// The commit of `board` on top of `parent`.
async function commitBoard(scratch: Scratch, board: Board, staleSeeds: readonly string[], parent: string, message: string): Promise<string> {
  await stageBoard(scratch, board, staleSeeds, false);
  const tree = await scratch.git(['write-tree']);
  return scratch.git(['commit-tree', tree, '-p', parent, '-m', message]);
}
