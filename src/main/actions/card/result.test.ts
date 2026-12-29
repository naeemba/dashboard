import { describe, expect, it } from 'vitest';
import { cardById, columnNamed, moveCardById, newColumn, type Board, type Card } from '../../../shared/board/board';
import type { ColumnRun } from '../../columns/column-runs';
import { needless } from '../action';
import type { CardMoveInput } from './move';
import { cardResult, type CardResultPorts } from './result';

const PROJECT = '/work/api';
const card: Card = { id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null };
const run: ColumnRun = { projectPath: PROJECT, cardId: 'card', title: 'Fix login', column: 'QA', startedAt: 1 };

const boardInQa = (goes: { pass?: string; fail?: string }): Board => ({ columns: [
  newColumn('Doing', []), newColumn('QA', [card], { type: 'in progress', instruction: '/qa', ...goes }), newColumn('Review', []),
] });

function reporting(over: Partial<CardResultPorts> = {}, start = boardInQa({ pass: 'Review', fail: 'Doing' })) {
  let board = start;
  const seen = { moves: [] as CardMoveInput[], marks: [] as string[], reported: [] as string[], told: [] as string[] };
  const ports: CardResultPorts = {
    read: () => ({ board, brokenFiles: [] }),
    board: () => board,
    write: (_projectPath, next) => { board = next; },
    move: async (input) => { seen.moves.push(input); return { output: '', ran: 'nothing', started: '' }; },
    reporting: () => run,
    reported: (_run, result) => { seen.reported.push(result); },
    mark: (_run, ended, reason) => { seen.marks.push(`${ended}: ${reason}`); },
    tellMain: (_projectPath, text) => { seen.told.push(text); },
    ...over,
  };
  return {
    seen,
    comments: () => cardById(board, 'card')?.comments?.map((comment) => comment.body) ?? [],
    report(result: string, reason = 'the button is dead') {
      const input = cardResult.input({ projectPath: '/work/api.worktrees/fix-login', id: 'card', result, reason });
      if ('refused' in input) throw new Error(input.refused);
      return cardResult.run(ports, input);
    },
  };
}

describe('card.result', () => {
  it.each([['pass', 'passed', 'Review'], ['fail', 'failed', 'Doing']])('puts the reason of a %s on the card and moves it to the column named for it', async (result, said, column) => {
    const { report, seen, comments } = reporting();
    await expect(report(result)).resolves.toMatchObject({ output: expect.stringContaining(`The card goes to ${column}`) });
    expect(comments()).toEqual([`QA ${said}: the button is dead`]);
    expect(seen).toMatchObject({ reported: [result], marks: [], moves: [{ projectPath: PROJECT, id: 'card', column, source: 'automatic' }] });
  });

  it('leaves the card with a mark when no column, or its own, is named for the result', async () => {
    for (const goes of [{}, { fail: 'qa' }]) {
      const { report, seen, comments } = reporting({}, boardInQa(goes));
      await expect(report('fail')).resolves.toMatchObject({ output: expect.stringContaining('The card stays in QA') });
      expect(seen).toMatchObject({ moves: [], marks: ['failed: the button is dead'] });
      expect(comments()).toHaveLength(1);
    }
  });

  it('leaves a card where the person moved it meanwhile, with the reason on it', async () => {
    const board = boardInQa({ pass: 'Review', fail: 'Doing' });
    const { report, seen, comments } = reporting({}, moveCardById(board, 'card', columnNamed(board, 'Doing'))!);
    await expect(report('pass')).resolves.toHaveProperty('output');
    expect(seen).toMatchObject({ moves: [], marks: [] });
    expect(comments()).toHaveLength(1);
  });

  it('tells main what the next column refused, and nothing of a start no longer needed', async () => {
    const refused = reporting({ move: async () => ({ refused: 'no pane is free' }) });
    await expect(refused.report('pass')).resolves.toHaveProperty('output');
    expect(refused.seen.told).toEqual(['"Fix login" passed QA: no pane is free']);
    const unneeded = reporting({ move: async () => needless('already queued') });
    await unneeded.report('pass');
    expect(unneeded.seen.told).toEqual([]);
  });

  it('writes nothing without a run on the card, or on a board that does not parse', async () => {
    const board = boardInQa({});
    for (const over of [
      { reporting: () => ({ refused: 'no run is on card card' }) },
      { read: () => ({ board, brokenFiles: ['/work/api/.dashboard/board/cards/x.json'] }) },
    ]) {
      const { report, seen, comments } = reporting(over, board);
      await expect(report('pass')).resolves.toHaveProperty('refused');
      expect(seen).toEqual({ moves: [], marks: [], reported: [], told: [] });
      expect(comments()).toEqual([]);
    }
  });

  it('takes only pass or fail, with a reason', () => {
    const input = (result: string, reason: string) => cardResult.input({ projectPath: PROJECT, id: 'card', result, reason });
    expect(input('question', 'which one?')).toEqual({ refused: 'a result is pass or fail' });
    expect(input('pass', '')).toHaveProperty('refused');
    expect(input('pass', ' ')).toHaveProperty('refused');
  });
});
