import { expect, it } from 'vitest';
import { board } from '../../../shared/board/test-board';
import { bind } from '../action';
import { cardStop } from './stop';

it('ends the run of the column the person was asked about, and refuses a stop that names none', async () => {
  const stopped: string[] = [];
  const { call } = bind(cardStop, { board: () => board(['card']), stop: async (id, column) => { stopped.push(`${column} on ${id}`); return { output: 'stopped' }; } });
  await expect(call({ projectPath: '/work/api', id: 'ca', column: 'QA' })).resolves.toEqual({ output: 'stopped' });
  await expect(call({ projectPath: '/work/api', id: 'card' })).resolves.toHaveProperty('refused');
  await expect(call({ projectPath: '/work/api', column: 'QA' })).resolves.toHaveProperty('refused');
  expect(stopped).toEqual(['QA on card']);
});
