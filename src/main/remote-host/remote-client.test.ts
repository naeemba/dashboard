import { afterEach, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:net';
import { WebSocketServer } from 'ws';
import { connectRemote, type RemoteClient } from './remote-client';
import { decodeFrame, encodeFrame, isRequest } from './remote-protocol';
import { until } from '../../shared/testing/until';

let server: WebSocketServer | undefined;
let client: RemoteClient | undefined;
afterEach(() => { client?.close(); server?.close(); });

function hostOn(answer: (channel: string, channelArguments: unknown[]) => unknown): Promise<string> {
  return new Promise((resolve) => {
    server = new WebSocketServer({ port: 0 }, () => {
      const address = server!.address()!;
      resolve(typeof address === 'string' ? address : `127.0.0.1:${address.port}`);
    });
    server.on('connection', (socket) => {
      socket.on('message', (raw) => {
        const frame = decodeFrame(String(raw));
        if (!frame || !isRequest(frame)) return;
        if (frame.channel === 'host:join') {
          if (frame.args[0] !== 'good') return socket.close(4001, 'The host refused the token');
          return socket.send(encodeFrame({ id: frame.id, result: null }));
        }
        socket.send(encodeFrame({ id: frame.id, result: answer(frame.channel, frame.args) }));
      });
    });
  });
}

const ports = () => ({ version: '1.17.0', push: () => undefined, status: () => undefined, log: () => undefined, gone: () => undefined });

describe('connectRemote', () => {
  it('connects, then forwards a request and brings back its result', async () => {
    const address = await hostOn((channel, channelArguments) => `${channel}:${String(channelArguments[0])}`);
    client = await connectRemote(address, 'good', ports());
    await expect(client.invoke('board:read', ['/code/api'])).resolves.toBe('board:read:/code/api');
  });

  it('rejects with the host\'s reason when the token is wrong', async () => {
    const address = await hostOn(() => null);
    await expect(connectRemote(address, 'bad', ports())).rejects.toThrow('The host refused the token');
  });

  it('relays a push to the renderer', async () => {
    const pushed: unknown[] = [];
    const address = await hostOn(() => null);
    client = await connectRemote(address, 'good', { ...ports(), push: (channel, channelArguments) => pushed.push([channel, channelArguments]) });
    for (const socket of server!.clients) socket.send(encodeFrame({ channel: 'pty:data', args: ['0-1', 'hi'] }));
    await until(() => pushed.length > 0);
    expect(pushed).toEqual([['pty:data', ['0-1', 'hi']]]);
  });

  it('times out a request the host never answers', async () => {
    const address = await hostOn(() => null);
    client = await connectRemote(address, 'good', ports());
    for (const socket of server!.clients) socket.removeAllListeners('message');
    await expect(client.invoke('board:read', [], 20)).rejects.toThrow(`No answer from ${address}`);
  });

  it('reconnects after a drop, says hello again, and clears the status', async () => {
    const statuses: string[] = [];
    const address = await hostOn(() => 'again');
    client = await connectRemote(address, 'good', { ...ports(), status: (text) => statuses.push(text) });
    for (const socket of server!.clients) socket.terminate();
    await until(() => statuses.length === 2);
    await expect(client.invoke('board:read', [])).rejects.toThrow(`Not connected to ${address}`);
    await until(() => statuses.length === 3);
    await expect(client.invoke('board:read', [])).resolves.toBe('again');
    expect(statuses).toEqual(['', `Reconnecting to ${address}…`, '']);
  }, 10_000);

  it('gives up on a host that takes the connection and never opens the socket', async () => {
    const silent: Server = createServer(() => undefined);
    await new Promise<void>((resolve) => silent.listen(0, '127.0.0.1', resolve));
    const address = `127.0.0.1:${(silent.address() as { port: number }).port}`;
    await expect(connectRemote(address, 'good', ports(), 50)).rejects.toThrow(`Could not reach ${address}`);
    silent.close();
  });

  it('tells the host every pane size again after a reconnect', async () => {
    const resizes: unknown[][] = [];
    const address = await hostOn((channel, channelArguments) => { if (channel === 'pty:resize') resizes.push(channelArguments); });
    client = await connectRemote(address, 'good', ports());
    client.send('pty:resize', ['0:1', 120, 40]);
    await until(() => resizes.length === 1);
    for (const socket of server!.clients) socket.terminate();
    await until(() => resizes.length === 2);
    expect(resizes).toEqual([['0:1', 120, 40], ['0:1', 120, 40]]);
  }, 10_000);

  it('closes the socket when the hello is never answered', async () => {
    const address = await hostOn(() => null);
    let closed = false;
    server!.on('connection', (socket) => {
      socket.removeAllListeners('message');
      socket.on('close', () => { closed = true; });
    });
    await expect(connectRemote(address, 'good', ports(), 50)).rejects.toThrow(`No answer from ${address}`);
    await until(() => closed);
  });

  it('stops retrying and says why when a reconnect is refused for its token', async () => {
    const statuses: string[] = [];
    let gone = false;
    const address = await hostOn(() => null);
    client = await connectRemote(address, 'good', { ...ports(), status: (text) => statuses.push(text), gone: () => { gone = true; } });
    for (const socket of server!.clients) socket.close(4001, 'The host refused the token');
    await until(() => gone);
    // A retry is only ever scheduled after saying so, so no Reconnecting line means none is coming.
    expect(statuses).toEqual(['', 'The host refused the token']);
  }, 10_000);

  it('drops a reconnect whose hello is still out when the client is closed', async () => {
    let arrivals = 0;
    server = new WebSocketServer({ port: 0 });
    await new Promise((resolve) => server!.on('listening', resolve));
    const address = `127.0.0.1:${(server.address() as { port: number }).port}`;
    server.on('connection', (socket) => {
      // Only the first hello is answered, so the reconnect's stays out however slow the machine is.
      const first = ++arrivals === 1;
      socket.on('message', (raw) => {
        const frame = decodeFrame(String(raw));
        if (first && frame && isRequest(frame)) socket.send(encodeFrame({ id: frame.id, result: null }));
      });
    });
    // A hello timer past until's cap, so the reconnect's own timer never ends the socket for close().
    client = await connectRemote(address, 'good', ports(), 120_000);
    for (const socket of server.clients) socket.terminate();
    await until(() => arrivals === 2 && server!.clients.size === 1);
    client.close();
    // The host never answers it, so only close() reaching the pending socket ends it.
    await until(() => server!.clients.size === 0);
  }, 10_000);
});
