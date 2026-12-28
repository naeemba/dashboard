import { describe, expect, it } from 'vitest';
import { MODES } from '../keys/modes';
import { clampSplit, sideWithKeyboard, splitAt, standsBesideMain, stepSplit, workerToLandOn } from './page-sides';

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
  it('has main beside every view of a project, and beside the terminals only on the manager', () => {
    expect(MODES.filter((mode) => standsBesideMain(mode, true))).toEqual(MODES);
    expect(MODES.filter((mode) => standsBesideMain(mode, false))).toEqual(['terminals']);
  });

  it('gives the keyboard on the terminals to the pane last in, main or a worker', () => {
    const terminals = { mode: 'terminals', isProject: true, hasMain: true } as const;
    expect(sideWithKeyboard(terminals, { focused: 0, side: 'view' })).toBe('main');
    expect(sideWithKeyboard(terminals, { focused: 2, side: 'main' })).toBe('view');
  });

  it('gives it on any other view of a project to the side last in, whichever pane was', () => {
    const board = { mode: 'board', isProject: true, hasMain: true } as const;
    expect(sideWithKeyboard(board, { focused: 2, side: 'main' })).toBe('main');
    expect(sideWithKeyboard(board, { focused: 0, side: 'view' })).toBe('view');
  });

  it('gives it to the view where main is not shown, or the page has none', () => {
    const inMain = { focused: 0, side: 'main' } as const;
    expect(sideWithKeyboard({ mode: 'board', isProject: false, hasMain: true }, inMain)).toBe('view');
    expect(sideWithKeyboard({ mode: 'terminals', isProject: true, hasMain: false }, inMain)).toBe('view');
  });
});

describe('workerToLandOn', () => {
  it('is the worker last in, the top one once that has closed, and main with none open', () => {
    expect(workerToLandOn([4, 2, 3], 2)).toBe(2);
    expect(workerToLandOn([4, 3], 2)).toBe(4);
    expect(workerToLandOn([], 2)).toBe(0);
  });
});
