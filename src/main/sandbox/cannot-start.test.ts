import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsSuite } from '../testing/windows-skips';
import { describeInSandbox, makeWorld, NO_SCOPE, ran, start, write, type World } from './sandbox-fixture';
import { agentLinkRefusal } from './real-request';
import { NO_SANDBOX_ON_WINDOWS } from './sandbox-request';
import { otherGitFolder, startInSandbox } from './start-in-sandbox';

// A start that cannot be protected starts nothing and says why.
useGitTestEnvironment();
afterEach(() => { vi.unstubAllEnvs(); });

// They change the PATH of the whole process.
const ALONE = { concurrent: false };

function program(world: World, name: string, script: string): void {
  write(path.join(world.base, 'bin', name), `#!/bin/sh\n${script}\n`);
  chmodSync(path.join(world.base, 'bin', name), 0o755);
}
const notOnRecord = (world: World): string => `The sandbox cannot start: git has no linked worktree on record at ${world.worktree}.`;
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

  it('opens nothing through a link main put in a worktree\'s place', async () => {
    const world = makeWorld();
    renameSync(world.worktree, `${world.worktree}-old`);
    for (const target of [world.home, world.project, path.join(world.otherWorktree, 'deep')]) {
      mkdirSync(target, { recursive: true });
      symlinkSync(target, world.worktree);
      expect(await attempt(world)).toBe(notOnRecord(world));
      expect(existsSync(path.join(target, 'ran'))).toBe(false);
      rmSync(world.worktree);
    }
  });

  it('opens no git folder main named in a worktree\'s `.git`', async () => {
    const world = makeWorld();
    const pointer = path.join(world.worktree, '.git');
    git(world.otherProject, 'init', '--quiet', '-b', 'main');
    git(world.otherProject, 'add', '.');
    git(world.otherProject, 'commit', '--quiet', '-m', 'start');
    git(world.otherProject, 'worktree', 'add', '--quiet', '-b', 'x', path.join(world.base, 'x'));
    const shared = path.join(world.otherProject, '.git');
    writeFileSync(pointer, `gitdir: ${shared}/worktrees/x\n`);
    expect(await attempt(world)).toBe(notOnRecord(world));
    // A git folder of main's own, that leads back here and shares the other project's.
    const made = path.join(world.project, 'made');
    write(path.join(made, 'HEAD'), 'ref: refs/heads/main\n');
    write(path.join(made, 'commondir'), `${shared}\n`);
    write(path.join(made, 'gitdir'), `${pointer}\n`);
    writeFileSync(pointer, `gitdir: ${made}\n`);
    expect(await attempt(world)).toBe(notOnRecord(world));
    rmSync(pointer);
    symlinkSync(path.join(world.base, 'x/.git'), pointer);
    expect(await attempt(world)).toBe(notOnRecord(world));
  });

  it('opens no git folder main\'s `.git` was made to lead to', async () => {
    const world = makeWorld();
    git(world.otherProject, 'init', '--quiet', '-b', 'main');
    const [own, other] = [world.project, world.otherProject].map((folder) => path.join(folder, '.git'));
    const refusal = `The sandbox cannot start: ${otherGitFolder(world.project, other, own)}`;
    const asMain = (gitFolder: string | null = own): Promise<unknown> => start(world, world.request('main', {}, { gitFolder }), 'true').then(() => 'started', (error: Error) => error.message);
    write(path.join(own, 'commondir'), `${other}\n`);
    expect(await asMain()).toBe(refusal);
    rmSync(own, { recursive: true });
    symlinkSync(other, own);
    expect(await asMain()).toBe(refusal);
    rmSync(own);
    writeFileSync(own, `gitdir: ${other}\n`);
    expect(await asMain()).toBe(refusal);
    expect(await asMain(null)).toContain('and it was none');
  });

  it('opens no repository main made for a worker, with a record of the worktree in it', async () => {
    const world = makeWorld();
    const made = path.join(world.project, 'made/.git');
    git(world.base, 'clone', '--quiet', '--bare', world.remote, made);
    const own = path.join(made, 'worktrees/one');
    write(path.join(own, 'HEAD'), 'ref: refs/heads/main\n');
    write(path.join(own, 'commondir'), '../..\n');
    write(path.join(own, 'gitdir'), `${world.worktree}/.git\n`);
    writeFileSync(path.join(world.worktree, '.git'), `gitdir: ${own}\n`);
    expect(await attempt(world)).toBe(`The sandbox cannot start: ${otherGitFolder(world.worktree, made, path.join(world.project, '.git'))}`);
  });

  it('ends git\'s words as git does when they are several lines', ALONE, async () => {
    const world = makeWorld();
    vi.stubEnv('GIT_TEST_ASSUME_DIFFERENT_OWNER', '1');
    expect(await attempt(world)).toMatch(/safe\.directory [^\n]*\/one$/);
  });

  it('opens nothing through a link an agent put above the temporary folder', async () => {
    const world = makeWorld();
    const link = path.join(temporaryFolder('sandbox-link-'), 'me');
    symlinkSync(world.home, link);
    const environment = { ...world.request('worker').environment, TMPDIR: path.join(link, 'deep') };
    await expect(start(world, world.request('worker', {}, { environment }), 'true')).rejects.toThrow(agentLinkRefusal(link));
    expect(existsSync(path.join(world.home, 'deep'))).toBe(false);
  });

  it('says that the working folder is gone, and why git cannot read it, in git\'s words', async () => {
    const world = makeWorld();
    writeFileSync(path.join(world.worktree, '.git'), 'gitdir: /gone\n');
    expect(await attempt(world)).toMatch(/^The sandbox cannot start: fatal: [^\n]*\.$/);
    rmSync(world.worktree, { recursive: true });
    expect(await attempt(world)).toBe(`The sandbox cannot start: there is no folder ${world.worktree}.`);
  });

  it('says which folder cannot be made', async () => {
    const world = makeWorld();
    write(path.join(world.base, 'file'), '');
    const request = world.request('worker', {}, { cacheFolder: path.join(world.base, 'file/cache') });
    expect(await startInSandbox(request, { program: 'true', programArguments: [] }, { runtimeFile: 'none', home: world.home, scope: NO_SCOPE }))
      .toEqual({ refused: expect.stringMatching(/^The sandbox cannot start: ENOTDIR.*file\/cache'\.$/) as string });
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

posixCommandsSuite('a thread that dies while the program runs', () => {
  // A thread that answers with a plain command and dies when that program says it runs.
  const endOf = async (localServers: boolean, command: string): Promise<unknown> => {
    const world = makeWorld();
    const [runtimeFile, on] = ['thread.mjs', 'on'].map((name) => path.join(world.base, name));
    write(runtimeFile, `import { existsSync } from 'node:fs';
import { parentPort } from 'node:worker_threads';
parentPort.postMessage({ command: ${JSON.stringify(`/bin/sh -c 'echo x > ${on}; ${command}'`)} });
setInterval(() => { if (existsSync(${JSON.stringify(on)})) throw new Error('out of memory'); }, 5);`);
    const started = await startInSandbox(world.request('worker', { localServers }), { program: 'true', programArguments: [] }, { runtimeFile, home: world.home, scope: NO_SCOPE });
    return 'refused' in started ? started : await started.ended;
  };

  it('stops a program behind the proxy, and says why', async () => {
    expect(await endOf(false, 'exec sleep 60')).toEqual({ code: null, signal: 'SIGTERM', reason: 'The sandbox\'s proxy stopped: out of memory.' });
  });

  it('leaves one on the machine\'s own network alone', async () => {
    expect(await endOf(true, 'sleep 0.3; exit 7')).toEqual({ code: 7, signal: null });
  });
});
