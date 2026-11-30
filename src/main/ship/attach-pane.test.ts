import { describe, expect, it } from 'vitest';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { terminalId } from '../../shared/panes/terminals';
import { paneAttacher, type AttachPanePorts } from './attach-pane';

const ENTRY: WorktreeEntry = {
  cardId: 'card', title: 'the card', projectPath: '/code/api', branch: 'the-card', worktreePath: '/code/api.worktrees/the-card',
  pane: null, startedAt: '2026-11-29T00:00:00.000Z', reviewing: false,
};

function attach(over: Partial<AttachPanePorts> = {}) {
  const dispatched: Record<string, unknown>[] = [];
  const given: number[] = [];
  const attachPane = paneAttacher({
    openProject: (slot) => (slot === 0 ? { path: '/code/api' } : undefined),
    freePane: () => 3,
    givePane: (entry, index) => { given.push(index); return { ...entry, pane: index }; },
    dispatch: { call: (raw) => { dispatched.push(raw); return Promise.resolve({ output: 'started' }); } },
    ...over,
  });
  return { attachPane, dispatched, given };
}

describe('attachPane', () => {
  it('starts the agent in a free pane of the open project and answers the entry with it', async () => {
    const { attachPane, dispatched } = attach();
    expect(await attachPane(ENTRY, 0, 'work it')).toEqual({ ok: true, entry: { ...ENTRY, pane: 3 }, pane: '0:3' });
    expect(dispatched).toEqual([expect.objectContaining({ id: terminalId(0, 3), projectPath: '/code/api', directory: ENTRY.worktreePath, prompt: 'work it', dispatcherPath: '/code/api' })]);
  });

  it('refuses a project closed mid-ship, starting nothing', async () => {
    const { attachPane, dispatched, given } = attach();
    expect(await attachPane(ENTRY, 1, 'work it')).toEqual({ ok: false, message: 'api was closed mid-ship — the worktree is made, ship it again for a pane' });
    expect(dispatched).toEqual([]);
    expect(given).toEqual([]);
  });

  it('answers a refused dispatch as not ok, with its reason', async () => {
    const { attachPane } = attach({ dispatch: { call: () => Promise.resolve({ refused: 'pane 3 is busy' }) } });
    expect(await attachPane(ENTRY, 0, 'work it')).toEqual({ ok: false, message: 'pane 3 is busy' });
  });
});
