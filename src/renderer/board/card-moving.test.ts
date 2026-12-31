import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CardMoveAnswer } from '../../shared/app/bridge';
import { columnNamed, moveCardToColumn, newColumn, selectionOf } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import { initialBoardState, type BoardState } from './board-state';
import { createCardMoving } from './card-moving';

// It builds its elements as it loads.
vi.mock('../app/overlay', () => ({ searchOverlay: vi.fn() }));

beforeEach(() => { vi.stubGlobal('window', new EventTarget()); });
afterEach(() => { vi.unstubAllGlobals(); });

// Card a moved from Todo to Ship, main answering `answer`.
async function movedToShip(settings: object, answer: CardMoveAnswer) {
  const { columns } = boardWith('Todo', 'a');
  const board = { columns: columns.map((column) => (column.name === 'Ship' ? newColumn('Ship', [], { type: 'in progress', ...settings }) : column)) };
  const from = selectionOf(board, 'a')!;
  let state: BoardState = { ...initialBoardState(), board, selection: from };
  const said: string[] = [];
  const asked: unknown[] = [];
  createCardMoving({
    projectPath: '/work/api',
    bridge: {
      moveCard: (input) => { asked.push(input); return Promise.resolve(answer); },
      stopRun: () => Promise.reject(new Error('no run is on')),
    },
    view: {} as HTMLElement,
    state: () => state,
    apply: (next) => { state = next; return Promise.resolve(true); },
    redrawWindow: () => undefined,
    underWay: () => ({}),
    say: (message) => { said.push(message); },
    onError: () => undefined,
    runAsked: () => Promise.resolve(),
  }).move(from, moveCardToColumn(board, from, columnNamed(board, 'Ship')));
  await new Promise((resolve) => setImmediate(resolve));
  const holding = state.board.columns.filter(({ cards }) => cards.length > 0).map(({ name }) => name);
  return { said, asked, holding };
}

it('moves a card into a Ship column with no instruction and asks for nothing', async () => {
  await expect(movedToShip({}, { output: '', ran: 'nothing', started: '' })).resolves.toEqual({ said: [], asked: [], holding: ['Ship'] });
});

it('asks for the run of a column with an instruction, and leaves the card there when it is refused', async () => {
  const { said, asked, holding } = await movedToShip({ instruction: '/build' }, { refused: 'uncommitted changes' });
  expect(asked).toEqual([{ projectPath: '/work/api', id: 'a', column: 'Ship', from: 'Todo' }]);
  expect(said).toEqual(['uncommitted changes']);
  expect(holding).toEqual(['Ship']);
});
