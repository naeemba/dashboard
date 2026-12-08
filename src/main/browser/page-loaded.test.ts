import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadFailure, pageLoaded, showingText } from './page-loaded';

// A tab's contents, loading or not, whose events the test fires.
function contents(loading: boolean, destroyed = false) {
  const events = new EventEmitter();
  return Object.assign(events, { isLoading: () => loading, isDestroyed: () => destroyed });
}

const settled = async (promise: Promise<void>): Promise<boolean> => {
  let done = false;
  void promise.then(() => { done = true; });
  await vi.advanceTimersByTimeAsync(0);
  return done;
};

describe('pageLoaded', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('settles at once for a page not loading, a closed tab or none', async () => {
    vi.useFakeTimers();
    expect(await settled(pageLoaded(contents(false), 10_000))).toBe(true);
    expect(await settled(pageLoaded(contents(true, true), 10_000))).toBe(true);
    expect(await settled(pageLoaded(undefined, 10_000))).toBe(true);
  });

  it('waits for the load to stop, then leaves no listener behind', async () => {
    vi.useFakeTimers();
    const tab = contents(true);
    const waiting = pageLoaded(tab, 10_000);
    expect(await settled(waiting)).toBe(false);
    tab.emit('did-stop-loading');
    expect(await settled(waiting)).toBe(true);
    expect(tab.listenerCount('did-stop-loading') + tab.listenerCount('destroyed')).toBe(0);
  });

  it('stops waiting when the tab closes, or at the wait\'s end', async () => {
    vi.useFakeTimers();
    const closing = contents(true);
    const closed = pageLoaded(closing, 10_000);
    closing.emit('destroyed');
    expect(await settled(closed)).toBe(true);
    const stuck = contents(true);
    const late = pageLoaded(stuck, 10_000);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(await settled(late)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await settled(late)).toBe(true);
    expect(stuck.listenerCount('did-stop-loading')).toBe(0);
  });
});

describe('loadFailure', () => {
  it('says Chromium\'s error as words, and a load another replaced as no failure', () => {
    const refused = Object.assign(new Error('ERR_CONNECTION_REFUSED (-102) loading \'http://localhost:20100/\''), { code: 'ERR_CONNECTION_REFUSED', errno: -102 });
    expect(loadFailure('http://localhost:20100/', refused, null)).toEqual({ url: 'http://localhost:20100/', reason: 'connection refused' });
    expect(loadFailure('https://example.com', Object.assign(new Error('aborted'), { code: 'ERR_ABORTED' }), null)).toBeNull();
    expect(loadFailure('http://localhost:20100/', Object.assign(new Error('tunnel'), { code: 'ERR_TUNNEL_CONNECTION_FAILED', errno: -111 }), { server: 'proxy.example:8080', hosts: ['localhost'] }))
      .toEqual({ url: 'http://localhost:20100/', reason: 'Proxy proxy.example:8080 did not answer' });
    expect(loadFailure('https://example.com', new Error('the tab closed'), null)).toEqual({ url: 'https://example.com', reason: 'the tab closed' });
  });
});

describe('showingText', () => {
  const failure = { url: 'http://localhost:20100/', reason: 'connection refused' };

  it('says the failed load while the tab is still at its address', () => {
    expect(showingText(9, { url: 'http://localhost:20100/', title: 'localhost' }, failure)).toBe('tab 9 failed to load http://localhost:20100/: connection refused');
  });

  it('says the address and title once the tab is elsewhere, or nothing failed', () => {
    expect(showingText(9, { url: 'https://example.com/login', title: 'Sign in' }, failure)).toBe('tab 9 shows https://example.com/login, titled "Sign in"');
    expect(showingText(9, { url: 'about:blank', title: '' }, null)).toBe('tab 9 shows about:blank');
  });
});
