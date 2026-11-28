import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageLoaded } from './page-loaded';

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
