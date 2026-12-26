import { describe, expect, it } from 'vitest';
import { NOWHERE, pastEdge, startOnScreen, walkStep } from './board-detail';

const keys = ['field:Branch', 'notes:link:0', 'child:a', 'child:b'];

describe('walkStep', () => {
  it('starts on the first row on screen, then walks one at a time', () => {
    expect(walkStep(keys, null, -1, 1, 0)).toBe(0);
    expect(walkStep(keys, 'notes:link:0', 1, 1, 0)).toBe(2);
    expect(walkStep(keys, 'notes:link:0', 1, -1, 0)).toBe(0);
  });

  // Opened at the comments, or paged down a long note: the first arrow stays where you are reading.
  it('starts where the dialog is scrolled to, and scrolls when no row is left that way', () => {
    expect(walkStep(keys, null, -1, 1, 2)).toBe(2);
    expect(walkStep(keys, null, -1, -1, 1)).toBe(1);
    expect(walkStep(keys, null, -1, 1, -1)).toBeNull();
    expect(walkStep(keys, null, -1, -1, -1)).toBeNull();
  });

  // The key falls through to the dialog, which scrolls the rest of a long note into view.
  it('has nowhere to go past either end, or with no rows', () => {
    expect(walkStep(keys, 'child:b', 3, 1, 0)).toBeNull();
    expect(walkStep(keys, 'field:Branch', 0, -1, 0)).toBeNull();
    expect(walkStep([], null, -1, 1, -1)).toBeNull();
  });

  // A write removed the subtask you were on: the arrows carry on from where it was, not the top.
  it('walks on from where a removed row was', () => {
    expect(walkStep(['field:Branch', 'notes:link:0', 'child:b'], 'child:a', 2, -1, 0)).toBe(1);
    expect(walkStep(['field:Branch', 'notes:link:0', 'child:b'], 'child:a', 2, 1, 0)).toBe(2);
  });
});

describe('startOnScreen', () => {
  const rows = [{ top: -50, bottom: -10 }, { top: 100, bottom: 140 }, { top: 900, bottom: 940 }];

  // Up halfway down a long note stays on the row in view, never jumps to the one below it.
  it('starts on the row in view, whichever way the arrow goes', () => {
    expect(startOnScreen(rows, 0, 500, 1)).toBe(1);
    expect(startOnScreen(rows, 0, 500, -1)).toBe(1);
  });

  // Paged into a long note with no link in view: each arrow takes the nearest row its own way.
  it('starts past the window in the arrow\'s direction when no row is in view', () => {
    expect(startOnScreen(rows, 200, 500, 1)).toBe(2);
    expect(startOnScreen(rows, 200, 500, -1)).toBe(1);
  });

  it('finds nothing up when every row is below the window', () => {
    expect(startOnScreen(rows.slice(2), 0, 500, -1)).toBe(-1);
  });
});

describe('NOWHERE', () => {
  // Opened at the comments in the v3 look, with the fields in sight beside them.
  it('never starts the arrows on a row beside what scrolls', () => {
    const rows = [{ top: -90, bottom: -50 }, NOWHERE, { top: 100, bottom: 140 }, NOWHERE];
    expect(startOnScreen(rows, 0, 500, 1)).toBe(2);
    expect(startOnScreen(rows, 0, 500, -1)).toBe(2);
  });
});

describe('pastEdge', () => {
  it('scrolls toward a row below on Down and above on Up, until any of it shows', () => {
    expect(pastEdge({ top: 500, bottom: 540 }, 0, 500, 1)).toBe(true);
    expect(pastEdge({ top: 480, bottom: 520 }, 0, 500, 1)).toBe(false);
    expect(pastEdge({ top: -40, bottom: 0 }, 0, 500, -1)).toBe(true);
    expect(pastEdge({ top: -40, bottom: 10 }, 0, 500, -1)).toBe(false);
  });

  // Paged away from the lit row: the next one is behind you, and scrolling on would never reach it.
  it('does not scroll away from a row behind the arrow', () => {
    expect(pastEdge({ top: -90, bottom: -50 }, 0, 500, 1)).toBe(false);
    expect(pastEdge({ top: 900, bottom: 940 }, 0, 500, -1)).toBe(false);
  });
});
