import { describe, expect, it } from 'vitest';
import { bind } from '../action';
import { NO_PROJECT_FOLDER } from '../../projects/page-folder';
import { paneOpen, type PaneOpenPorts } from './open';
import type { PaneDispatchInput } from './dispatch';

const API = { path: '/work/api', missing: false };

function opener(project: { path: string; missing: boolean } | undefined) {
  const shells: string[] = [];
  const dispatched: PaneDispatchInput[] = [];
  const ports: PaneOpenPorts = {
    project: () => project,
    openPanes: () => [0, 1, 3],
    agent: (id, projectPath, directory) => { shells.push(`agent ${id} ${projectPath} ${directory}`); },
    shell: (id, directory) => { shells.push(`${id} ${directory}`); },
    dispatch: async (input) => { dispatched.push(input); return { output: 'started' }; },
  };
  return { open: bind(paneOpen, ports), shells, dispatched };
}

describe('pane.open', () => {
  it('opens a plain shell in the project at the lowest free number', async () => {
    const { open, shells, dispatched } = opener(API);
    expect(await open.call({ slot: 2 })).toEqual({ output: 'opened 2:2', index: 2 });
    expect(shells).toEqual(['2:2 /work/api']);
    expect(dispatched).toEqual([]);
  });

  it('opens an agent of the runner\'s over a shell', async () => {
    const { open, shells } = opener(API);
    await open.call({ slot: 2, kind: 'agent' });
    expect(shells).toEqual(['2:2 /work/api', 'agent 2:2 /work/api /work/api']);
    expect(await open.call({ slot: 2, kind: 'window' })).toHaveProperty('refused');
  });

  it('starts New Claude and the drawer\'s resume through pane.dispatch, never a shell typed into', async () => {
    const { open, shells, dispatched } = opener(API);
    await open.call({ slot: 2, kind: 'claude' });
    await open.call({ slot: 2, directory: '/work/api.worktrees/fix', kind: 'claude', resume: 'session-1', as: 'screen' });
    await open.call({ slot: 2, kind: 'claude', resume: 'session-2' });
    expect(shells).toEqual([]);
    expect(dispatched).toMatchObject([
      { id: '2:2', directory: '/work/api', prompt: null, resume: null, dispatcherPath: null, as: null },
      { id: '2:2', directory: '/work/api.worktrees/fix', prompt: null, resume: 'session-1', dispatcherPath: null, as: 'screen' },
      { resume: 'session-2', as: null },
    ]);
    expect(await open.call({ slot: 2, kind: 'claude', resume: 'session-3', as: 'window' })).toEqual({ refused: 'a pane runs a screen or a terminal' });
  });

  it('starts a Claude on a first prompt that is the person\'s, reporting to nobody', async () => {
    const { open, dispatched } = opener(API);
    await open.call({ slot: 2, directory: '/work/api.worktrees/fix', kind: 'claude', prompt: 'why four?' });
    expect(dispatched).toMatchObject([{ directory: '/work/api.worktrees/fix', prompt: 'why four?', resume: null, dispatcherPath: null }]);
    expect(await open.call({ slot: 2, kind: 'claude', prompt: 7 })).toHaveProperty('refused');
  });

  it('refuses a closed page, and a shell in a project folder that is not there', async () => {
    expect(await opener(undefined).open.call({ slot: 2 })).toEqual({ refused: NO_PROJECT_FOLDER });
    const missing = opener({ path: '/work/gone', missing: true });
    expect(await missing.open.call({ slot: 2 })).toEqual({ refused: '/work/gone is not there' });
    expect(await missing.open.call({ slot: 2, directory: '/work/kept', kind: 'claude', resume: 'session-1' })).toMatchObject({ index: 2 });
  });
});
