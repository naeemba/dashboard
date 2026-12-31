import net from 'node:net';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { endOlderHost, paneHost } from './pane-host-client';
import { olderHostSockets, paneHostAddress, paneKey, pipeName, prepareHostSocket } from './pane-host-protocol';
import { acceptApps } from './host-socket';
import { paneHostServer } from './pane-host-server';
import type { PaneShell } from './pane-shell';
import { temporaryFolder } from '../testing/temporary-folder';
import { until } from '../../shared/testing/until';

describe('olderHostSockets', () => {
  it('names every version before this one, and none while this is the first', () => {
    expect(olderHostSockets('linux', '/data', undefined, 1)).toEqual([]);
    expect(olderHostSockets('linux', '/data', undefined, 3)).toEqual([1, 2].map((version) => path.join('/data', 'pane-host', `panes-${version}.sock`)));
    const token = 'ab'.repeat(16);
    expect(olderHostSockets('win32', '/data', token, 2)).toEqual([pipeName(token, 1)]);
    expect(olderHostSockets('win32', '/data', undefined, 2)).toEqual([]);
  });
});

// On Windows these run over a real named pipe, the way the app does there.
describe('endOlderHost', () => {
  const accepted: net.Socket[] = [];
  afterEach(() => {
    for (const socket of accepted.splice(0)) socket.destroy();
  });

  // A host with two shells kept, listening the way pane-host-entry.ts listens.
  async function olderHost() {
    const socketPath = paneHostAddress(process.platform, temporaryFolder('pane-host-older-'))?.socket ?? '';
    prepareHostSocket(process.platform, socketPath);
    const killed: string[] = [];
    const host = paneHostServer((request) => ({
      pid: 1, process: 'zsh', cols: 80, rows: 24, kill: () => killed.push(request.key),
      write: () => undefined, resize: () => undefined, pause: () => undefined, resume: () => undefined, onData: () => undefined, onExit: () => undefined,
    }) as PaneShell, () => undefined);
    // The first runs in a systemd scope, the second without one.
    for (const index of [1, 2]) {
      const scope = index === 1 ? { file: 'systemd-run', args: [], unit: 'agent-x.scope' } : undefined;
      host.receive({ type: 'spawn', key: paneKey('/work', index), file: 'zsh', args: [], cwd: '/work', env: {}, cols: 80, rows: 24, scope });
    }
    const accept = acceptApps(host);
    const listener = net.createServer((socket) => {
      accepted.push(socket);
      accept(socket);
    });
    await new Promise<void>((resolve) => listener.listen(socketPath, resolve));
    return { socketPath, killed, listener };
  }

  it('kills every shell an older host kept', async () => {
    const { socketPath, killed, listener } = await olderHost();
    expect((await endOlderHost(socketPath)).map(({ key }) => key)).toEqual([paneKey('/work', 1), paneKey('/work', 2)]);
    await until(() => killed.length === 2);
    expect(killed).toEqual([paneKey('/work', 1), paneKey('/work', 2)]);
    listener.close();
  });

  // What a killed shell detached would otherwise outlive it in its scope.
  it('stops the scope of each shell it kills, and only those with one', async () => {
    const { socketPath, killed, listener } = await olderHost();
    const stopped: string[] = [];
    paneHost({ socket: null, older: [socketPath], stopScope: (unit) => stopped.push(unit), launch: () => undefined, lost: () => undefined });
    await until(() => killed.length === 2 && stopped.length > 0);
    expect(killed).toEqual([paneKey('/work', 1), paneKey('/work', 2)]);
    expect(stopped).toEqual(['agent-x.scope']);
    listener.close();
  });

  // An older build still running on the same user data holds it: its panes are its own.
  it('leaves a host busy with an app of its own alone', async () => {
    const { socketPath, killed, listener } = await olderHost();
    const app = net.connect(socketPath);
    await new Promise((resolve) => app.once('connect', resolve));
    // The host answers a hello it takes with the shells it kept.
    const taken = new Promise((resolve) => app.once('data', resolve));
    app.write('{"type":"hello"}\n');
    await taken;
    expect(await endOlderHost(socketPath)).toEqual([]);
    expect(killed).toEqual([]);
    app.destroy();
    listener.close();
  });

  // Silence names no keys, and a late answer is not acted on: the next launch asks again.
  it('kills nothing on a host that answers only after the wait', async () => {
    const socketPath = paneHostAddress(process.platform, temporaryFolder('pane-host-older-'))?.socket ?? '';
    prepareHostSocket(process.platform, socketPath);
    const killed: string[] = [];
    let hungUp = false;
    const listener = net.createServer((socket) => {
      accepted.push(socket);
      socket.setEncoding('utf8');
      socket.on('data', (text: string) => { if (text.includes('"kill"')) killed.push(text); });
      // The client can hang up before the late write lands: its EPIPE is what this test sets up.
      socket.on('error', () => undefined);
      socket.on('close', () => { hungUp = true; });
      setTimeout(() => {
        if (!socket.destroyed) socket.write(`${JSON.stringify({ type: 'panes', panes: [{ key: paneKey('/work', 1) }] })}\n`);
      }, 100);
    });
    await new Promise<void>((resolve) => listener.listen(socketPath, resolve));
    expect(await endOlderHost(socketPath, 20)).toEqual([]);
    // A kill can only come down this socket, so once the client has hung up none ever will.
    await until(() => hungUp);
    expect(killed).toEqual([]);
    listener.close();
  });

  it('ends nothing where no host listens', async () => {
    expect(await endOlderHost(path.join(temporaryFolder('pane-host-older-'), 'none.sock'))).toEqual([]);
  });
});
