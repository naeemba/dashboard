import { describe, expect, it } from 'vitest';
import { addCard, columnNamed, moveCardById, newColumn, type Board } from '../../../shared/board/board';
import { formerBoard } from '../../../shared/board/test-board';
import type { Refused } from '../../../shared/app/bridge';
import type { MoveSource } from '../../../shared/board/column-entry';
import { channels } from '../../app/channels';
import { readBoard, writeBoard } from '../../board/board-store';
import { git, useGitTestEnvironment } from '../../board/create-task-git-fixture';
import { seenInstructions } from '../../columns/seen-instructions';
import { keptInMemory } from '../../testing/kept-state';
import { temporaryFolder } from '../../testing/temporary-folder';
import { bind, needless } from '../action';
import { noticeText } from '../../messages/notice';
import type { QueueEntry } from '../../workers/pane-pool';
import { cardActions, type CardActionsMain } from './card-actions';
import { cardMove, type CardMovePorts } from './move';

const PROJECT = '/work/api';

function boardWithCard(): Board {
  return addCard(formerBoard(), { column: 1, card: 0 }, 'card', 'Fix login').board;
}

type Seen = { writes: { board: Board; source: MoveSource }[]; ran: string[] };

function fakePorts(over: Partial<CardMovePorts> = {}, start = boardWithCard()): { ports: CardMovePorts; seen: Seen } {
  const seen: Seen = { writes: [], ran: [] };
  let board = start;
  return {
    seen,
    ports: {
      read: () => ({ board, brokenFiles: [] }),
      board: () => board,
      write: (_projectPath, next, source) => { board = next; seen.writes.push({ board: next, source }); },
      published: async () => { seen.ran.push('published'); },
      projectBoard: () => true,
      autoLoop: () => true,
      person: async () => 'Benyamin',
      ship: async () => { seen.ran.push('ship'); return { output: 'shipped on fix-login' }; },
      review: async () => { seen.ran.push('review'); return { output: 'review started' }; },
      run: async () => { seen.ran.push('run'); return { output: 'QA runs' }; },
      holdsFromCommand: () => null,
      asking: new Set(),
      ...over,
    },
  };
}

function columnOf(board: Board): string | undefined {
  return board.columns.find((column) => column.cards.some((card) => card.id === 'card'))?.name;
}

async function move(ports: CardMovePorts, column: string, source: MoveSource = 'command', from?: string) {
  const input = cardMove.input({ projectPath: PROJECT, id: 'card', column, source, from });
  if ('refused' in input) throw new Error(input.refused);
  return cardMove.run(ports, input);
}

describe('card.move', () => {
  // So that withdrawing the start from the pane pool's queue can put the card back.
  it('hands the ship and the review the move that started them', async () => {
    const asked: unknown[] = [];
    const { ports } = fakePorts({
      ship: async (input) => { asked.push(input.returnTo); return { output: '' }; },
      review: async (input) => { asked.push(input.returnTo); return { output: '' }; },
    });
    await move(ports, 'Ship');
    await move(ports, 'Review');
    // The screen has saved its own move before it asks: the card is already there, and only the
    // column the screen names says where it came from.
    await move(ports, 'Review', 'user');
    await move(ports, 'Review', 'user', 'Doing');
    await move(ports, 'Review', 'user', 'Review');
    // An unlisted column its last card has left.
    await move(ports, 'Review', 'user', 'Old');
    expect(asked).toEqual([{ from: 'Todo', into: 'Ship' }, { from: 'Ship', into: 'Review' }, null, { from: 'Doing', into: 'Review' }, null, { from: 'Old', into: 'Review' }]);
  });

  it('refuses a command\'s move while the card\'s run is on, and makes the person\'s and the app\'s own', async () => {
    const { ports, seen } = fakePorts({ holdsFromCommand: () => 'the run of QA is not over' });
    await expect(move(ports, 'Doing', 'command')).resolves.toEqual({ refused: 'the run of QA is not over' });
    expect(seen.writes).toEqual([]);
    for (const source of ['user', 'automatic'] as const) await expect(move(ports, 'Todo', source)).resolves.toHaveProperty('output');
  });

  it('refuses a from that is not a column name', () => {
    expect(cardMove.input({ projectPath: PROJECT, id: 'card', column: 'Ship', source: 'user', from: 3 })).toEqual({ refused: 'a move\'s from must be a column name' });
  });

  it('writes the move, then ships a card entering Ship', async () => {
    const { ports, seen } = fakePorts();
    await expect(move(ports, 'Ship')).resolves.toEqual({ output: 'Fix login  →  Ship\nshipped on fix-login', ran: 'ship', started: 'shipped on fix-login' });
    expect(seen.writes.map(({ board, source }) => [columnOf(board), source])).toEqual([['Ship', 'command']]);
    expect(seen.ran).toEqual(['published', 'ship']);
  });

  it('starts the review loop for a card a person moves into Review', async () => {
    const { ports, seen } = fakePorts({ autoLoop: () => false });
    await expect(move(ports, 'review', 'command')).resolves.toMatchObject({ ran: 'review' });
    await expect(move(ports, 'Review', 'user')).resolves.toMatchObject({ ran: 'review' });
    expect(seen.ran).toEqual(['published', 'review', 'published', 'review']);
  });

  it('says to the review whose move started it', async () => {
    const asked: string[] = [];
    const { ports } = fakePorts({ review: async (input) => { asked.push(input.source); return { output: '' }; } });
    for (const source of ['command', 'user', 'automatic'] as const) await move(ports, 'Review', source);
    expect(asked).toEqual(['command', 'user', 'automatic']);
  });

  it('asks the review it starts about the whole id a short one named', async () => {
    const asked: string[] = [];
    const { ports } = fakePorts({ review: async (input) => { asked.push(input.id); return { output: '' }; } });
    await expect(bind(cardMove, ports).call({ projectPath: PROJECT, id: 'ca', column: 'Review', source: 'command' })).resolves.toMatchObject({ ran: 'review' });
    expect(asked).toEqual(['card']);
  });

  // Shift+Right twice quickly from Doing: the screen's save of Done lands before its ask about Review.
  it('never moves a card the screen asks about back from the column it has moved on to', async () => {
    const { ports, seen } = fakePorts();
    await move(ports, 'Done');
    await expect(move(ports, 'Review', 'user')).resolves.toEqual({ output: 'card card has moved on from Review', ran: 'nothing', started: '' });
    expect(seen.writes.map(({ board }) => columnOf(board))).toEqual(['Done']);
    expect(seen.ran).toEqual([]);
  });

  it('leaves a card the sweep moves into Review waiting when the loop is off', async () => {
    const { ports, seen } = fakePorts({ autoLoop: () => false });
    await expect(move(ports, 'Review', 'automatic')).resolves.toEqual({ output: 'Fix login  →  Review', ran: 'nothing', started: '' });
    expect(seen.ran).toEqual([]);
    expect(seen.writes.map(({ source }) => source)).toEqual(['automatic']);
  });

  it('starts nothing on a board that is not a project\'s own', async () => {
    const { ports, seen } = fakePorts({ projectBoard: () => false });
    await expect(move(ports, 'Ship')).resolves.toMatchObject({ ran: 'nothing' });
    expect(seen.ran).toEqual([]);
  });

  it('starts nothing in a column whose settings have a mistake, keeping the move and saying where the mistake is', async () => {
    const start = boardWithCard();
    const wrong = { columns: start.columns.map((column) => (column.name === 'Ship' ? newColumn('Ship', [], { type: 'shipping' }) : column)) };
    const { ports, seen } = fakePorts({}, wrong);
    await expect(move(ports, 'Ship')).resolves.toEqual({ refused: expect.stringMatching(/^Fix login {2}→ {2}Ship; nothing started: .*columns\.Ship\.type/) });
    expect(seen.writes.map(({ board }) => columnOf(board))).toEqual(['Ship']);
    expect(seen.ran).toEqual([]);
  });

  it('starts a run for a card entering a column with an instruction, whoever moved it, and in place of a ship', async () => {
    const start = boardWithCard();
    const board = { columns: start.columns.map((column) => (column.name === 'Ship' ? newColumn('Ship', [], { type: 'in progress', instruction: '/build' }) : column)) };
    // The screen has saved its own move before it asks.
    const moved = moveCardById(board, 'card', columnNamed(board, 'Ship'))!;
    for (const source of ['command', 'user', 'automatic'] as const) {
      const asked: unknown[] = [];
      const { ports, seen } = fakePorts({ run: async (input) => { asked.push(input); return { output: 'Ship runs' }; } }, source === 'user' ? moved : board);
      await expect(move(ports, 'ship', source, 'Todo')).resolves.toMatchObject({ ran: 'run', started: 'Ship runs' });
      expect(asked).toEqual([{ projectPath: PROJECT, id: 'card', column: 'Ship', returnTo: { from: 'Todo', into: 'Ship' }, askedFrom: null, source }]);
      expect(seen.ran).toEqual(['published']);
      // Only a card that came from another column has entered it.
      await expect(move(ports, 'Ship', source)).resolves.toMatchObject({ ran: 'nothing' });
      expect(asked).toHaveLength(1);
    }
  });

  it('writes nothing for a card already there and still runs the entry', async () => {
    const { ports, seen } = fakePorts();
    await move(ports, 'Ship');
    await expect(move(ports, 'Ship', 'user')).resolves.toEqual({ output: 'Fix login is already in Ship\nshipped on fix-login', ran: 'ship', started: 'shipped on fix-login' });
    expect(seen.writes).toHaveLength(1);
    expect(seen.ran).toEqual(['published', 'ship', 'published', 'ship']);
  });

  it('keeps the move and answers the refusal when the ship is refused', async () => {
    const { ports, seen } = fakePorts({ ship: async () => ({ refused: '"Fix login" is already shipped on fix-login' }) });
    await expect(move(ports, 'Ship')).resolves.toEqual({ refused: 'Fix login  →  Ship; "Fix login" is already shipped on fix-login' });
    expect(columnOf(seen.writes[0].board)).toBe('Ship');
  });

  it('refuses another person\'s unfinished card before the move is written, and ships a finished one', async () => {
    const theirs = (column: string) => {
      const board = formerBoard();
      board.columns[columnNamed(board, column)].cards.push({ id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, assignee: 'naeemba', agent: 'terminal 3' });
      return board;
    };
    const refused = { refused: '"Fix login" is worked by naeemba on terminal 3: ask them, or clear its assignee (a on the board, `board set card --assignee ""`) and ship it again' };
    const doing = fakePorts({}, theirs('Doing'));
    await expect(move(doing.ports, 'Ship')).resolves.toEqual(refused);
    expect(doing.seen.writes).toEqual([]);
    expect(doing.seen.ran).toEqual([]);
    // The screen saved its own move to Ship before it asked: that move is undone.
    const dragged = fakePorts({}, theirs('Ship'));
    await expect(move(dragged.ports, 'Ship', 'user', 'Doing')).resolves.toEqual(refused);
    expect(dragged.seen.writes.map(({ board }) => columnOf(board))).toEqual(['Doing']);
    const lastOfOld = fakePorts({}, theirs('Ship'));
    await expect(move(lastOfOld.ports, 'Ship', 'user', 'Old')).resolves.toEqual(refused);
    expect(lastOfOld.seen.writes.map(({ board }) => board.columns.at(-1))).toMatchObject([{ name: 'Old', unlisted: true, cards: [{ id: 'card' }] }]);
    // A reopened card: its name only says who did it.
    const done = fakePorts({}, theirs('Done'));
    await expect(move(done.ports, 'Ship')).resolves.toMatchObject({ ran: 'ship' });
    const doneDragged = fakePorts({}, theirs('Ship'));
    await expect(move(doneDragged.ports, 'Ship', 'user', 'Done')).resolves.toMatchObject({ ran: 'ship' });
    // Reopened into Todo first, it is open work again under that name (board-decision-12).
    const reopened = fakePorts({}, theirs('Done'));
    await move(reopened.ports, 'Todo');
    await expect(move(reopened.ports, 'Ship')).resolves.toEqual(refused);
  });

  it('refuses an unknown card, an unknown column and a board that does not parse, writing nothing', async () => {
    const { ports, seen } = fakePorts();
    await expect(move(ports, 'Nowhere')).resolves.toMatchObject({ refused: expect.stringContaining('Nowhere') });
    const unknown = cardMove.input({ projectPath: PROJECT, id: 'gone', column: 'Done', source: 'user' });
    if ('refused' in unknown) throw new Error(unknown.refused);
    await expect(cardMove.run(ports, unknown)).resolves.toEqual({ refused: 'no card with id gone' });
    const broken = fakePorts({ read: () => ({ board: boardWithCard(), brokenFiles: ['/work/api/.dashboard/board/cards/x.json'] }) });
    await expect(move(broken.ports, 'Done')).resolves.toMatchObject({ refused: expect.stringContaining('x.json') });
    expect([...seen.writes, ...broken.seen.writes]).toEqual([]);
  });

  it('checks its input once, at the edge', () => {
    expect(cardMove.input({ projectPath: PROJECT, id: 'card', source: 'user' })).toEqual({ refused: 'move needs a card id and a column' });
    expect(cardMove.input({ projectPath: PROJECT, id: '', column: 'Done', source: 'user' })).toEqual({ refused: 'no card id was given' });
    expect(cardMove.input({ projectPath: PROJECT, id: 'card', column: 'Done', source: 'robot' })).toEqual({ refused: 'a move needs a source' });
  });
});

// What the watcher then finds in the files is a move made outside the app, unless the app logged it.
describe('card.move as card-actions.ts writes it', () => {
  useGitTestEnvironment();

  it('logs the undo of a refused drag to Ship as the app\'s own, and leaves the command\'s move to the watcher', async () => {
    const projectPath = temporaryFolder('dashboard-card-move-');
    git(projectPath, 'init', '--quiet');
    git(projectPath, 'config', 'user.name', 'Benyamin');
    const board = formerBoard();
    board.columns[columnNamed(board, 'Ship')].cards.push({ id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, assignee: 'naeemba' });
    writeBoard(projectPath, board);
    const logged: (string | undefined)[] = [];
    const { actions } = cardActions({
      table: channels(), columns: { kept: keptInMemory(), keptSeen: keptInMemory(), keptCounts: keptInMemory(), keptMoves: keptInMemory() }, worktrees: () => [], autoLoop: () => false, boardSync: { sync: async () => undefined },
      boardLog: { wrote: (_projectPath: string, next: Board, write: () => void) => { write(); logged.push(columnOf(next)); } },
    } as unknown as CardActionsMain);
    const { call } = actions.find((each) => each.name === 'card.move')!;
    await expect(call({ projectPath, id: 'card', column: 'Ship', from: 'Todo', source: 'user' })).resolves.toHaveProperty('refused');
    expect(logged).toEqual(['Todo']);
    await expect(call({ projectPath, id: 'card', column: 'Doing', source: 'command' })).resolves.toMatchObject({ ran: 'nothing' });
    expect(logged).toEqual(['Todo']);
  });

  // A project whose card enters QA, a column with an instruction.
  function qaProject(hasRead: boolean, over: Partial<CardActionsMain>) {
    const projectPath = temporaryFolder('dashboard-card-move-');
    git(projectPath, 'init', '--quiet');
    const board: Board = { columns: [newColumn('Doing', []), newColumn('QA', boardWithCard().columns[1].cards, { type: 'in progress', instruction: '/qa' }), newColumn('Check', [], { type: 'in progress', instruction: '/check' })] };
    writeBoard(projectPath, board);
    const keptSeen = keptInMemory();
    if (hasRead) seenInstructions(keptSeen).add(projectPath, '/qa');
    const table = channels();
    const { actions, runsShown, pool } = cardActions({
      table, columns: { kept: keptInMemory(), keptSeen, keptCounts: keptInMemory(), keptMoves: keptInMemory(), marked: () => undefined, workers: () => ({ pool: { drain: () => undefined, waiting: () => [] } }) }, worktrees: () => [], autoLoop: () => false,
      boardSync: { sync: async () => undefined }, tellMain: () => undefined, ...over,
    } as unknown as CardActionsMain);
    const { call } = actions.find((each) => each.name === 'card.move')!;
    const enter = (source: MoveSource = 'user') => call({ projectPath, id: 'card', column: 'QA', from: 'Doing', source });
    return { projectPath, marks: () => runsShown(projectPath, readBoard(projectPath, false).board).runs, enter, call, pool, runAgain: () => table.invoke('local', 'card:run', [{ projectPath, id: 'card' }]) };
  }

  it('marks a card whose run was refused, and takes the mark off when its run is asked for again', async () => {
    let answer: Refused = { refused: 'the pane command is off' };
    const { marks, enter } = qaProject(true, { startWork: async () => answer });
    await enter();
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'not started', reason: 'the pane command is off' } });
    answer = needless('card card is already queued as q1');
    await enter();
    expect(marks()).toEqual({});
  });

  it('marks a card whose instruction nobody has read as soon as it enters, its start only queued', async () => {
    const { marks, enter } = qaProject(false, { startWork: async () => ({ output: 'queued q1, 1st' }) });
    await enter();
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'instruction to read' } });
  });

  it('keeps the mark of a card moved from one unread column on to another, whose first start is dropped only then', async () => {
    const told: string[] = [];
    let waiting: QueueEntry | undefined;
    const made = qaProject(false, {
      tellMain: (_projectPath, text) => { told.push(noticeText(text)); },
      // The pool at its cap: it drops the start for the column the card left, and starts nothing.
      startWork: async (start) => {
        if (waiting !== undefined) made.pool.gone(waiting);
        waiting = { ...start, id: 'q1', queuedAt: '', dispatcherPath: start.projectPath } as QueueEntry;
        return { output: 'queued' };
      },
    });
    await made.enter();
    await made.call({ projectPath: made.projectPath, id: 'card', column: 'Check', source: 'command' });
    expect(made.marks()).toMatchObject({ card: { column: 'Check', ended: 'instruction to read' } });
    expect(told).toHaveLength(2);
    made.pool.gone(waiting!);
    expect(made.marks()).toEqual({});
  });

  it('runs the column again where the card stands, as the person, and once for a key held down', async () => {
    const asked: unknown[] = [];
    const { enter, marks, runAgain } = qaProject(true, {
      startWork: async (start) => {
        asked.push(start);
        return asked.length === 1 ? { refused: 'the pane command is off' } : { output: 'queued q2, 1st' };
      },
    });
    await enter();
    expect(marks()).toMatchObject({ card: { ended: 'not started' } });
    await expect(Promise.all([runAgain(), runAgain()])).resolves.toEqual([{ output: 'queued q2, 1st' }, { refused: 'the card\'s column is being started on it already' }]);
    expect(asked).toHaveLength(2);
    expect(asked[1]).toMatchObject({ cardId: 'card', returnTo: null, work: { kind: 'column', column: 'QA' } });
    expect(marks()).toEqual({});
  });

  it('refuses to run the column again while the move into it waits for its write to be on origin', async () => {
    const asked: unknown[] = [];
    const pushed = Promise.withResolvers<undefined>();
    const { enter, runAgain } = qaProject(true, {
      boardSync: { sync: () => pushed.promise },
      startWork: async (start) => { asked.push(start); return { output: 'queued q1, 1st' }; },
    } as Partial<CardActionsMain>);
    const entered = enter();
    await expect(runAgain()).resolves.toEqual({ refused: 'the card\'s column is being started on it already' });
    pushed.resolve(undefined);
    await expect(entered).resolves.toMatchObject({ ran: 'run' });
    expect(asked).toHaveLength(1);
    await expect(runAgain()).resolves.toEqual({ output: 'queued q1, 1st' });
  });

  it('refuses to run the column again until the last of two overlapping moves into it is finished', async () => {
    const pushes = [Promise.withResolvers<undefined>(), Promise.withResolvers<undefined>()];
    let synced = 0;
    const { enter, runAgain } = qaProject(true, {
      boardSync: { sync: () => pushes[synced++].promise },
      startWork: async () => ({ output: 'queued q1, 1st' }),
    } as Partial<CardActionsMain>);
    // Either may reach its push first: each asks git who the person is before it.
    const moves = [enter(), enter()];
    pushes[0].resolve(undefined);
    await Promise.race(moves);
    await expect(runAgain()).resolves.toEqual({ refused: 'the card\'s column is being started on it already' });
    pushes[1].resolve(undefined);
    await Promise.all(moves);
    await expect(runAgain()).resolves.toEqual({ output: 'queued q1, 1st' });
  });

  it('asks for a run on a sandboxed agent\'s branch as by hand for the person alone', async () => {
    const entry = { cardId: 'card', title: 'Fix login', projectPath: '', branch: 'fix-login', worktreePath: '/work/api.worktrees/fix-login', pane: null, startedAt: '', reviewing: false };
    const byHand = async (source: MoveSource, sandboxed?: true) => {
      const asked: unknown[] = [];
      const made = qaProject(true, {
        worktrees: () => [{ ...entry, projectPath: made.projectPath, sandboxed }],
        startWork: async ({ work }) => { asked.push('byHand' in work); return { output: '' }; },
      });
      await made.enter(source);
      return asked;
    };
    for (const source of ['user', 'command'] as const) await expect(byHand(source, true)).resolves.toEqual([true]);
    await expect(byHand('automatic', true)).resolves.toEqual([false]);
    await expect(byHand('user')).resolves.toEqual([false]);
  });
});
