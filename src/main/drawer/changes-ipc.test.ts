import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import type { ChannelHandler, Channels } from '../app/channels';
import { realPath } from '../app/real-path';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import type { PullRequest } from '../board/pull-request-column';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { registerChanges, type ChangesMain } from './changes-ipc';
import { codeRefusal } from './open-code';

const forge = vi.hoisted(() => ({ pull: null as unknown }));
vi.mock('../board/merge-request', () => ({ branchPullRequest: async () => forge.pull as PullRequest | null }));
const shell = vi.hoisted(() => ({ path: '' }));
vi.mock('../app/shell-path', () => ({ loginShellSearchPath: async () => shell.path }));
const ran = vi.hoisted(() => [] as unknown[][]);
vi.mock('../app/git', async (original) => ({
  ...await original<typeof import('../app/git')>(), runProgram: async (...asked: unknown[]) => { ran.push(asked); return ''; },
}));

function channels(overrides: Partial<ChangesMain> = {}) {
  const handlers = new Map<string, ChannelHandler>();
  const table = { handle: (name: string, handler: ChannelHandler) => { handlers.set(name, handler); } } as unknown as Channels;
  registerChanges(table, {
    prompt: () => null,
    panes: { slotOfProject: () => 2, openPanes: () => [0, 1, 3], directoryOf: () => undefined, agentsAtWorkIn: () => [] },
    projectPath: () => undefined,
    ...overrides,
  });
  return (name: string, ...rest: unknown[]): unknown => handlers.get(name)?.(LOCAL_SCREEN, ...rest);
}

describe('registerChanges', () => {
  it('lists a folder git does not track as the checkout alone, whichever panes stand in it', async () => {
    const folder = temporaryFolder('dashboard-changes-ipc-');
    const panes = { slotOfProject: () => 2, openPanes: () => [0, 1], directoryOf: (id: string) => (id === '2:1' ? folder : undefined), agentsAtWorkIn: () => [] };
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

  it('says whose the comments are, and which pane they were typed to or why not', async () => {
    const at = { slotOfProject: () => 2, openPanes: () => [], directoryOf: () => undefined, agentsAtWorkIn: () => ['2:3'] };
    expect(await channels({ panes: at })('changes:agent', 2, '/w', '2:0')).toEqual({ pane: '2:3' });
    const folder = temporaryFolder('dashboard-changes-ipc-');
    expect(await channels({ projectPath: () => folder })('changes:agent', 2, folder, '2:0')).toEqual({ pane: '2:0' });
    expect(await channels({ projectPath: () => folder })('changes:agent', 2, temporaryFolder('dashboard-changes-ipc-'), '2:0')).toHaveProperty('refused');
    expect(await channels({ panes: at })('changes:comment', 2, '/w', 'why?', '2:0')).toEqual({ pane: '2:3' });
    expect(await channels({ panes: at, prompt: () => 'its shell is gone' })('changes:comment', 2, '/w', 'why?', '2:0')).toEqual({ refused: 'its shell is gone' });
  });

  it('refuses VS Code where there is no code command', async () => {
    expect(await channels()('code:check')).toBe(false);
    expect(await channels()('code:open', '/w', null, null)).toEqual(codeRefusal(LOCAL_SCREEN, ''));
    expect(await channels()('code:file', '/w', '/w/a.ts', null)).toEqual(codeRefusal(LOCAL_SCREEN, ''));
  });

  posixModesOnly('opens a file in the project\'s window, or from the manager in its own folder\'s, and says when it is gone', async () => {
    const folder = realPath(temporaryFolder('dashboard-changes-ipc-'));
    writeFileSync(path.join(folder, 'code'), '#!/bin/sh\n', { mode: 0o755 });
    shell.path = folder;
    const file = path.join(folder, 'code');
    const ask = channels();
    expect(await ask('code:file', folder, path.join(folder, 'gone.ts'), 3)).toBe('missing');
    expect(await ask('code:file', folder, file, 3)).toBe('opened');
    expect(await ask('code:file', '', file, null)).toBe('opened');
    expect(await ask('code:open', folder, null, null)).toBeNull();
    shell.path = '';
    expect(ran.map(([program, given]) => [program, given])).toEqual([
      ['code', [folder, '--goto', `${file}:3`]], ['code', [folder, '--goto', file]], ['code', [folder]],
    ]);
  });
});

describe('code:file in a repository with a worktree', () => {
  useGitTestEnvironment();

  posixModesOnly('opens a file in the window of the worktree or main checkout holding it, whichever is the project, and no pipe', async () => {
    const checkout = realPath(temporaryFolder('dashboard-changes-ipc-'));
    const worktree = path.join(realPath(temporaryFolder('dashboard-changes-ipc-')), 'fix');
    git(checkout, 'init', '-q');
    git(checkout, 'commit', '-q', '--allow-empty', '-m', 'first');
    git(checkout, 'worktree', 'add', '-q', '-b', 'fix', worktree);
    for (const root of [checkout, worktree]) {
      mkdirSync(path.join(root, 'src'));
      writeFileSync(path.join(root, 'src/a.ts'), '');
    }
    const pipe = path.join(checkout, 'pipe');
    execFileSync('mkfifo', [pipe]);
    shell.path = temporaryFolder('dashboard-changes-ipc-');
    writeFileSync(path.join(shell.path, 'code'), '#!/bin/sh\n', { mode: 0o755 });
    ran.length = 0;
    const ask = channels();
    expect(await ask('code:file', checkout, pipe, null)).toBe('missing');
    expect(ran).toEqual([]);
    expect(await ask('code:file', checkout, path.join(worktree, 'src/a.ts'), null)).toBe('opened');
    expect(await ask('code:file', worktree, path.join(checkout, 'src/a.ts'), null)).toBe('opened');
    shell.path = '';
    expect(ran.splice(0).map(([program, given]) => [program, given])).toEqual([
      ['code', [worktree, '--goto', path.join(worktree, 'src/a.ts')]],
      ['code', [checkout, '--goto', path.join(checkout, 'src/a.ts')]],
    ]);
  });
});
