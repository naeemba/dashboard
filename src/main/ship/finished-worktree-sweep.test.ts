import { readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOARD_FOLDER_PATH, peekBoard, readBoard, writeBoard } from '../board/board-store';
import { allCards, CANCELLED_COLUMN, columnNamed, moveCardById, newColumn, reviewColumnIndex, REVIEW_COLUMN, type Card } from '../../shared/board/board';
import { COLUMN_SETTINGS_FILE } from '../../shared/board/column-type';
import { formerBoard } from '../../shared/board/test-board';
import { CARD, boardWithCard, columnOfCard, flight, inDone, ports } from './finished-worktree-fixture';
import { finishedWorktreeSweep } from './finished-worktree-sweep';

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

// A card past Review has its worktree removed, once nothing stands in it, and kept, with the card
// saying why, when git refuses.
describe('finishedWorktreeSweep', () => {
  // The pull request merged and the card in Done, still carrying its number, and the worktree carrying
  // the same one from a base card.follow's board commit came in with.
  it('removes the worktree of a card in Done, once', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    const { ports: made, log } = ports(entry);
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
    expect(columnOfCard(projectPath)).toBe('Done');
  });

  it('keeps the worktree of a card past Review while a run is on it, and removes it once the run is over', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let isOnRun = true;
    const { ports: made, log } = ports(entry, { runOn: () => isOnRun });
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    isOnRun = false;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  it('leaves a card in Review where it is, its worktree too', async () => {
    const { entry, projectPath } = flight(null);
    const board = boardWithCard(12);
    writeBoard(projectPath, moveCardById(board, CARD, reviewColumnIndex(board)) ?? board);
    const { ports: made, log } = ports(entry);
    await finishedWorktreeSweep(made).run();
    expect(log.removed).toEqual([]);
    expect(columnOfCard(projectPath)).toBe(REVIEW_COLUMN);
  });

  it('removes the worktree again once the card was worked on again', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    const { ports: made, log } = ports(entry);
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    sweep.forget(CARD);
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath, entry.worktreePath]);
  });

  it('waits for a closed project', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let slot = -1;
    const { ports: made, log } = ports(entry, { slotOf: () => slot });
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    slot = 0;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  it('leaves the worktree of a card deleted from the board alone', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, boardWithCard(null, 'another-card'));
    const { ports: made, log } = ports(entry);
    await finishedWorktreeSweep(made).run();
    expect(log.removed).toEqual([]);
  });

  it('removes the worktree of a card whose file was set aside on one tick and is back in Done on the next', async () => {
    const { entry, projectPath } = flight(12);
    const [first, ...rest] = inDone(12).columns;
    writeBoard(projectPath, { columns: [{ ...first, cards: allCards(boardWithCard(null, 'another-card')) }, ...rest] });
    const folder = join(projectPath, BOARD_FOLDER_PATH);
    const name = readdirSync(folder, { recursive: true, encoding: 'utf8' }).find((path) => path.includes(CARD.slice(0, 8))) ?? '';
    const file = join(folder, name);
    const { ports: made, log } = ports(entry);
    const sweep = finishedWorktreeSweep(made);
    renameSync(file, `${file}.broken`);
    await sweep.run();
    expect(log.removed).toEqual([]);
    renameSync(`${file}.broken`, file);
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  it('removes the worktree of a card in Done once a board that lost every card is back', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, formerBoard());
    const { ports: made, log } = ports(entry);
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    writeBoard(projectPath, inDone(12));
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // Such an agent writes its worktree's board, so the number there is only what it says.
  it('takes no pull request number from the worktree of an agent in the sandbox', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, moveCardById(boardWithCard(null), CARD, 5) ?? boardWithCard(null));
    const { ports: made, log } = ports({ ...entry, sandboxed: true });
    await finishedWorktreeSweep(made).run();
    expect(log.removed).toEqual([]);
  });

  it('reads no whole board on a tick with nothing changed', async () => {
    const { entry } = flight(null);
    letTheBoardSettle();
    const sweep = finishedWorktreeSweep(ports(entry).ports);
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
    const { ports: made, log } = ports(entry);
    await finishedWorktreeSweep(made).run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // Cancelled is past Review on a board as shipped, but a cancelled card may be taken back up: its
  // worktree waits for the worktree dialog (board-decision-4).
  it('keeps the worktree of a cancelled card', async () => {
    const { entry, projectPath } = flight(12);
    const board = boardWithCard(null);
    writeBoard(projectPath, moveCardById(board, CARD, columnNamed(board, CANCELLED_COLUMN)) ?? board);
    const { ports: made, log } = ports(entry);
    await finishedWorktreeSweep(made).run();
    expect(log.removed).toEqual([]);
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
    const sweep = finishedWorktreeSweep(made);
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
    await finishedWorktreeSweep(made).run();
    expect(columnOfCard(projectPath)).toBe('Dropped');
    expect(log.removed).toEqual([]);
  });

  it('leaves a finished card alone while Review\'s own settings hold a mistake', async () => {
    const { entry, projectPath } = flight(12);
    const board = inDone(12);
    writeBoard(projectPath, { columns: board.columns.with(reviewColumnIndex(board), newColumn(REVIEW_COLUMN, [], { type: 'in progres' })) });
    const { ports: made, log } = ports(entry);
    await finishedWorktreeSweep(made).run();
    expect(log.removed).toEqual([]);
  });

  // An agent still writing its summary when the card reaches Done: taking the folder then kills the
  // shell mid-sentence.
  it('waits for the agent to stop before removing a finished worktree', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let working = true;
    const { ports: made, log } = ports(entry, { agentWorksIn: () => working });
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    expect(log.removed).toEqual([]);
    working = false;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // The agent is done and quiet, but its pane is still open: you may be typing a follow-up into it, or
  // have an editor open in the folder. Removing the worktree would kill that shell, so it waits until
  // the last one is closed, and then goes.
  it('keeps a finished worktree while a shell still stands in it', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let open = true;
    const { ports: made, log } = ports(entry, { shellLivesIn: async () => open });
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    await sweep.run();
    expect(log.removed).toEqual([]);
    open = false;
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  it.each(['Doing', REVIEW_COLUMN, CANCELLED_COLUMN])('keeps the worktree of a card edited in place from Done to %s', async (column) => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    letTheBoardSettle();
    let open = true;
    const { ports: made, log } = ports(entry, { shellLivesIn: async () => open });
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    editColumnInPlace(projectPath, 'Done', column);
    open = false;
    await sweep.run();
    expect(log.removed).toEqual([]);
  });

  it('keeps a finished worktree while the board cannot be read, and removes it once it can', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    letTheBoardSettle();
    let open = true;
    const { ports: made, log } = ports(entry, { shellLivesIn: async () => open });
    const sweep = finishedWorktreeSweep(made);
    await sweep.run();
    open = false;
    vi.mocked(readBoard).mockImplementationOnce(() => { throw new Error('EACCES'); });
    await sweep.run();
    expect(log.removed).toEqual([]);
    await sweep.run();
    expect(log.removed).toEqual([entry.worktreePath]);
  });

  // `lsof` stuck longer than the five-second tick. The next run must not reach the same card and remove
  // the worktree a second time: git would refuse the second, and the card would say the worktree was
  // kept when it is already gone.
  it('removes a finished worktree once when a run starts before the last one has asked', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    let answer: (lives: boolean) => void = () => undefined;
    const asked = new Promise<boolean>((resolve) => { answer = resolve; });
    const { ports: made, log } = ports(entry, { shellLivesIn: () => asked });
    const sweep = finishedWorktreeSweep(made);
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
    await finishedWorktreeSweep(made).run();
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
    const sweep = finishedWorktreeSweep(made);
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
    await finishedWorktreeSweep(made).run();
    const card = readBoard(projectPath).board.columns[5].cards[0];
    expect(card.comments?.map((comment) => comment.body)).toEqual([
      'Worktree kept: its board edits of a.json never reached origin/main; remove it from the worktree list once that is dealt with',
    ]);
  });
});

// A board that goes by the names has its finished cards past Review and the others before it. Here QA stands
// past it, and Ready to release before it.
describe('finishedWorktreeSweep on a board with pull request settings', () => {
  async function removedFrom(column: string, state: 'opened' | 'merged'): Promise<number> {
    const { entry, projectPath } = flight(null);
    const card: Card = { id: CARD, title: 'Ship it', notes: '', priority: 'medium', parent: null, pullRequest: 12, comments: [{ body: `Pull request #12 ${state}: Ship it` }] };
    writeBoard(projectPath, { columns: [
      newColumn('Doing', []),
      newColumn('Ready to release', [], { type: 'in progress', pullRequestMerged: true }),
      newColumn('Review', [], { type: 'in progress', pullRequestOpened: true }),
      newColumn('QA', []),
    ].map((each) => (each.name === column ? { ...each, cards: [card] } : each)) });
    const { ports: made, log } = ports(entry);
    await finishedWorktreeSweep(made).run();
    return log.removed.length;
  }

  it('clears the worktree of a merged card, though its column is not finished', async () => {
    expect(await removedFrom('Ready to release', 'merged')).toBe(1);
  });

  it.each([['Doing', 'merged'], ['Doing', 'opened'], ['QA', 'opened']] as const)('keeps the worktree of a card in %s whose pull request is %s', async (column, state) => {
    expect(await removedFrom(column, state)).toBe(0);
  });
});
