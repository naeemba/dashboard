import { describe, expect, it } from 'vitest';
import { fillReachesEnd, followsEnd, nearBottom } from './chat-scroll';

const box = (scrollHeight: number, scrollTop: number, clientHeight: number): HTMLElement =>
  ({ scrollHeight, scrollTop, clientHeight }) as HTMLElement;

describe('nearBottom', () => {
  it('counts a box at its end, or within a line of it, as at the bottom', () => {
    expect(nearBottom(box(3000, 2700, 300))).toBe(true);
    expect(nearBottom(box(3000, 2670, 300))).toBe(true);
  });

  it('counts a box the reader scrolled up as not at the bottom', () => {
    expect(nearBottom(box(3000, 1750, 300))).toBe(false);
  });

  // A screen under a hidden page reads all zeros: it stays pinned, so it goes to its end when shown.
  it('counts a hidden box as at the bottom', () => {
    expect(nearBottom(box(0, 0, 0))).toBe(true);
  });
});

describe('followsEnd', () => {
  it('lets go when the reader scrolls up', () => {
    expect(followsEnd(true, box(3000, 2000, 300), 2700)).toBe(false);
  });

  it('follows again when the reader scrolls down to the end', () => {
    expect(followsEnd(false, box(3000, 2700, 300), 2000)).toBe(true);
  });

  it('stays let go when shorter content moves the log up to its new end', () => {
    expect(followsEnd(false, box(2200, 1900, 300), 2000)).toBe(false);
  });
});

const entry = (isIntersecting: boolean, bottom: number) =>
  ({ isIntersecting, boundingClientRect: { bottom } as DOMRectReadOnly });

describe('fillReachesEnd', () => {
  it('does not re-pin for a fill up in the margin above the log', () => {
    expect(fillReachesEnd([entry(true, 50)], 100)).toBe(false);
  });

  it('re-pins for a fill in the visible log', () => {
    expect(fillReachesEnd([entry(true, 300)], 100)).toBe(true);
  });

  it('does not re-pin for an entry that stopped intersecting', () => {
    expect(fillReachesEnd([entry(false, 300)], 100)).toBe(false);
  });
});
