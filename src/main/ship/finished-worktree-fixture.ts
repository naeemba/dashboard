import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { readBoard, writeBoard } from '../board/board-store';
import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { DEFAULT_PRIORITY, moveCardById, setPullRequest, type Board } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import type { FinishedWorktreePorts } from './finished-worktree-sweep';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { temporaryFolder } from '../testing/temporary-folder';

// What finished-worktree-sweep.test.ts builds a sweep from.
export const CARD = '7bd176c4-65d3-45b6-8237-58625797ea93';

function folder(): string {
  return temporaryFolder('dashboard-finished-worktree-');
}

// One card in Backlog. Another id gives a board that parses and has cards on it, none of them this card:
// the deleted card, as against the empty board that has lost every card at once.
export function boardWithCard(pullRequest: number | null, id = CARD): Board {
  const board = formerBoard();
  const withCard = {
    columns: board.columns.map((column, at) => (at === 0
      ? { ...column, cards: [{ id, title: 'Ship it', notes: '', priority: DEFAULT_PRIORITY, parent: null }] }
      : column)),
  };
  return pullRequest === null ? withCard : setPullRequest(withCard, { column: 0, card: 0 }, pullRequest).board;
}

// The project's card in Done with the pull request card.follow put on it, the one that merged.
export function inDone(pullRequest: number): Board {
  const board = boardWithCard(pullRequest);
  return moveCardById(board, CARD, 5) ?? board;
}

// A project and the worktree beside it, each with a board of its own: the project's is what the sweep
// moves the card on, and the worktree's is where a number that came in with the base sits.
export function flight(pullRequest: number | null): { entry: WorktreeEntry; projectPath: string } {
  const projectPath = folder();
  const worktreePath = folder();
  writeBoard(projectPath, boardWithCard(null));
  mkdirSync(join(worktreePath, DASHBOARD_FOLDER_NAME), { recursive: true });
  writeBoard(worktreePath, boardWithCard(pullRequest));
  return {
    projectPath,
    entry: {
      cardId: CARD,
      title: 'Ship it',
      projectPath,
      branch: 'ship-it',
      worktreePath,
      pane: 3,
      startedAt: '2026-09-16T09:00:00.000Z',
    },
  };
}

export type Recorded = { removed: string[] };

export function ports(entry: WorktreeEntry, over: Partial<FinishedWorktreePorts> = {}): { ports: FinishedWorktreePorts; log: Recorded } {
  const log: Recorded = { removed: [] };
  return {
    log,
    ports: {
      worktrees: () => [entry],
      slotOf: () => 0,
      runOn: () => false,
      agentWorksIn: () => false,
      shellLivesIn: async () => false,
      removeWorktree: async (worktreePath) => {
        log.removed.push(worktreePath);
        return { ok: true, message: '', dirty: [] };
      },
      queue: (_key, run) => run(),
      writeBoard: (projectPath, board) => { writeBoard(projectPath, board); },
      ...over,
    },
  };
}

export function columnOfCard(projectPath: string): string {
  const board = readBoard(projectPath).board;
  return board.columns.find((column) => column.cards.some((card) => card.id === CARD))?.name ?? '';
}
