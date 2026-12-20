import { describe, expect, it } from 'vitest';
import { walkStep } from './board-detail';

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
