import { describe, expect, it } from 'vitest';
import type { Refused } from '../../../shared/app/bridge';
import { bind } from '../action';
import { paneContinue } from './continue';

const PICK = { agent: 'other', model: 'large' };

function wired(before: { projectPath: string; directory: string; from: string } | Refused) {
  const done: unknown[] = [];
  const goOn = bind(paneContinue, {
    openPanes: () => [0, 1, 3], goOnFrom: () => before, shell: (...words) => { done.push(['shell', ...words]); }, start: (...words) => { done.push(['start', ...words]); },
  });
  return { goOn, done };
}

describe('pane.continue', () => {
  it('opens a pane beside the chat, in its folder, on the agent picked', async () => {
    const { goOn, done } = wired({ projectPath: '/work/api', directory: '/work/api.worktrees/fix', from: 's1' });
    expect(await goOn.call({ id: '2:3', pick: PICK })).toEqual({ output: 'opened 2:2', pane: '2:2' });
    expect(done).toEqual([['shell', '2:2', '/work/api.worktrees/fix'], ['start', '2:2', '/work/api', '/work/api.worktrees/fix', undefined, { pick: PICK, from: 's1' }]]);
  });

  it('opens nothing when the chat cannot be gone on from, or nothing was picked', async () => {
    const { goOn, done } = wired({ refused: 'at work' });
    expect(await goOn.call({ id: '2:3', pick: PICK })).toEqual({ refused: 'at work' });
    expect(await goOn.call({ id: '2:3', pick: { agent: 'other' } })).toHaveProperty('refused');
    expect(await goOn.call({ id: 'three', pick: PICK })).toHaveProperty('refused');
    expect(done).toEqual([]);
  });
});
