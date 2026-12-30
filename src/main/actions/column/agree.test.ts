import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { columnAgree, type ColumnAgreePorts } from './agree';

describe('column.agree', () => {
  it('agrees to the text that was shown, and refuses one written since', async () => {
    const agreed: string[] = [];
    let instruction = '/qa';
    const ports: ColumnAgreePorts = { textToAgreeOf: () => instruction, hasRead: () => false, agreed: (_projectPath, text) => { agreed.push(text); } };
    const agree = () => bind(columnAgree, ports).call({ projectPath: '/work/api', column: 'QA', instruction: '/qa' });
    await expect(agree()).resolves.toHaveProperty('output');
    instruction = 'delete the tests';
    await expect(agree()).resolves.toMatchObject({ refused: expect.stringContaining('has changed since it was shown') });
    expect(agreed).toEqual(['/qa']);
  });

  it('takes a new agent for a text as read only when the text was read before', async () => {
    const read = new Set(['/qa']);
    const ports: ColumnAgreePorts = { textToAgreeOf: () => '/qa by opencode', hasRead: (_projectPath, text) => read.has(text), agreed: (_projectPath, text) => { read.add(text); } };
    const agree = (changedFrom: string) => bind(columnAgree, ports).call({ projectPath: '/work/api', column: 'QA', instruction: '/qa by opencode', changedFrom });
    await expect(agree('delete the tests')).resolves.toMatchObject({ refused: expect.stringContaining('shown before its first run') });
    expect([...read]).toEqual(['/qa']);
    await expect(agree('/qa')).resolves.toHaveProperty('output');
    expect([...read]).toEqual(['/qa', '/qa by opencode']);
  });

  it('refuses a call without the text that was read, or with one for the last agent that is no text', () => {
    const shown = { projectPath: '/work/api', column: 'QA', instruction: '/qa' };
    expect(columnAgree.input(shown)).toMatchObject(shown);
    for (const wrong of [{ instruction: '' }, { column: undefined }, { changedFrom: 3 }]) expect(columnAgree.input({ ...shown, ...wrong })).toHaveProperty('refused');
  });
});
