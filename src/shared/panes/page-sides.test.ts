import { describe, expect, it } from 'vitest';
import { MODES } from '../keys/modes';
import { clampSplit, sideWithKeyboard, splitAt, standsBesideMain, stepSplit } from './page-sides';

describe('the line between main and the view', () => {
  it('reads the pointer as a share of the room, kept off either edge', () => {
    expect(splitAt(400, 100, 1000)).toBe(0.3);
    expect(splitAt(100, 100, 1000)).toBe(0.2);
    expect(splitAt(1100, 100, 1000)).toBe(0.8);
  });

  it('answers the even split for a page not drawn yet', () => {
    expect(splitAt(10, 0, 0)).toBe(0.5);
  });

  it('keeps a split off the edges', () => {
    expect(clampSplit(0.05)).toBe(0.2);
    expect(clampSplit(0.95)).toBe(0.8);
    expect(clampSplit(0.35)).toBe(0.35);
  });

  it('steps by the keys and stops at the edges', () => {
    expect(stepSplit(0.5, 1)).toBeCloseTo(0.55);
    expect(stepSplit(0.5, -1)).toBeCloseTo(0.45);
    expect(stepSplit(0.8, 1)).toBe(0.8);
    expect(stepSplit(0.2, -1)).toBe(0.2);
  });
});

describe('the sides of a page', () => {
  it('has main beside the terminals only', () => {
    expect(MODES.filter(standsBesideMain)).toEqual(['terminals']);
  });

  it('gives main the keyboard on the terminals, when it was the last to have it', () => {
    expect(sideWithKeyboard('terminals', 0, true)).toBe('main');
    expect(sideWithKeyboard('terminals', 2, true)).toBe('view');
  });

  it('gives it to the view where main is not shown, or the page has none', () => {
    expect(sideWithKeyboard('board', 0, true)).toBe('view');
    expect(sideWithKeyboard('terminals', 0, false)).toBe('view');
  });
});
