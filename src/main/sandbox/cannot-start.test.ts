import { chmodSync, existsSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, makeWorld, NO_SCOPE, ran, start, write, type World } from './sandbox-fixture';
import { NO_SANDBOX_ON_WINDOWS, startInSandbox } from './start-in-sandbox';

// A start that cannot be protected starts nothing and says why.
useGitTestEnvironment();
afterEach(() => { vi.unstubAllEnvs(); });

// They change the PATH of the whole process.
const ALONE = { concurrent: false };

function program(world: World, name: string, script: string): void {
  write(path.join(world.base, 'bin', name), `#!/bin/sh\n${script}\n`);
  chmodSync(path.join(world.base, 'bin', name), 0o755);
}
const attempt = (world: World): Promise<unknown> => start(world, world.request('worker'), 'sh', '-c', 'echo x > ran').then(() => 'started', (error: Error) => error.message);

describe('a start on Windows', () => {
  it('is refused with the reason', async () => {
    const world = makeWorld();
    expect(await startInSandbox(world.request('worker'), { program: 'true', programArguments: [] }, { runtimeFile: 'none', platform: 'win32', scope: NO_SCOPE })).toEqual({ refused: NO_SANDBOX_ON_WINDOWS });
  });
});

describeInSandbox('a start that cannot be protected', () => {
  it('names the tools that are missing', ALONE, async () => {
    const world = makeWorld();
    for (const name of ['git', 'sh', 'env', 'rg']) {
      const found = (process.env.PATH ?? '').split(':').map((folder) => path.join(folder, name)).find((file) => existsSync(file));
      write(path.join(world.base, 'bin/.keep'), '');
      if (found !== undefined) symlinkSync(found, path.join(world.base, 'bin', name));
    }
    vi.stubEnv('PATH', path.join(world.base, 'bin'));
    expect(await attempt(world)).toMatch(/^The sandbox cannot start: .*bwrap.*socat/);
    expect(existsSync(path.join(world.worktree, 'ran'))).toBe(false);
    expect(existsSync(path.join(world.worktree, '.agent.json'))).toBe(false);
  });

  it('passes on what a system that forbids it says', ALONE, async () => {
    const world = makeWorld();
    program(world, 'bwrap', 'echo "bwrap: No permissions to create a new namespace" >&2; exit 1');
    vi.stubEnv('PATH', `${path.join(world.base, 'bin')}:${process.env.PATH}`);
    expect(await attempt(world)).toBe('The sandbox cannot start: bwrap: No permissions to create a new namespace.');
    expect(existsSync(path.join(world.worktree, 'ran'))).toBe(false);
  });

  it('refuses every address of a container\'s network, taken from the system\'s own list', ALONE, async () => {
    const world = makeWorld();
    program(world, 'ip', `echo '[{"linkinfo":{"info_kind":"bridge"},"addr_info":[{"family":"inet","local":"10.99.0.1","prefixlen":16}]}]'`);
    vi.stubEnv('PATH', `${path.join(world.base, 'bin')}:${process.env.PATH}`);
    const ask = 'curl -s -o /dev/null -m 5 -w "%{http_code}" --noproxy "" -x "$HTTP_PROXY" http://10.99.3.3/';
    expect((await ran(world, world.request('worker', { localServers: false }), ask)).output).toBe('403');
  });
});
