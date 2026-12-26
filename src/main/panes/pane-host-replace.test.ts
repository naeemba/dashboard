import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { paneHost, type PaneHost } from './pane-host-client';
import { paneHostAddress, paneKey, prepareHostSocket, type SpawnRequest } from './pane-host-protocol';
import { acceptApps } from './host-socket';
import { paneHostServer } from './pane-host-server';
import type { PaneShell, ShellExit } from './pane-shell';
import { temporaryFolder } from '../testing/temporary-folder';
import { until } from '../../shared/testing/until';

// A pane host of another build (panes-decision-3), over a real socket: the old host is a server given
// another build stamp, or none, and the app's launch starts this build's.

// Ends a stubborn shell by its key, as one does once it has finished what held it past its kill.
const endStubborn = new Map<string, (event?: { exitCode: number; signal?: number }) => void>();

// A shell that ends as it is killed, as a real one does on its hangup, unless it is `stubborn`.
function endingShell(pid: number, stubborn: boolean, key = ''): PaneShell {
  const exits: ((event: { exitCode: number; signal?: number }) => void)[] = [];
  if (stubborn) endStubborn.set(key, (event = { exitCode: 0 }) => exits.forEach((listener) => listener(event)));
  return {
    pid, process: 'zsh', cols: 80, rows: 24,
    write: () => undefined, resize: () => undefined, pause: () => undefined, resume: () => undefined,
    kill: () => { if (!stubborn) exits.forEach((listener) => listener({ exitCode: 0 })); },
    onData: () => undefined,
    onExit: (listener) => exits.push(listener),
  };
}

const servers: net.Server[] = [];
// Every connection a test host took, ended with it: an old host held up by a shell never idles.
const connections: net.Socket[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
  for (const socket of connections.splice(0)) socket.destroy();
  endStubborn.clear();
});

function request(key: string, unit: string | null = null): SpawnRequest {
  return { key, file: '/bin/zsh', args: [], cwd: '/work', env: {}, cols: 80, rows: 24, scope: { file: '/bin/zsh', args: [], unit } };
}

// A host listening at `socketPath` that stops listening when it would exit, as pane-host-entry.ts's
// does. `keys` are the shells it runs already, each in a scope named after its key's number; `stubborn`
// is true for all of them, or names the one that outlives its kill. A spawn of a key in `fails` throws,
// as one does in a host whose node-pty cannot start a shell. `fieldRule` keeps the idle rule of a host
// already in the field, which never exits while an app is connected. `saysUnstarted` is false for a host
// from before a failed spawn's exit carried its error.
function startHost(socketPath: string, build: string | undefined, keys: string[] = [], stubborn: boolean | string = false, fails: string[] = [], { fieldRule = false, saysUnstarted = true } = {}): void {
  prepareHostSocket(process.platform, socketPath);
  const listener = net.createServer();
  const own: net.Socket[] = [];
  let connected = false;
  const host = paneHostServer(({ key }) => {
    if (fails.includes(key)) throw new Error('posix_spawnp failed.');
    return endingShell(100, stubborn === true || stubborn === key, key);
  }, () => {
    if (fieldRule && connected) return;
    listener.close();
    for (const socket of own) socket.destroy();
  }, build);
  keys.forEach((key, index) => host.receive({ type: 'spawn', ...request(key, `pane-${index}.scope`) }));
  const accept = acceptApps({
    ...host,
    connect: (answer, proof) => {
      connected = true;
      host.connect((message, sent) => answer(!saysUnstarted && message.type === 'exit' ? { ...message, unstarted: undefined } : message, sent), proof);
    },
    disconnect: () => { connected = false; host.disconnect(); },
  });
  listener.on('connection', (socket) => {
    own.push(socket);
    connections.push(socket);
    accept(socket);
  });
  listener.listen(socketPath);
  servers.push(listener);
}

function socketOf(): string {
  return paneHostAddress(process.platform, temporaryFolder('pane-host-replace-'))?.socket ?? '';
}

// Settles once the client tells the window its terminals' version may have changed.
function told(client: PaneHost): Promise<void> {
  return new Promise((resolve) => client.watchBuild(resolve));
}

describe('a pane host of another build', () => {
  it('is replaced quietly at launch when it holds no shells, a host too old to say its build included', async () => {
    const socketPath = socketOf();
    startHost(socketPath, undefined);
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { startHost(socketPath, 'new'); }, lost: (message) => lost.push(message) });
    await client.ready;
    expect(client.holds()).toBe(true);
    expect(client.runsOlderBuild()).toBe(false);
    expect(lost).toEqual([]);
  });

  it('is replaced at launch when it holds shells too, each project\'s ended ones taken once for its restore', async () => {
    const socketPath = socketOf();
    const key = paneKey('/project', 1);
    startHost(socketPath, 'old', [key, paneKey('/elsewhere', 1)]);
    let launched = 0;
    const stopped: string[] = [];
    const client = paneHost({
      socket: socketPath, build: 'new', launch: () => { launched += 1; startHost(socketPath, 'new'); },
      stopScope: (unit) => stopped.push(unit), lost: () => undefined,
    });
    await client.ready;
    expect(launched).toBe(1);
    expect(client.runsOlderBuild()).toBe(false);
    expect(stopped).toEqual(['pane-0.scope', 'pane-1.scope']);
    expect(client.adopt('/project')).toEqual([]);
    expect(client.endedAtLaunch('/project')).toMatchObject([{ key }]);
    expect(client.endedAtLaunch('/project')).toEqual([]);
    expect(client.endedAtLaunch('/elsewhere')).toHaveLength(1);
  });

  it('keeps at launch the shell that outlives its kill, and gives the rest to the restore', async () => {
    const socketPath = socketOf();
    const quick = paneKey('/project', 1);
    const slow = paneKey('/project', 2);
    startHost(socketPath, 'old', [quick, slow], slow);
    const client = paneHost({ socket: socketPath, build: 'new', connectTries: 2, launch: () => undefined, lost: () => undefined });
    await client.ready;
    expect(client.runsOlderBuild()).toBe(true);
    expect(client.endedAtLaunch('/project')).toMatchObject([{ key: quick }]);
    expect(client.adopt('/project').map(({ survivor }) => survivor.key)).toEqual([slow]);
  });

  it('kept for the shells it holds, is replaced on asking, ending them and stopping their scopes', async () => {
    const socketPath = socketOf();
    const key = paneKey('/project', 1);
    startHost(socketPath, 'old', [key, paneKey('/elsewhere', 1)]);
    let launched = 0;
    const lost: string[] = [];
    const stopped: string[] = [];
    const client = paneHost({
      socket: socketPath, build: 'new', keepOlder: true, launch: () => { launched += 1; startHost(socketPath, 'new'); },
      stopScope: (unit) => stopped.push(unit), lost: (message) => lost.push(message),
    });
    await client.ready;
    expect(client.runsOlderBuild()).toBe(true);
    const [{ shell }] = client.adopt('/project');
    const exited = new Promise<ShellExit>((resolve) => shell.onExit(resolve));
    expect(await client.replace()).toEqual({ outcome: 'replaced' });
    expect(await exited).toMatchObject({ exitCode: 1, lost: 'it ran another version and was replaced, so every pane it ran has ended' });
    expect(stopped).toEqual(['pane-1.scope']);
    expect(launched).toBe(1);
    expect(client.runsOlderBuild()).toBe(false);
    expect(client.liveKeys()).toEqual([]);
    expect(lost).toEqual([]);
  });

  it('is replaced by itself once the last shell it held has ended', async () => {
    const socketPath = socketOf();
    const key = paneKey('/project', 1);
    startHost(socketPath, 'old', [key]);
    let launched = 0;
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: () => undefined });
    await client.ready;
    expect(client.runsOlderBuild()).toBe(true);
    const started = told(client);
    // A kept shell no project took back ends too, so the host is not read as holding it.
    client.killKept(key);
    await started;
    // The replace under way, joined.
    expect(await client.replace()).toEqual({ outcome: 'replaced' });
    expect(launched).toBe(1);
    expect(client.runsOlderBuild()).toBe(false);
    expect(client.liveKeys()).toEqual([]);
  });

  it('holds a shell spawned while it is replaced for the new host, where a late exit of the old one does not end it', async () => {
    const socketPath = socketOf();
    const key = paneKey('/project', 1);
    startHost(socketPath, 'old', [key]);
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, launch: () => { startHost(socketPath, 'new'); }, lost: () => undefined });
    await client.ready;
    client.adopt('/project');
    const replacing = client.replace();
    const shell = client.spawn(request(key));
    expect(client.holds()).toBe(true);
    let ended = false;
    shell.onExit(() => { ended = true; });
    expect(await replacing).toEqual({ outcome: 'replaced' });
    await until(() => shell.pid === 100);
    expect(ended).toBe(false);
    expect(client.liveKeys()).toEqual([key]);
  });

  it('answers that no host came up when this build\'s never does, and ends what was spawned meanwhile', async () => {
    const socketPath = socketOf();
    startHost(socketPath, 'old', [paneKey('/project', 1)]);
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, connectTries: 2, launch: () => undefined, lost: (message) => lost.push(message) });
    await client.ready;
    const replacing = client.replace();
    const shell = client.spawn(request(paneKey('/project', 2)));
    const exited = new Promise<ShellExit>((resolve) => shell.onExit(resolve));
    expect(await replacing).toEqual({ outcome: 'no-host' });
    expect(await exited).toMatchObject({ exitCode: 1, lost: 'no pane host came up again, so the pane never started' });
    expect(client.holds()).toBe(false);
    expect(client.runsOlderBuild()).toBe(false);
    expect(lost).toHaveLength(1);
  });

  it('is connected to again, still another build, when a shell outlives its kill and holds it up', async () => {
    const socketPath = socketOf();
    const key = paneKey('/project', 1);
    startHost(socketPath, 'old', [key], true);
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, connectTries: 2, launch: () => undefined, lost: () => undefined });
    await client.ready;
    expect(await client.replace()).toMatchObject({ outcome: 'held-up', survivors: [{ key }] });
    expect(client.runsOlderBuild()).toBe(true);
    expect(client.holds()).toBe(true);
  });

  it('is replaced by itself again once the shell that held up its last replace has ended', async () => {
    const socketPath = socketOf();
    const slow = paneKey('/gone', 1);
    startHost(socketPath, 'old', [paneKey('/gone', 2), slow], slow);
    let launched = 0;
    const client = paneHost({
      socket: socketPath, build: 'new', keepOlder: true, connectTries: 2, launch: () => { launched += 1; startHost(socketPath, 'new'); },
      lost: () => undefined,
    });
    await client.ready;
    // pane.reap: the shells of a project that did not reopen, taken and killed. The quick one's exit
    // leaves nothing counted, so the app replaces by itself, and the slow one holds the host up.
    const reaped = client.unclaimed();
    const replaceStarted = told(client);
    for (const { key } of reaped) client.killKept(key);
    await replaceStarted;
    expect(await client.replace()).toMatchObject({ outcome: 'held-up', survivors: [{ key: slow }] });
    expect(client.runsOlderBuild()).toBe(true);
    const retried = told(client);
    endStubborn.get(slow)?.();
    await retried;
    expect(await client.replace()).toEqual({ outcome: 'replaced' });
    expect(launched).toBeGreaterThan(0);
    expect(client.runsOlderBuild()).toBe(false);
    expect(client.liveKeys()).toEqual([]);
  });

  it('is replaced once a spawn in it fails while it holds nothing else', async () => {
    const socketPath = socketOf();
    const kept = paneKey('/project', 1);
    const failing = paneKey('/project', 2);
    // A host in the field, which stays up under the app: the app has to replace it.
    startHost(socketPath, 'old', [kept], false, [failing], { fieldRule: true });
    let launched = 0;
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: () => undefined });
    await client.ready;
    // The spawn is still unanswered when the kill's exit arrives, so that exit leaves it counted and
    // only the spawn's 127 empties the host.
    client.killKept(kept);
    const shell = client.spawn(request(failing));
    const exited = new Promise<ShellExit>((resolve) => shell.onExit(resolve));
    expect(await exited).toMatchObject({ exitCode: 127, unstarted: 'posix_spawnp failed.' });
    await until(() => launched === 1 && !client.runsOlderBuild());
  });

  it('ends a pane whose spawn failed in it without saying so, starts the next in that pane, and is replaced once empty', async () => {
    const socketPath = socketOf();
    const slow = paneKey('/project', 1);
    const key = paneKey('/project', 2);
    const fails = [key];
    startHost(socketPath, 'old', [slow], slow, fails, { fieldRule: true, saysUnstarted: false });
    let launched = 0;
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: () => undefined });
    await client.ready;
    const failed = client.spawn(request(key));
    expect(await new Promise<ShellExit>((resolve) => failed.onExit(resolve))).toMatchObject({ exitCode: 127, unstarted: undefined });
    expect(client.liveKeys()).toEqual([slow]);
    fails.length = 0;
    const retried = client.spawn(request(key));
    await until(() => retried.pid === 100);
    const ended = new Promise<ShellExit>((resolve) => retried.onExit(resolve));
    retried.kill();
    expect(await ended).toMatchObject({ exitCode: 0 });
    endStubborn.get(slow)?.();
    await until(() => launched === 1 && !client.runsOlderBuild());
  });

  // A 127 reads as a failed spawn only from an older host, and only without the signal a real shell's exit carries.
  it.each([
    { host: 'it, its exit carrying a signal', build: 'old', signal: 0 },
    { host: 'a host of this build, its exit without one as on Windows', build: 'new', signal: undefined },
  ])('gives a shell nothing of the one it replaced that ended with 127 in $host', async ({ build, signal }) => {
    const socketPath = socketOf();
    const key = paneKey('/project', 2);
    startHost(socketPath, build, [paneKey('/project', 1)], true);
    const client = paneHost({ socket: socketPath, build: 'new', keepOlder: true, launch: () => undefined, lost: () => undefined });
    await client.ready;
    const plain = client.spawn(request(key));
    await until(() => plain.pid === 100);
    endStubborn.get(key)?.({ exitCode: 127, signal });
    const agent = client.spawn(request(key));
    const exits: ShellExit[] = [];
    agent.onExit((event) => exits.push(event));
    await until(() => agent.pid === 100 || exits.length > 0);
    expect(exits).toEqual([]);
    endStubborn.get(key)?.({ exitCode: 3 });
    await until(() => exits.length > 0);
    expect(exits).toMatchObject([{ exitCode: 3 }]);
  });

  it('is adopted when it is this build', async () => {
    const socketPath = socketOf();
    startHost(socketPath, 'new', [paneKey('/project', 1)]);
    let launched = 0;
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; }, lost: () => undefined });
    await client.ready;
    expect(client.runsOlderBuild()).toBe(false);
    expect(client.liveKeys()).toEqual([paneKey('/project', 1)]);
    expect(launched).toBe(0);
  });

  it('stops when a spawn in it fails while it holds nothing, and the spawns it never answered start in the next', async () => {
    const socketPath = socketOf();
    const failing = paneKey('/project', 1);
    const next = paneKey('/project', 2);
    // This build's stamp, and still a node-pty that cannot start a shell: two builds of one commit.
    startHost(socketPath, 'new', [], false, [failing, next]);
    let launched = 0;
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: (message) => lost.push(message) });
    await client.ready;
    const reached = told(client);
    const first = client.spawn(request(failing));
    const second = client.spawn(request(next));
    const exited = new Promise<ShellExit>((resolve) => first.onExit(resolve));
    expect(await exited).toMatchObject({ exitCode: 127 });
    await reached;
    await until(() => second.pid === 100);
    expect(launched).toBe(1);
    expect(client.liveKeys()).toEqual([next]);
    expect(client.holds()).toBe(true);
    expect(lost).toEqual([]);
  });

  it('stops once the last shell beside a spawn that failed in it has ended', async () => {
    const socketPath = socketOf();
    const kept = paneKey('/project', 1);
    const failing = paneKey('/project', 2);
    const after = paneKey('/project', 3);
    startHost(socketPath, 'new', [kept], false, [failing, after]);
    let launched = 0;
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: (message) => lost.push(message) });
    await client.ready;
    const first = client.spawn(request(failing));
    expect(await new Promise<ShellExit>((resolve) => first.onExit(resolve))).toMatchObject({ exitCode: 127 });
    expect(launched).toBe(0);
    const reached = told(client);
    client.killKept(kept);
    await reached;
    expect(launched).toBe(1);
    const next = client.spawn(request(after));
    await until(() => next.pid === 100);
    expect(lost).toEqual([]);
  });

  it('stops once its last shell ends under an app that connected after a spawn in it failed', async () => {
    const socketPath = socketOf();
    const kept = paneKey('/project', 1);
    const failing = paneKey('/project', 2);
    const after = paneKey('/project', 3);
    // Both spawned before this app connected, as under the app before it: the failure is told on connecting.
    startHost(socketPath, 'new', [kept, failing], false, [failing, after]);
    let launched = 0;
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; startHost(socketPath, 'new'); }, lost: (message) => lost.push(message) });
    await client.ready;
    expect(client.liveKeys()).toEqual([kept]);
    const reached = told(client);
    client.killKept(kept);
    await reached;
    expect(launched).toBe(1);
    const next = client.spawn(request(after));
    await until(() => next.pid === 100);
    expect(lost).toEqual([]);
  });

  // A crash: every connection the host took dropped and its pipe closed, from the test.
  function crash(): void {
    for (const server of servers) server.close();
    for (const socket of connections) socket.destroy();
  }

  it('stays lost when it crashes after a spawn in it failed while it ran another shell', async () => {
    const socketPath = socketOf();
    const running = paneKey('/project', 1);
    const failing = paneKey('/project', 2);
    startHost(socketPath, 'new', [], false, [failing]);
    let launched = 0;
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; }, lost: (message) => lost.push(message) });
    await client.ready;
    const shell = client.spawn(request(running));
    await until(() => shell.pid === 100);
    const failed = client.spawn(request(failing));
    expect(await new Promise<ShellExit>((resolve) => failed.onExit(resolve))).toMatchObject({ exitCode: 127 });
    const exited = new Promise<ShellExit>((resolve) => shell.onExit(resolve));
    crash();
    expect(await exited).toMatchObject({ exitCode: 1, lost: 'its connection closed, so every pane it ran has ended' });
    expect(launched).toBe(0);
    expect(lost).toHaveLength(1);
  });

  it('stays lost when it crashes after a spawn in it failed while it kept a shell no project took back', async () => {
    const socketPath = socketOf();
    const kept = paneKey('/project', 1);
    const failing = paneKey('/project', 2);
    startHost(socketPath, 'new', [kept], false, [failing]);
    let launched = 0;
    const lost: string[] = [];
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { launched += 1; }, lost: (message) => lost.push(message) });
    await client.ready;
    const failed = client.spawn(request(failing));
    expect(await new Promise<ShellExit>((resolve) => failed.onExit(resolve))).toMatchObject({ exitCode: 127 });
    crash();
    await until(() => lost.length === 1);
    expect(launched).toBe(0);
    expect(client.holds()).toBe(false);
  });

  it('sends a spawn the next host also never answered on to the host after it', async () => {
    const socketPath = socketOf();
    const [failsFirst, failsNext, starts] = [1, 2, 3].map((n) => paneKey('/project', n));
    startHost(socketPath, 'new', [], false, [failsFirst]);
    let launched = 0;
    const client = paneHost({
      socket: socketPath, build: 'new', lost: () => undefined,
      launch: () => { launched += 1; startHost(socketPath, 'new', [], false, launched === 1 ? [failsNext] : []); },
    });
    await client.ready;
    client.spawn(request(failsFirst));
    client.spawn(request(failsNext));
    const third = client.spawn(request(starts));
    await until(() => third.pid === 100);
    expect(launched).toBe(2);
    expect(client.liveKeys()).toEqual([starts]);
  });

  it('sends a kill made before the stopped host answered the spawn to the next, after that spawn', async () => {
    const socketPath = socketOf();
    const failing = paneKey('/project', 1);
    const next = paneKey('/project', 2);
    startHost(socketPath, 'new', [], false, [failing]);
    const client = paneHost({ socket: socketPath, build: 'new', launch: () => { startHost(socketPath, 'new'); }, lost: () => undefined });
    await client.ready;
    client.spawn(request(failing));
    const second = client.spawn(request(next));
    second.kill();
    const exited = new Promise<ShellExit>((resolve) => second.onExit(resolve));
    expect(await exited).toMatchObject({ exitCode: 0 });
    expect(client.liveKeys()).toEqual([]);
  });

  it('is not said when no host answered at all', async () => {
    const lost: string[] = [];
    const client = paneHost({ socket: socketOf(), build: 'new', connectTries: 0, launch: () => undefined, lost: (message) => lost.push(message) });
    await client.ready;
    expect(client.holds()).toBe(false);
    expect(client.runsOlderBuild()).toBe(false);
    expect(lost).toHaveLength(1);
  });
});
