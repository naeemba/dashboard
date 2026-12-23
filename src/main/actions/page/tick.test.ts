import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { pageTick } from './tick';

function pages(files: Record<string, string>) {
  const written: Record<string, string> = {};
  const tick = bind(pageTick, { read: (file) => files[file] ?? null, write: (file, text) => { written[file] = text; return undefined; } });
  return { tick, written };
}

describe('page.tick', () => {
  it('rewrites the mark on that line of the file', async () => {
    const { tick, written } = pages({ 'plan.md': '# Plan\n\n- [ ] Land it\n' });
    await expect(tick.call({ file: 'plan.md', line: 2, drawn: '- [ ] Land it', checked: true })).resolves.toEqual({ output: 'ticked line 3 of plan.md' });
    expect(written['plan.md']).toBe('# Plan\n\n- [x] Land it\n');
  });

  it('refuses a path outside the folder, a gone file and a moved line, writing nothing', async () => {
    const { tick, written } = pages({ 'plan.md': '# Plan\n' });
    await expect(tick.call({ file: '../notes.md', line: 0, drawn: '# Plan', checked: true })).resolves.toHaveProperty('refused');
    await expect(tick.call({ file: 'gone.md', line: 0, drawn: '# Plan', checked: true })).resolves.toHaveProperty('refused');
    await expect(tick.call({ file: 'plan.md', line: 0, drawn: '# Plan', checked: true })).resolves.toHaveProperty('refused');
    expect(written).toEqual({});
  });

  it('answers the refusal of a write', async () => {
    const tick = bind(pageTick, { read: () => '- [ ] one', write: () => ({ refused: 'its folder is not there' }) });
    await expect(tick.call({ file: 'plan.md', line: 0, drawn: '- [ ] one', checked: true })).resolves.toEqual({ refused: 'its folder is not there' });
  });
});
