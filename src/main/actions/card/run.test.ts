import { describe, expect, it } from 'vitest';
import { newColumn, type Board } from '../../../shared/board/board';
import { bind } from '../action';
import { cardRun, type CardRunPorts } from './run';

const card = { id: 'card', title: 'Fix login', notes: '', priority: 'medium' as const, parent: null };
const qa = (over = {}): Board => ({ columns: [newColumn('QA', [card], { type: 'in progress', instruction: '/qa', ...over })] });

function asked(board: Board, over: Partial<CardRunPorts> = {}) {
  const seen: unknown[] = [];
  const { call } = bind(cardRun, {
    board: () => board, read: () => ({ board, brokenFiles: [] }), projectBoard: () => true, asking: new Set<{ id: string }>(), underWay: () => null,
    personMoved: (id) => { seen.push(`counts of ${id}`); },
    run: async (input) => { seen.push(input); return { output: 'QA runs' }; },
    ...over,
  });
  return { seen, call: (id = 'card') => call({ projectPath: '/work/api', id }) };
}

describe('card.run', () => {
  it('runs the instruction of the column the card is in as the person, the counts of its runs started over first', async () => {
    const { seen, call } = asked(qa());
    await expect(call()).resolves.toEqual({ output: 'QA runs' });
    expect(seen).toEqual(['counts of card', { projectPath: '/work/api', id: 'card', column: 'QA', returnTo: null, askedFrom: null, source: 'user' }]);
  });

  it.each<[string, Board, Partial<CardRunPorts>, string]>([
    ['a run that is not over', qa(), { underWay: () => 'QA runs on this card already' }, 'runs on this card already'],
    ['a column with no instruction', qa({ instruction: undefined }), {}, 'QA has no instruction to run'],
    ['a column with a mistake', qa({ pass: 'Nowhere' }), {}, 'Nowhere'],
    ['a board that is no project\'s own', qa(), { projectBoard: () => false }, 'own board'],
    ['a card file that does not parse', qa(), { read: () => ({ board: qa(), brokenFiles: ['cards/card.json'] }) }, 'cards/card.json'],
  ])('refuses %s, and starts no count over', async (_what, board, over, why) => {
    const { seen, call } = asked(board, over);
    await expect(call()).resolves.toEqual({ refused: expect.stringContaining(why) });
    expect(seen).toEqual([]);
  });

  it('refuses a card the board does not have', async () => {
    await expect(asked(qa()).call('gone')).resolves.toEqual({ refused: 'card gone is not on the board' });
  });

  it('may be asked for again once the start before it failed', async () => {
    let runs = 0;
    const { call } = asked(qa(), { run: async () => { runs += 1; throw new Error('no git'); } });
    await expect(call()).rejects.toThrow('no git');
    await expect(call()).rejects.toThrow('no git');
    expect(runs).toBe(2);
  });
});
