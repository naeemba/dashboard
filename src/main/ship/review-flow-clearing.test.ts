import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOARD_FOLDER_PATH, peekBoard, readBoard, writeBoard } from '../board/board-store';
import { CANCELLED_COLUMN, columnNamed, moveCardById, newColumn, reviewColumnIndex, REVIEW_COLUMN } from '../../shared/board/board';
import { COLUMN_SETTINGS_FILE } from '../../shared/board/column-type';
import { CARD, boardWithCard, columnOfCard, flight, inDone, MOVED, ports, sweepWith } from './review-flow-fixture';
import { reviewSweep } from './review-flow';

vi.mock('../board/board-store', { spy: true });

// The card's file written over where it is, as an editor saves it: no folder changes, so the board the
// sweep keeps still has the card in its old column.
function editColumnInPlace(projectPath: string, from: string, to: string): void {
  const folder = join(projectPath, BOARD_FOLDER_PATH);
  const [name] = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((path) => path.endsWith('.md'));
  const text = readFileSync(join(folder, name), 'utf8');
  writeFileSync(join(folder, name), text.replace(`column: ${from}`, `column: ${to}`));
  expect(columnOfCard(projectPath)).toBe(to);
}

// A board changed in the last two seconds is always read again.
function letTheBoardSettle(): void {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 10_000 });
}

afterEach(() => { vi.useRealTimers(); });

// The review sweep's other half: a card past Review has its worktree removed, once nothing stands in
// it, and kept, with the card saying why, when git refuses.
describe('reviewSweep clearing a finished worktree', () => {
  // A review that ended the way it was meant to: the pull request merged and the card in Done, still
  // carrying its number, and the worktree carrying the same one from a base card.follow's board commit
  // came in with. The card's own column is the only thing saying the review already happened — and once
  // it has, the worktree has nothing left to do.
  it('removes the worktree of a card the review moved past Review, without reviewing it again', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    const { ports: made, log } = ports({ ...entry, reviewing: true });
    const sweep = sweepWith(made);
    await sweep.run();
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
    expect(log.started).toEqual([]);
    expect(columnOfCard(projectPath)).toBe('Done');
  });

  it('keeps the worktree of a card past Review while a run is on it, and removes it once the run is over', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let isOnRun = true;
    const { ports: made, log } = ports(entry, { runOn: () => isOnRun });
    const sweep = sweepWith(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    isOnRun = false;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // The whole run in one sitting: the sweep starts the review, the review merges, the card reaches
  // Done. The mark the start put on must not keep the sweep from the Done card's worktree until a
  // restart, which is how every reviewed card's folder stayed on disk for the rest of the run.
  it('removes the worktree of a card it reviewed once the card reaches Done in the same run', async () => {
    const { entry, projectPath } = flight(12);
    const { ports: made, log } = ports(entry);
    const sweep = sweepWith(made);
    await sweep.run();
    expect(log.started).toHaveLength(1);
    writeBoard(projectPath, inDone(12));
    await sweep.run();
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath, entry.worktreePath]);
  });

  it('reads no whole board on a tick with nothing changed', async () => {
    const { entry } = flight(null);
    letTheBoardSettle();
    const sweep = sweepWith(ports(entry).ports);
    await sweep.run();
    vi.mocked(readBoard).mockClear();
    vi.mocked(peekBoard).mockClear();
    await sweep.run();
    expect(readBoard).not.toHaveBeenCalled();
    expect(peekBoard).not.toHaveBeenCalled();
  });

  // The usual case: nothing on the worktree's board, only the number card.follow put on the card.
  it('removes the worktree of a card in Done whose worktree board has no number', async () => {
    const { entry, projectPath } = flight(null);
    writeBoard(projectPath, inDone(15));
    const { ports: made, log } = ports({ ...entry, reviewing: true });
    await sweepWith(made).run();
    expect(log.removed).toEqual([entry.worktreePath]);
    expect(log.started).toEqual([]);
  });

  // Cancelled is past Review on a board as shipped, but a cancelled card may be taken back up: its
  // worktree waits for the worktree dialog (board-decision-4).
  it('keeps the worktree of a cancelled card and starts no review for it', async () => {
    const { entry, projectPath } = flight(12);
    const board = boardWithCard(null);
    writeBoard(projectPath, moveCardById(board, CARD, columnNamed(board, CANCELLED_COLUMN)) ?? board);
    const { ports: made, log } = ports(entry);
    await sweepWith(made).run();
    expect(log.removed).toEqual([]);
    expect(log.started).toEqual([]);
  });

  // `canceled` reads as in progress, which right of Review is past it.
  it('leaves the card alone while its column\'s type is misspelt, and goes on once it is mended', async () => {
    const { entry, projectPath } = flight(12);
    const settled = (type: string) => {
      const board = boardWithCard(null);
      const at = columnNamed(board, CANCELLED_COLUMN);
      const moved = moveCardById(board, CARD, at) ?? board;
      return { ...moved, columns: moved.columns.with(at, newColumn('Dropped', moved.columns[at].cards, { type })) };
    };
    writeBoard(projectPath, settled('canceled'));
    const { ports: made, log } = ports(entry);
    const sweep = sweepWith(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    writeBoard(projectPath, settled('finished'));
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // With the settings gone, Dropped reads as in progress and so past Review.
  it('leaves a cancelled card alone while the settings file cannot be read', async () => {
    const { entry, projectPath } = flight(12);
    const board = boardWithCard(null);
    const at = columnNamed(board, CANCELLED_COLUMN);
    const moved = moveCardById(board, CARD, at) ?? board;
    writeBoard(projectPath, { columns: moved.columns.with(at, newColumn('Dropped', moved.columns[at].cards, { type: 'cancelled' })) });
    writeFileSync(join(projectPath, BOARD_FOLDER_PATH, COLUMN_SETTINGS_FILE), '{ "columns": { "Dropped": { "type": "cancelled" }, } }');
    const { ports: made, log } = ports(entry);
    await sweepWith(made).run();
    expect(columnOfCard(projectPath)).toBe('Dropped');
    expect([log.removed, log.started]).toEqual([[], []]);
  });

  it('leaves a finished card alone while Review\'s own settings hold a mistake', async () => {
    const { entry, projectPath } = flight(12);
    const board = inDone(12);
    writeBoard(projectPath, { columns: board.columns.with(reviewColumnIndex(board), newColumn(REVIEW_COLUMN, [], { type: 'in progres' })) });
    const { ports: made, log } = ports(entry);
    await sweepWith(made).run();
    expect([log.removed, log.started]).toEqual([[], []]);
  });

  // The review agent is still writing its summary when the card reaches Done. Taking the folder then
  // kills the shell mid-sentence.
  it('waits for the review agent to stop before removing a finished worktree', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let working = true;
    const { ports: made, log } = ports({ ...entry, reviewing: true }, { agentWorksIn: () => working });
    const sweep = sweepWith(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    working = false;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // The review is done and quiet, but its pane is still open: you may be typing a follow-up into it, or
  // have an editor open in the folder. Removing the worktree would kill that shell, so it waits until
  // the last one is closed, and then goes.
  it('keeps a finished worktree while a shell still stands in it', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let open = true;
    const { ports: made, log } = ports({ ...entry, reviewing: true }, { shellLivesIn: async () => open });
    const sweep = sweepWith(made);
    await sweep.run();
    await sweep.run();
    expect(log.removed).toEqual([]);
    open = false;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  it.each(['Doing', CANCELLED_COLUMN])('keeps the worktree of a card edited in place from Done to %s', async (column) => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    letTheBoardSettle();
    let open = true;
    const { ports: made, log } = ports({ ...entry, reviewing: true }, { shellLivesIn: async () => open });
    const sweep = sweepWith(made);
    await sweep.run();
    editColumnInPlace(projectPath, 'Done', column);
    open = false;
    await sweep.run();
    expect(log.removed).toEqual([]);
  });

  it('reviews a card edited in place from Done to Review once its terminal is closed', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    letTheBoardSettle();
    let open = true;
    const moved: string[] = [];
    const { ports: made, log } = ports(entry, {
      shellLivesIn: async () => open,
      arrived: async ({ cardId }) => { moved.push(cardId); return MOVED; },
    });
    const sweep = reviewSweep(made);
    await sweep.run();
    editColumnInPlace(projectPath, 'Done', REVIEW_COLUMN);
    open = false;
    // The first tick finds the card moved, the second acts on it.
    await sweep.run();
    await sweep.run();
    expect(moved).toEqual([CARD]);
    expect(log.removed).toEqual([]);
  });

  it('keeps a finished worktree while the board cannot be read, and removes it once it can', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    letTheBoardSettle();
    let open = true;
    const { ports: made, log } = ports({ ...entry, reviewing: true }, { shellLivesIn: async () => open });
    const sweep = sweepWith(made);
    await sweep.run();
    open = false;
    vi.mocked(readBoard).mockImplementationOnce(() => { throw new Error('EACCES'); });
    await sweep.run();
    expect(log.removed).toEqual([]);
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  it('does not move a card edited in place to Cancelled into Review', async () => {
    const { entry, projectPath } = flight(12);
    const board = boardWithCard(12);
    writeBoard(projectPath, moveCardById(board, CARD, reviewColumnIndex(board)) ?? board);
    letTheBoardSettle();
    let reviewing = true;
    const moved: string[] = [];
    const { ports: made } = ports(entry, {
      worktrees: () => [{ ...entry, reviewing }],
      arrived: async ({ cardId }) => { moved.push(cardId); return MOVED; },
    });
    const sweep = reviewSweep(made);
    await sweep.run();
    editColumnInPlace(projectPath, REVIEW_COLUMN, CANCELLED_COLUMN);
    reviewing = false;
    await sweep.run();
    expect(moved).toEqual([]);
  });

  // `lsof` stuck longer than the five-second tick. The next run must not reach the same card and remove
  // the worktree a second time: git would refuse the second, and the card would say the worktree was
  // kept when it is already gone.
  it('removes a finished worktree once when a run starts before the last one has asked', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let answer: (lives: boolean) => void = () => undefined;
    const asked = new Promise<boolean>((resolve) => { answer = resolve; });
    const { ports: made, log } = ports({ ...entry, reviewing: true }, { shellLivesIn: () => asked });
    const sweep = sweepWith(made);
    const first = sweep.run();
    const second = sweep.run();
    answer(false);
    await Promise.all([first, second]);
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // A card dragged to Done by hand before any pull request was opened. Nothing says the work landed,
  // so the folder is not the sweep's to throw away.
  it('keeps the worktree of a card in Done with no pull request', async () => {
    const { entry, projectPath } = flight(null);
    writeBoard(projectPath, moveCardById(boardWithCard(null), CARD, 5) ?? boardWithCard(null));
    const { ports: made, log } = ports(entry);
    await sweepWith(made).run();
    expect(log.removed).toEqual([]);
  });

  // git refuses a worktree with anything uncommitted in it. The card says so once, and the sweep does
  // not ask git again every five seconds for an answer that will not change by itself.
  it('says once on the card why a finished worktree was kept', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    const { ports: made, log } = ports(entry, {
      removeWorktree: async (worktreePath) => {
        log.removed.push(worktreePath);
        return { ok: false, message: '', dirty: ['draft.md'] };
      },
    });
    const sweep = sweepWith(made);
    await sweep.run();
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
    const card = readBoard(projectPath).board.columns[5].cards[0];
    expect(card.comments?.map((comment) => comment.body)).toEqual([
      'Worktree kept: uncommitted changes in ship-it (draft.md), remove it from the worktree list',
    ]);
  });

  it('names the worktree list as the way out of a kept finished worktree with no work change', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    const { ports: made } = ports(entry, {
      removeWorktree: async () => ({ ok: false, message: 'its board edits of a.json never reached origin/main', dirty: [] }),
    });
    await sweepWith(made).run();
    const card = readBoard(projectPath).board.columns[5].cards[0];
    expect(card.comments?.map((comment) => comment.body)).toEqual([
      'Worktree kept: its board edits of a.json never reached origin/main; remove it from the worktree list once that is dealt with',
    ]);
  });
});
