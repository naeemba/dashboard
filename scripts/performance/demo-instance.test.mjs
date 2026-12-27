import { afterEach, expect, it, vi } from 'vitest';
import { connect } from './demo-instance.mjs';

afterEach(() => vi.unstubAllGlobals());

it('fails what waits for an answer, and what is asked after, once the app is gone', async () => {
  // As the platform's: a send on a closed socket is dropped, not thrown.
  class Socket {
    static OPEN = 1;
    readyState = 1;
    constructor() { void Promise.resolve().then(() => this.onopen()); }
    send() { /* never answered */ }
    close() { this.readyState = 3; this.onclose(); }
  }
  vi.stubGlobal('WebSocket', Socket);
  vi.stubGlobal('fetch', async () => ({ json: async () => [{ type: 'page', webSocketDebuggerUrl: 'ws://demo' }] }));
  const page = await connect(9222);
  const waiting = page.evaluate('1');
  page.close();
  await expect(waiting).rejects.toThrow('the DevTools connection is closed');
  await expect(page.evaluate('1')).rejects.toThrow('the DevTools connection is closed');
});
