import { describe, expect, it, vi } from 'vitest';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import type { ChannelHandler, Channels } from '../app/channels';
import type { PullRequest } from '../board/pull-request-column';
import { temporaryFolder } from '../testing/temporary-folder';
import { registerChanges, type ChangesMain } from './changes-ipc';
import { NO_CODE } from './open-code';

const forge = vi.hoisted(() => ({ pull: null as unknown }));
vi.mock('../board/merge-request', () => ({ branchPullRequest: async () => forge.pull as PullRequest | null }));
vi.mock('../app/shell-path', () => ({ loginShellSearchPath: async () => '' }));

function channels(overrides: Partial<ChangesMain> = {}) {
  const handlers = new Map<string, ChannelHandler>();
  const table = { handle: (name: string, handler: ChannelHandler) => { handlers.set(name, handler); } } as unknown as Channels;
  registerChanges(table, {
    open: { call: async () => ({ output: 'started', index: 4 }) } as unknown as ChangesMain['open'],
    prompt: () => null,
    panes: { slotOfProject: () => 2, openPanes: () => [0, 1, 3], directoryOf: () => undefined, agentAtWorkIn: () => undefined },
    projectPath: () => undefined,
    openProjects: () => ({ projects: [] }) as unknown as ReturnType<ChangesMain['openProjects']>,
    ...overrides,
  });
  return (name: string, ...rest: unknown[]): unknown => handlers.get(name)?.(LOCAL_SCREEN, ...rest);
}

describe('registerChanges', () => {
  it('lists a folder git does not track as the checkout alone, whichever panes stand in it', async () => {
    const folder = temporaryFolder('dashboard-changes-ipc-');
    const panes = { slotOfProject: () => 2, openPanes: () => [0, 1], directoryOf: (id: string) => (id === '2:1' ? folder : undefined), agentAtWorkIn: () => undefined };
    expect(await channels({ panes })('changes:places', folder)).toEqual([{ path: folder, branch: '', checkout: true, panes: ['2:1'] }]);
    expect(await channels({ panes: { ...panes, slotOfProject: () => -1 } })('changes:places', folder)).toMatchObject([{ panes: [] }]);
    expect(await channels()('changes:read', folder)).toBeNull();
  });

  it('answers an open pull request alone', async () => {
    const ask = channels();
    expect(await ask('changes:pull', '/w', 'fix')).toBeNull();
    forge.pull = { number: 7, url: 'https://example.com/7', state: 'MERGED' };
    expect(await ask('changes:pull', '/w', 'fix')).toBeNull();
    forge.pull = { number: 7, url: 'https://example.com/7', state: 'OPEN' };
    expect(await ask('changes:pull', '/w', 'fix')).toMatchObject({ number: 7, url: 'https://example.com/7' });
  });

  it('says which pane the comments went to, that there is none, or why they were not typed', async () => {
    const at = { slotOfProject: () => 2, openPanes: () => [], directoryOf: () => undefined, agentAtWorkIn: () => '2:3' };
    expect(await channels({ panes: at })('changes:comment', 2, '/w', 'why?', false)).toEqual({ pane: '2:3', opened: null });
    expect(await channels()('changes:comment', 2, '/w', 'why?', false)).toEqual({ pane: null, opened: null });
    expect(await channels({ panes: at, prompt: () => 'its shell is gone' })('changes:comment', 2, '/w', 'why?', false)).toEqual({ refused: 'its shell is gone' });
  });

  it('answers the pane it opened on them, with the pages as they are now', async () => {
    const folder = temporaryFolder('dashboard-changes-ipc-');
    const reply = await channels({ projectPath: () => folder })('changes:comment', 2, folder, 'why?', true);
    expect(reply).toEqual({ pane: null, opened: { index: 4, open: { projects: [] } } });
  });

  it('refuses VS Code where there is no code command', async () => {
    expect(await channels()('code:check')).toBe(false);
    expect(await channels()('code:open', '/w', null, null)).toEqual(NO_CODE);
  });
});
