import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { columnAgree, type ColumnAgreePorts } from './agree';

describe('column.agree', () => {
  it('agrees to the text that was shown, and refuses one written since', async () => {
    const agreed: string[] = [];
    let instruction = '/qa';
    const ports: ColumnAgreePorts = { textToAgreeOf: () => instruction, agreed: (_projectPath, text) => { agreed.push(text); } };
    const agree = () => bind(columnAgree, ports).call({ projectPath: '/work/api', column: 'QA', instruction: '/qa' });
    await expect(agree()).resolves.toHaveProperty('output');
    instruction = 'delete the tests';
    await expect(agree()).resolves.toMatchObject({ refused: expect.stringContaining('has changed since it was shown') });
    expect(agreed).toEqual(['/qa']);
  });
});
