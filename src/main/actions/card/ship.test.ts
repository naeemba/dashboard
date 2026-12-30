import { describe, expect, it } from 'vitest';
import { NO_CHOICE } from '../../../shared/workers/worker-choice';
import { addCard, type Board } from '../../../shared/board/board';
import { formerBoard } from '../../../shared/board/test-board';
import { channels } from '../../app/channels';
import { writeBoard } from '../../board/board-store';
import { keptInMemory } from '../../testing/kept-state';
import { temporaryFolder } from '../../testing/temporary-folder';
import { bind } from '../action';
import { cardActions, type CardActionsMain } from './card-actions';
import { cardShip, type CardShipPorts } from './ship';

function boardWithCard(): Board {
  const board = formerBoard();
  board.columns[0].cards.push({ id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null });
  return board;
}

function boardWithTwoCards(): Board {
  return addCard(boardWithCard(), { column: 0, card: 0 }, 'cart', 'Cart').board;
}

function ship(over: Partial<CardShipPorts> = {}) {
  const asked: unknown[] = [];
  const bound = bind(cardShip, {
    board: boardWithCard,
    person: async () => 'Benyamin',
    slotOf: () => 2,
    ship: async (input) => { asked.push(input); return { output: 'queued q1, 1st' }; },
    ...over,
  });
  return { call: bound.call, asked };
}

describe('card.ship', () => {
  it('hands the card to the pane pool with its title and its place in the queue', async () => {
    const { call, asked } = ship();
    await expect(call({ projectPath: '/work/api', id: 'card', first: true, after: 'other', source: 'command' })).resolves.toEqual({ output: 'queued q1, 1st' });
    expect(asked).toEqual([{ projectPath: '/work/api', id: 'card', first: true, after: 'other', returnTo: null, askedFrom: null, title: 'Fix login', choice: NO_CHOICE }]);
  });

  it('hands on the model, effort and mode its agent runs on, refusing an effort not in the set', async () => {
    const { call, asked } = ship();
    await call({ projectPath: '/work/api', id: 'card', model: 'opus', effort: 'max', mode: 'plan', source: 'command' });
    expect(asked[0]).toMatchObject({ choice: { model: 'opus', effort: 'max', mode: 'plan' } });
    await expect(call({ projectPath: '/work/api', id: 'card', effort: 'huge', source: 'command' }))
      .resolves.toEqual({ refused: 'huge is not an effort: one of low, medium, high, xhigh, max' });
  });

  it('refuses a card someone else is working until it is finished, and ships one of its own or nobody\'s', async () => {
    const worked = (assignee: string, column = 0) => () => {
      const board = formerBoard();
      board.columns[column].cards.push({ id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, assignee, agent: 'terminal 3' });
      return board;
    };
    await expect(ship({ board: worked('naeemba') }).call({ projectPath: '/work/api', id: 'card' }))
      .resolves.toEqual({ refused: '"Fix login" is worked by naeemba on terminal 3: ask them, or clear its assignee (a on the board, `board set card --assignee ""`) and ship it again' });
    await expect(ship({ board: worked('naeemba'), person: async () => undefined }).call({ projectPath: '/work/api', id: 'card' })).resolves.toHaveProperty('output');
    await expect(ship({ board: worked(' benyamin ') }).call({ projectPath: '/work/api', id: 'card' })).resolves.toHaveProperty('output');
    const done = formerBoard().columns.findIndex((column) => column.name === 'Done');
    await expect(ship({ board: worked('naeemba', done) }).call({ projectPath: '/work/api', id: 'card' })).resolves.toHaveProperty('output');
    // A move's ship is judged by the column the card left: a reopened card was in Done, a taken one in Doing.
    const inShip = formerBoard().columns.findIndex((column) => column.name === 'Ship');
    await expect(ship({ board: worked('naeemba', inShip) }).call({ projectPath: '/work/api', id: 'card', returnTo: { from: 'Done', into: 'Ship' } })).resolves.toHaveProperty('output');
    await expect(ship({ board: worked('naeemba', inShip) }).call({ projectPath: '/work/api', id: 'card', returnTo: { from: 'Doing', into: 'Ship' } })).resolves.toHaveProperty('refused');
  });

  it('takes a move\'s ship as last in line, holding for nobody', async () => {
    const { call, asked } = ship();
    await call({ projectPath: '/work/api', id: 'card', source: 'user' });
    expect(asked).toMatchObject([{ first: false, after: null }]);
  });

  // `board ship 314ecc8a --after 3a1ee233` was told there was no card to wait on.
  it('makes a short id whole against the project\'s board', async () => {
    const { call, asked } = ship();
    await call({ projectPath: '/work/api', id: 'ca', source: 'command' });
    expect(asked).toMatchObject([{ id: 'card' }]);
    await expect(ship({ board: boardWithTwoCards }).call({ projectPath: '/work/api', id: 'ca' })).resolves.toMatchObject({ refused: expect.stringContaining('more than one') });
  });

  // On 2.62 a brief naming Claude in Chrome sent two workers there; main hears so from the ship.
  it('warns main when the card names another browser', async () => {
    const chrome = () => { const board = boardWithCard(); board.columns[0].cards[0].notes = 'Search in Claude in Chrome'; return board; };
    await expect(ship({ board: chrome }).call({ projectPath: '/work/api', id: 'card' })).resolves.toMatchObject({ output: expect.stringContaining('names Claude in Chrome') });
    await expect(ship({ board: chrome, ship: async () => ({ refused: 'full' }) }).call({ projectPath: '/work/api', id: 'card' })).resolves.toEqual({ refused: 'full' });
  });

  it('refuses an unknown card, a closed project and flags it cannot read', async () => {
    await expect(ship().call({ projectPath: '/work/api', id: 'gone' })).resolves.toEqual({ refused: 'no card with id gone' });
    await expect(ship({ slotOf: () => -1 }).call({ projectPath: '/work/api', id: 'card' })).resolves.toMatchObject({ refused: expect.stringContaining('Fix login') });
    await expect(ship().call({ projectPath: '/work/api', id: 'card', after: '' })).resolves.toEqual({ refused: 'ship takes --first, and --after with a card id' });
    await expect(ship().call({ projectPath: '/work/api', id: 'card', first: 'yes' })).resolves.toEqual({ refused: 'ship takes --first, and --after with a card id' });
  });
});

// The doors card-actions.ts builds on the pane pool, and the start the pool calls back.
describe('the card actions on the pane pool', () => {
  function cards(slot = 2, over: Partial<CardActionsMain> = {}) {
    const started: Record<string, unknown>[] = [];
    const projectPath = temporaryFolder('dashboard-card-ship-');
    writeBoard(projectPath, boardWithCard());
    const built = cardActions({
      table: channels(), columns: { kept: keptInMemory(), keptSeen: keptInMemory(), keptCounts: keptInMemory(), keptMoves: keptInMemory() }, worktrees: () => [], slotOf: () => slot, log: () => undefined,
      startWork: async (raw: Record<string, unknown>) => { started.push(raw); return { output: 'queued q1, 1st' }; },
      reviewQueued: () => false, tellMain: () => undefined, agentWorksIn: () => false, ...over,
    } as unknown as CardActionsMain);
    const verb = (name: string) => built.actions.find((each) => each.name === name)!;
    return { built, verb, started, projectPath };
  }

  // The manager's `board ship <id> --project api` is told by the manager, from the folder it ran in.
  it('starts a ship and a review through pane.start, with the folder the command ran in', async () => {
    const { verb, started, projectPath } = cards();
    await verb('card.ship').call({ projectPath, id: 'card', source: 'command', askedFrom: '/home/u/.dashboard' });
    await verb('card.review').call({ projectPath, id: 'card', source: 'command' });
    expect(started).toEqual([
      { askedFrom: '/home/u/.dashboard', projectPath, cardId: 'card', after: null, first: false, returnTo: null, work: { kind: 'ship', title: 'Fix login', choice: NO_CHOICE } },
      { askedFrom: null, projectPath, cardId: 'card', after: null, first: false, returnTo: null, work: { kind: 'review', byHand: true } },
    ]);
  });

  // `board review 6ad9d4f4` was told the card had no worktree, the refusal for a card nobody shipped.
  it('starts a review asked with a short id for the whole card', async () => {
    const { verb, started, projectPath } = cards();
    await verb('card.review').call({ projectPath, id: 'ca', source: 'command' });
    expect(started).toMatchObject([{ cardId: 'card', work: { kind: 'review' } }]);
  });

  // The person's from the board or the command goes on, the app's own does not, and it says nothing of a
  // hold while the person's waits for a slot.
  it('queues a review of a sandboxed agent\'s branch for the person alone', async () => {
    const entry = { cardId: 'card', title: 'Fix login', projectPath: '/work/api', branch: 'fix-login', worktreePath: '/work/api.worktrees/fix-login', pane: null, startedAt: '', reviewing: false, sandboxed: true as const };
    let isQueued = false;
    const { verb, started, projectPath } = cards(2, { worktrees: () => [entry], reviewQueued: () => isQueued });
    const ask = (source?: string) => verb('card.review').call({ projectPath, id: 'card', source });
    await expect(ask('automatic')).resolves.toMatchObject({ refused: expect.stringContaining('it waits for the person') });
    await expect(ask()).resolves.toHaveProperty('refused');
    expect(started).toEqual([]);
    for (const source of ['command', 'user']) await expect(ask(source)).resolves.toHaveProperty('output');
    isQueued = true;
    await ask('automatic');
    expect(started.map(({ work }) => work)).toEqual([{ kind: 'review', byHand: true }, { kind: 'review', byHand: true }, { kind: 'review' }]);
  });

  // Lost here, the review the person asked for would be held as the app's own, however often they ask.
  it('begins a queued review as whoever asked for it', async () => {
    const entry = { cardId: 'card', title: 'Fix login', projectPath: '/work/api', branch: 'fix-login', worktreePath: '/work/api.worktrees/fix-login', pane: null, startedAt: '', reviewing: false, sandboxed: true as const };
    const queued = { id: 'q1', dispatcherPath: '/work/api', projectPath: '/work/api', cardId: 'card', after: null, queuedAt: '', returnTo: null, work: { kind: 'review' } as const };
    const { built } = cards(2, { worktrees: () => [entry], agentWorksIn: () => false, worktreeHeld: () => ({ holder: '2:4', refused: '2:4 is in it' }) });
    await expect(built.pool.beginCard(queued, { kind: 'review', byHand: true })).resolves.toEqual({ refused: '2:4 is in it' });
    await expect(built.pool.beginCard(queued, { kind: 'review' })).resolves.toMatchObject({ refused: expect.stringContaining('is held') });
  });

  it('refuses to begin a ship whose project closed while queued, and a review with no worktree', async () => {
    const ship = { kind: 'ship', title: 'Fix login', choice: NO_CHOICE } as const;
    const entry = { id: 'q1', dispatcherPath: '/work/api', projectPath: '/work/api', cardId: 'card', after: null, queuedAt: '', work: ship, returnTo: null };
    const { built } = cards(-1);
    await expect(built.pool.beginCard({ ...entry, cardId: null }, ship)).resolves.toEqual({ refused: 'no card was queued' });
    await expect(built.pool.beginCard(entry, ship)).resolves.toMatchObject({ refused: expect.stringContaining('Fix login') });
    await expect(built.pool.beginCard(entry, { kind: 'review' })).resolves.toEqual({ refused: 'card card has no worktree to review; ship it first' });
  });
});
