import { describe, expect, it } from 'vitest';
import { cardById, columnNamed, newColumn, type Board, type Card } from '../../../shared/board/board';
import { withoutColumn } from '../../../shared/board/column-changes';
import { formerBoard, withPullRequests } from '../../../shared/board/test-board';
import { findCard } from '../../board/board-cli';
import type { PullRequest } from '../../board/pull-request-column';
import { cardFollow, type CardFollowPorts } from './follow';
import type { CardMoveInput } from './move';

function boardWith(column: string, fields: Partial<Card> = {}): Board {
  const board = formerBoard();
  board.columns[columnNamed(board, column)].cards.push({ id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, ...fields });
  return withPullRequests(board);
}

const OPEN: PullRequest = { number: 12, state: 'OPEN', title: 'Fix the login race', url: 'https://github.com/o/r/pull/12' };

function fakePorts(start: Board, over: Partial<CardFollowPorts> = {}) {
  const seen = { asked: [] as string[], moves: [] as CardMoveInput[], endedBefore: [] as number[] };
  let board = start;
  const ports: CardFollowPorts = {
    read: () => ({ board, brokenFiles: [] }),
    board: () => board,
    worktreeBranch: () => undefined,
    pullRequestOf: async (_projectPath, branch) => { seen.asked.push(branch); return OPEN; },
    runHold: () => 'none',
    answered: () => undefined,
    person: async () => undefined,
    leftFor: () => 0,
    taken: () => undefined,
    write: (_projectPath, next) => { board = next; },
    endAtMerge: async () => { seen.endedBefore.push(seen.moves.length); },
    move: async (input) => { seen.moves.push(input); return { output: `moved to ${input.column}`, ran: 'nothing', started: '' }; },
    now: () => Date.parse('2026-11-09T12:00:00Z'),
    ...over,
  };
  return { ports, seen, board: () => board };
}

const input = { projectPath: '/work/api', id: 'card' };

describe('card.follow', () => {
  it('records the pull request and moves the card through card.move as the app', async () => {
    const { ports, seen, board } = fakePorts(boardWith('Doing', { branch: 'fix-login' }));
    await expect(cardFollow.run(ports, input)).resolves.toEqual({ output: 'moved to Review' });
    expect(seen.moves).toEqual([{ projectPath: '/work/api', id: 'card', column: 'Review', source: 'automatic', askedFrom: null }]);
    expect(cardById(board(), 'card')?.pullRequest).toBe(12);
  });

  it('lands on the board as it is after gh answers, keeping a change made meanwhile', async () => {
    const fake = fakePorts(boardWith('Doing', { branch: 'fix-login' }), {
      pullRequestOf: async () => {
        fake.ports.write('/work/api', boardWith('Doing', { branch: 'fix-login', notes: 'edited during gh' }));
        return OPEN;
      },
    });
    await cardFollow.run(fake.ports, input);
    expect(cardById(fake.board(), 'card')).toMatchObject({ notes: 'edited during gh', pullRequest: 12 });
  });

  it('forgets that a run moved the card once its merge is in, when nothing is asked about it again', async () => {
    const forgotten: string[] = [];
    const answered = (id: string) => { forgotten.push(id); };
    const comments = [{ body: 'Pull request #12 merged: Fix the login race' }];
    await cardFollow.run(fakePorts(boardWith('Doing', { branch: 'fix-login', pullRequest: 12, comments }), { answered }).ports, input);
    await cardFollow.run(fakePorts(boardWith('Doing'), { answered }).ports, input);
    expect(forgotten).toEqual(['card']);
  });

  it('finds the branch on the worktree record for a card that has none', async () => {
    const { ports, seen } = fakePorts(boardWith('Doing'), { worktreeBranch: () => 'from-the-record' });
    await cardFollow.run(ports, input);
    expect(seen.asked).toEqual(['from-the-record']);
  });

  it('never asks gh about a card without a branch, and writes nothing when gh fails', async () => {
    const quiet = fakePorts(boardWith('Doing'));
    await expect(cardFollow.run(quiet.ports, input)).resolves.toEqual({ output: '"Fix login" is not followed' });
    expect(quiet.seen.asked).toEqual([]);
    const start = boardWith('Doing', { branch: 'fix-login' });
    const offline = fakePorts(start, { pullRequestOf: async () => { throw new Error('offline'); } });
    await expect(cardFollow.run(offline.ports, input)).rejects.toThrow('offline');
    expect(offline.board()).toBe(start);
    expect(offline.seen.moves).toEqual([]);
  });

  it('ends the card\'s run at the merge, before the move starts anything', async () => {
    const { ports, seen } = fakePorts(boardWith('Review', { branch: 'fix-login' }), { pullRequestOf: async () => ({ ...OPEN, state: 'MERGED' }) });
    await cardFollow.run(ports, input);
    expect(seen).toMatchObject({ endedBefore: [0], moves: [{ column: 'Done', from: 'Review' }] });
  });

  // Ending the run waits for its pane to close, and the merge's line says never to ask about the card again.
  it('has the merged card in its column before the run is ended, and leaves it where the person moves it meanwhile', async () => {
    const MERGED = async () => ({ ...OPEN, state: 'MERGED' as const });
    const start = boardWith('Review', { branch: 'fix-login' });
    const columnNow = (board: Board) => board.columns.find(({ cards }) => cards.length > 0)?.name;
    let during: string | undefined;
    const fake = fakePorts(start, { pullRequestOf: MERGED, endAtMerge: async () => {
      during = columnNow(fake.board());
      fake.ports.write('/work/api', boardWith('Backlog', { branch: 'fix-login' }));
    } });
    await cardFollow.run(fake.ports, input);
    expect(during).toBe('Done');
    expect(columnNow(fake.board())).toBe('Backlog');
    expect(fake.seen.moves).toEqual([]);
  });

  it('lets the wait for another app start over at each check that leaves it nothing', async () => {
    const taken: string[] = [];
    const over = { taken: (id: string) => { taken.push(id); } };
    const { columns } = withoutColumn(boardWith('Doing', { branch: 'fix-login' }), 'Review');
    const left = { columns: [...columns, newColumn('QA', [], { type: 'in progress', instruction: '/qa', pullRequestOpened: true })] };
    await cardFollow.run(fakePorts(left, over).ports, input);
    expect(taken).toEqual([]);
    const said = boardWith('Review', { branch: 'fix-login', pullRequest: 12, comments: [{ body: 'Pull request #12 opened: Fix the login race' }] });
    await cardFollow.run(fakePorts(said, over).ports, input);
    expect(taken).toEqual(['card']);
  });

  it('follows nothing while two columns have the same pull request setting', async () => {
    const { columns } = boardWith('Doing', { branch: 'fix-login' });
    const start = { columns: [...columns, newColumn('QA', [], { type: 'in progress', pullRequestOpened: true })] };
    const { ports, seen, board } = fakePorts(start);
    await expect(cardFollow.run(ports, input)).resolves.toEqual({ output: '"Fix login" is not followed' });
    expect(seen.moves).toEqual([]);
    expect(board()).toBe(start);
  });

  it('leaves a move that starts a run to the app with the card\'s worktree', async () => {
    const { columns } = withoutColumn(boardWith('Doing', { branch: 'fix-login' }), 'Review');
    const start = { columns: [...columns, newColumn('QA', [], { type: 'in progress', instruction: '/qa', pullRequestOpened: true })] };
    const without = fakePorts(start);
    const having = fakePorts(start, { worktreeBranch: () => 'fix-login' });
    await cardFollow.run(without.ports, input);
    await cardFollow.run(having.ports, input);
    expect(without.seen.moves).toEqual([]);
    expect(without.board()).toBe(start);
    expect(having.seen.moves).toMatchObject([{ column: 'QA' }]);
  });

  it('refuses an id no card has in findCard\'s words, as card.ship does', async () => {
    const { ports, board } = fakePorts(boardWith('Doing'));
    const { message } = findCard(board(), 'gone') as { message: string };
    await expect(cardFollow.run(ports, { ...input, id: 'gone' })).resolves.toEqual({ refused: message });
  });
});
