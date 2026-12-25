import { connect, createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { channels } from '../app/channels';
import { connectRemote, type RemoteClient } from './remote-client';
import { startRemoteHost, type HostPorts, type RemoteHost } from './remote-host';
import { encodeFrame } from './remote-protocol';
import { until } from '../../shared/testing/until';

let host: RemoteHost | undefined;
let client: RemoteClient | undefined;
afterEach(() => { client?.close(); host?.close(); });

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });
}

// One of this machine's non-loopback IPv4 addresses, the one a machine on the same network would dial.
const networkAddress = Object.values(networkInterfaces()).flat()
  .find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address;

// Whether a plain TCP connection to the address is accepted.
function reachable(address: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(port, address);
    socket.once('connect', () => { socket.destroy(); resolve(true); });
    socket.once('error', () => resolve(false));
  });
}

function hosted() {
  const table = channels();
  table.handle('board:read', (screen, projectPath: string) => `${screen.split('@')[0]} read ${projectPath}`);
  const joined: string[] = [];
  const left: string[] = [];
  const held: string[] = [];
  let listening = false;
  const ports: HostPorts = {
    table, token: () => 'good', version: '1',
    onJoin: (screen, send) => { joined.push(screen); send('projects:change', [{ projects: [] }]); },
    onLeave: (screen) => left.push(screen),
    log: ({ message }) => { if (message.startsWith('Listening on')) listening = true; },
    hold: (message) => held.push(message),
  };
  return { ports, joined, left, held, listening: () => listening };
}

const clientPorts = (pushed: unknown[][] = []) => ({
  version: '1', push: (channel: string, channelArguments: unknown[]) => pushed.push([channel, ...channelArguments]),
  status: () => undefined, log: () => undefined, gone: () => undefined,
});

describe('startRemoteHost', () => {
  it('lets a screen join, serves its request as that screen, refuses its own channels, and forgets it when it leaves', async () => {
    const port = await freePort();
    const wired = hosted();
    host = startRemoteHost(port, '127.0.0.1', wired.ports);
    const pushed: unknown[][] = [];
    client = await connectRemote(`127.0.0.1:${port}`, 'good', clientPorts(pushed));
    await until(() => pushed.length > 0);
    expect(wired.joined).toHaveLength(1);
    expect(pushed).toEqual([['projects:change', { projects: [] }]]);
    await expect(client.invoke('board:read', ['/code/api'])).resolves.toBe('screen-1 read /code/api');
    await expect(client.invoke('settings:write', [{}])).rejects.toThrow('Not served to a remote screen: settings:write');
    client.close();
    client = undefined;
    await until(() => wired.left.length > 0);
    expect(wired.left).toEqual(wired.joined);
  });

  // The screen that wrote a board already has it; every other screen must hear of the write.
  it('pushes to every screen but the one that caused it', async () => {
    const port = await freePort();
    const wired = hosted();
    host = startRemoteHost(port, '127.0.0.1', wired.ports);
    const firstPushed: unknown[][] = [];
    const secondPushed: unknown[][] = [];
    client = await connectRemote(`127.0.0.1:${port}`, 'good', clientPorts(firstPushed));
    const second = await connectRemote(`127.0.0.1:${port}`, 'good', clientPorts(secondPushed));
    await until(() => wired.joined.length === 2);
    host.broadcast('board:change', ['/code/api'], wired.joined[0]);
    // Frames on one socket arrive in order, so once the first screen has this one, anything it was
    // wrongly sent is already in firstPushed.
    host.broadcast('board:change', ['/code/web']);
    await until(() => firstPushed.some(([, path]) => path === '/code/web') && secondPushed.some(([, path]) => path === '/code/api'));
    second.close();
    expect(firstPushed).not.toContainEqual(['board:change', '/code/api']);
    expect(secondPushed).toContainEqual(['board:change', '/code/api']);
  });

  it('drops a screen that stops answering its pings', async () => {
    const port = await freePort();
    const wired = hosted();
    host = startRemoteHost(port, '127.0.0.1', wired.ports, 50);
    // A socket that says hello and then never answers a ping: a mac whose lid was closed.
    const asleep = new WebSocket(`ws://127.0.0.1:${port}`, { autoPong: false });
    await new Promise((resolve) => asleep.on('open', resolve));
    asleep.send(encodeFrame({ id: 1, channel: 'host:join', args: ['good', '1'] }));
    await until(() => wired.left.length > 0);
    expect(wired.joined).toHaveLength(1);
    expect(wired.left).toEqual(wired.joined);
  });

  // Its feature turned off with the app running: what a screen says on its way out counts for nothing.
  it('hears nothing once closed, from a screen or from a socket yet to say hello, and each screen leaves at once', async () => {
    const port = await freePort();
    const wired = hosted();
    let wrote = 0;
    wired.ports.table.handle('board:write', () => { wrote += 1; });
    host = startRemoteHost(port, '127.0.0.1', wired.ports);
    const open = async () => {
      const socket = new WebSocket(`ws://127.0.0.1:${port}`);
      await new Promise((resolve) => socket.on('open', resolve));
      return socket;
    };
    const hello = encodeFrame({ id: 1, channel: 'host:join', args: ['good', '1'] });
    const [screen, silent] = [await open(), await open()];
    screen.send(hello);
    await until(() => wired.joined.length === 1);
    const gone = [screen, silent].map((socket) => new Promise((resolve) => socket.on('close', resolve)));
    // Sent before the close reaches them, so both frames are on their way in as the host closes.
    screen.send(encodeFrame({ id: 2, channel: 'board:write', args: [] }));
    silent.send(hello);
    host.close();
    expect(wired.left).toEqual(wired.joined);
    await Promise.all(gone);
    expect({ wrote, joined: wired.joined.length, left: wired.left.length }).toEqual({ wrote: 0, joined: 1, left: 1 });
  });

  it('puts a port it cannot open on the status bar', async () => {
    const port = await freePort();
    const first = hosted();
    host = startRemoteHost(port, '127.0.0.1', first.ports);
    await until(first.listening);
    const second = hosted();
    const clash = startRemoteHost(port, '127.0.0.1', second.ports);
    await until(() => second.held.length > 0);
    clash.close();
    expect(second.held).toEqual([expect.stringContaining(`Not listening on 127.0.0.1:${port}`)]);
  });

  // A machine on the network cannot connect to the default bind; host.bind 0.0.0.0 lets it.
  it.skipIf(networkAddress === undefined)('listens only on the interface host.bind names', async () => {
    const port = await freePort();
    const local = hosted();
    host = startRemoteHost(port, '127.0.0.1', local.ports);
    await until(local.listening);
    await expect(reachable(networkAddress as string, port)).resolves.toBe(false);
    host.close();
    const open = await freePort();
    const everywhere = hosted();
    host = startRemoteHost(open, '0.0.0.0', everywhere.ports);
    await until(everywhere.listening);
    await expect(reachable(networkAddress as string, open)).resolves.toBe(true);
  });
});
