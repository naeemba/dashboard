import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CardMoveAnswer } from '../../shared/app/bridge';
import { moveCardToColumn, selectionOf, SHIP_COLUMN } from '../../shared/board/board';
import { withColumnRenamed } from '../../shared/board/column-changes';
import { boardWith } from '../../shared/board/test-board';
import { shipsAway } from '../ship/ships-away';
import { initialBoardState, type BoardState } from './board-state';
import { createCardMoving } from './card-moving';

// It builds its elements as it loads.
vi.mock('../app/overlay', () => ({ searchOverlay: vi.fn() }));

beforeEach(() => { vi.stubGlobal('window', new EventTarget()); });
afterEach(() => { vi.unstubAllGlobals(); });

// Card a sent from Todo to Ship, main answering `answer`; the read a worked ship makes renames Todo to Next.
async function shipped(projectPath: string, answer: CardMoveAnswer) {
  const board = boardWith('Todo', 'a');
  const from = selectionOf(board, 'a')!;
  let state: BoardState = { ...initialBoardState(), board, selection: from };
  const said: string[] = [];
  const awayWhenAsked: number[] = [];
  createCardMoving({
    projectPath,
    bridge: {
      moveCard: () => {
        awayWhenAsked.push(shipsAway.away(projectPath).length);
        return Promise.resolve(answer);
      },
      stopRun: () => Promise.reject(new Error('no run is on')),
    },
    view: {} as HTMLElement,
    state: () => state,
    apply: (next) => { state = next; return Promise.resolve(true); },
    readAgain: () => {
      shipsAway.renamed(projectPath, [{ from: 'Todo', to: 'Next' }]);
      state = { ...state, board: withColumnRenamed(state.board, 'Todo', 'Next') };
      return Promise.resolve(true);
    },
    editingCardId: () => undefined,
    redrawWindow: () => undefined,
    underWay: () => ({}),
    say: (message) => { said.push(message); },
    onError: () => undefined,
    runAsked: () => Promise.resolve(),
  }).move(from, moveCardToColumn(board, from, board.columns.findIndex(({ name }) => name === SHIP_COLUMN)));
  await new Promise((resolve) => setImmediate(resolve));
  const holding = state.board.columns.filter(({ cards }) => cards.length > 0).map(({ name }) => name);
  return { said, awayWhenAsked, holding };
}

it('takes a refused ship off the list of those away, and leaves its card in Ship', async () => {
  const { said, awayWhenAsked, holding } = await shipped('/refused', { refused: 'uncommitted changes' });
  expect(awayWhenAsked).toEqual([1]);
  expect(said.at(-1)).toBe('uncommitted changes');
  expect(holding).toEqual([SHIP_COLUMN]);
  expect(shipsAway.away('/refused')).toEqual([]);
});

it('brings a worked ship home to a column whose rename its own read is the first to hear', async () => {
  const { holding } = await shipped('/worked', { output: '', ran: 'ship', started: 'shipped' });
  expect(holding).toEqual(['Next']);
  expect(shipsAway.away('/worked')).toEqual([]);
});
