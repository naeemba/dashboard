import { expect, it } from 'vitest';
import { addCard, emptyBoard, type Board } from '../../../shared/board/board';
import { bind } from '../action';
import { cardComment } from './comment';

const ID = 'c1f2aaaa-0000-4000-8000-000000000000';

function doing(brokenFiles: string[] = []) {
  const { board } = addCard(emptyBoard(), { column: 1, card: 0 }, ID, 'Fix it');
  const written: [string, Board][] = [];
  const comment = bind(cardComment, { board: () => board, read: () => ({ board, brokenFiles }), write: (projectPath, next) => { written.push([projectPath, next]); } });
  return { comment, written };
}

it('writes a worker\'s comment on its card, by the start of its id', async () => {
  const { comment, written } = doing();
  expect(await comment.call({ projectPath: '/work/api', id: 'c1f2', text: 'Found it' })).toHaveProperty('output');
  expect(written).toHaveLength(1);
  expect(written[0][0]).toBe('/work/api');
  expect(JSON.stringify(written[0][1])).toContain('"body":"Found it"');
});

it('writes nothing with nothing to say, on no such card, or beside a file that does not read', async () => {
  const { comment, written } = doing();
  for (const [id, text] of [[ID, ' '], ['ffff', 'Found it']]) expect(await comment.call({ projectPath: '/work/api', id, text })).toHaveProperty('refused');
  const broken = doing(['x.md']);
  expect(await broken.comment.call({ projectPath: '/work/api', id: ID, text: 'Found it' })).toHaveProperty('refused');
  expect([...written, ...broken.written]).toEqual([]);
});
