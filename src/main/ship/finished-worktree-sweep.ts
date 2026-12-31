import { boardFolderPath, boardsWhenChanged, peekCard, readBoard } from '../board/board-store';
import { isCardSetAside } from '../board/board-files';
import { columnUnclear, followedPullRequest, isCancelled, needsWorktree, worktreeKept } from './finished-worktree';
import { failureText } from '../../shared/errors/failure';
import { allCards, cardById, type Board } from '../../shared/board/board';
import type { WorktreeRemoval, WorktreeEntry } from '../../shared/app/bridge';
import { namedFiles } from '../../shared/ship/named-files';

// A finished card's worktree, removed on a timer once nothing stands in it. An agent cannot remove the
// folder it is standing in, and without this every shipped card leaves one beside the project for good.

export type FinishedWorktreePorts = {
  // Read fresh each tick: a ship or a removal between two ticks changes it.
  worktrees: () => readonly WorktreeEntry[];
  // The page a project is open on, or -1 when it is not open at all.
  slotOf: (projectPath: string) => number;
  // Whether an agent is still working in this pane. Not whether one is running: Claude Code sits at its
  // prompt when the card is done rather than exiting. slot-panes.ts says how the answer gets here.
  agentWorksIn: (slot: number, pane: number | null) => boolean;
  // Whether any pane still has a shell standing in this folder, or a program running there that it
  // started from somewhere else: a dev server, or an nvim with unsaved edits, never has its folder
  // taken away underneath it.
  shellLivesIn: (worktreePath: string) => Promise<boolean>;
  // Never forced: what an agent left uncommitted exists nowhere else.
  removeWorktree: (worktreePath: string) => Promise<WorktreeRemoval>;
  // Run this with the project's git queue held, the one the ships use.
  queue: <T>(key: string, run: () => Promise<T>) => Promise<T>;
  // Write the project's board. Main's watcher is not told, so the screen still redraws from it.
  writeBoard: (projectPath: string, board: Board) => void;
  // Whether the card is on a run of its column (column-runs.ts), or one waits in the queue: its worktree and
  // agent are not the sweep's.
  runOn: (cardId: string) => boolean;
};

// The pull request this card's work opened, or null while there is none yet. Two sources, in this order:
// the number card.follow put on the project's card (followedPullRequest), then any number already on the
// worktree's own board, which only arrives with the base the ship cut from.
//
// peekCard rather than readBoard: readBoard moves a board file it cannot parse aside, and in a
// worktree that file is tracked and committed. A sweep running on a timer must not delete a branch's
// board because the agent in it wrote a broken one.
//
// A worktree number equal to the project card's own is not counted: it can only be an earlier pull
// request's, which came with the base of a card shipped again.
function pullRequestOf(entry: WorktreeEntry, project: Board | null): number | null {
  const followed = project === null ? null : followedPullRequest(project, entry.cardId);
  // An agent in the sandbox writes its worktree's board, so the number there is only what it says.
  if (followed !== null || entry.sandboxed) return followed;
  const written = peekCard(entry.worktreePath, entry.cardId)?.pullRequest ?? null;
  if (written === null) return null;
  return project !== null && cardById(project, entry.cardId)?.pullRequest === written ? null : written;
}

// Whether the card is still in the column that `kept`, the board the sweep keeps between ticks, has it in.
// A card file saved in place is not on that board yet, and the worktree of a card taken back out of Done
// would be removed (board-decision-36).
function isStillWhereKept(kept: Board, entry: WorktreeEntry): boolean {
  const columnOf = (board: Board) => board.columns.find((column) => column.cards.some((card) => card.id === entry.cardId));
  try {
    return columnOf(readBoard(entry.projectPath).board)?.name === columnOf(kept)?.name;
  } catch {
    return false;
  }
}

// When git refuses, the card says so, once.
async function clearWorktree(ports: FinishedWorktreePorts, entry: WorktreeEntry): Promise<void> {
  const removed = await ports
    .queue(entry.projectPath, () => ports.removeWorktree(entry.worktreePath))
    .catch((error: unknown) => ({ ok: false, message: failureText(error), dirty: [] as string[] }));
  if (removed.ok) return;
  const reason = removed.dirty.length > 0
    ? `uncommitted changes in ${entry.branch} (${namedFiles(removed.dirty)}), remove it from the worktree list`
    : `${removed.message}; remove it from the worktree list once that is dealt with`;
  try {
    const next = worktreeKept(readBoard(entry.projectPath).board, entry.cardId, reason);
    if (next) ports.writeBoard(entry.projectPath, next);
  } catch {
    // A board that cannot be read or written: the worktree list still says where this card's work went.
  }
}

export type FinishedWorktreeSweep = {
  run: () => Promise<void>;
  // This card is being worked on again, so its worktree is to be cleared once more when it is finished.
  forget: (cardId: string) => void;
};

export function finishedWorktreeSweep(ports: FinishedWorktreePorts): FinishedWorktreeSweep {
  // Cards whose worktree the sweep has nothing more to do with this run: removed, refused, or a card
  // deleted from its board.
  const settled = new Set<string>();
  const sweptBoards = boardsWhenChanged();

  // A board found out of date is let go, so the next tick acts on the card's new column instead of
  // finding it moved again every five seconds.
  function isStillThere(kept: Board, entry: WorktreeEntry): boolean {
    const isThere = isStillWhereKept(kept, entry);
    if (!isThere) sweptBoards.forget(entry.projectPath);
    return isThere;
  }

  // Every guard runs before the first await, and so does the mark, so a run can start while the last one
  // is still out without two of them removing the same worktree.
  async function sweepOne(entry: WorktreeEntry, boardOf: (projectPath: string) => Board | null): Promise<void> {
    if (settled.has(entry.cardId) || ports.runOn(entry.cardId)) return;
    const slot = ports.slotOf(entry.projectPath);
    if (slot === -1 || ports.agentWorksIn(slot, entry.pane)) return;
    const board = boardOf(entry.projectPath);
    if (board === null || pullRequestOf(entry, board) === null) return;
    // A cancelled card keeps its worktree until the worktree dialog removes it (board-decision-4).
    if (columnUnclear(board, entry.cardId) || isCancelled(board, entry.cardId)) return;
    const needed = needsWorktree(board, entry.cardId);
    if (needed === null) {
      // Marked only when the card was deleted, to spare a listing of its folders every tick. An empty board
      // is a whole board.json moved aside, and a card set aside can be restored: both can come back.
      if (allCards(board).length > 0 && !isCardSetAside(boardFolderPath(entry.projectPath), entry.cardId)) settled.add(entry.cardId);
      return;
    }
    if (needed) return;
    // Marked before asking, because asking waits on `ps` and `lsof`. The mark comes off again while a shell
    // still stands in it, so the worktree goes on the first tick after the last one is closed.
    settled.add(entry.cardId);
    if (await ports.shellLivesIn(entry.worktreePath) || !isStillThere(board, entry)) {
      settled.delete(entry.cardId);
      return;
    }
    await clearWorktree(ports, entry);
  }

  return {
    // Every card at once: two in one project still go one at a time, which is what the queue is for. Each
    // project's board is asked for once per run, on the first worktree that gets far enough to ask.
    async run() {
      const boards = new Map<string, Board | null>();
      const boardOf = (projectPath: string): Board | null => {
        if (!boards.has(projectPath)) boards.set(projectPath, sweptBoards.boardOf(projectPath));
        return boards.get(projectPath) ?? null;
      };
      await Promise.all(ports.worktrees().map((entry) => sweepOne(entry, boardOf)));
    },
    forget: (cardId) => { settled.delete(cardId); },
  };
}
