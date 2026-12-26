import { describe, expect, it } from 'vitest';
import {
  arrange, clampSplit, drawnWeights, edgeStuck, evenLayout, keepOpen, keptOrder, moveTo, openBelow, parseLayout, resizeLayout, resizePair,
  resizePartner, splitAt, stepOrder, weightOf, withWeights,
} from './pane-arrangement';
import type { PaneLayout } from './pane-arrangement';

describe('splitAt', () => {
  it('reads the pointer as a share of the view, kept off either edge', () => {
    expect(splitAt(400, 100, 1000)).toBe(0.3);
    expect(splitAt(100, 100, 1000)).toBe(0.2);
    expect(splitAt(1100, 100, 1000)).toBe(0.8);
  });

  it('answers the even split for a view not drawn yet', () => {
    expect(splitAt(10, 0, 0)).toBe(0.5);
  });
});

describe('arrange', () => {
  it('keeps the saved order and puts the rest at the bottom by number', () => {
    expect(arrange([1, 2, 3, 5], [3, 1])).toEqual([3, 1, 2, 5]);
    expect(arrange([5, 2], [])).toEqual([2, 5]);
  });

  it('drops a closed worker and a repeated one', () => {
    expect(arrange([1, 3], [2, 3, 3, 1])).toEqual([3, 1]);
  });
});

describe('moveTo', () => {
  const order = [1, 2, 3, 4];

  it('puts a worker dragged down above the row it was let go on', () => {
    expect(moveTo(order, 1, 3)).toEqual([2, 3, 1, 4]);
    expect(moveTo(order, 1, 4)).toEqual([2, 3, 4, 1]);
  });

  it('puts a worker dragged up above the row it was let go on', () => {
    expect(moveTo(order, 4, 0)).toEqual([4, 1, 2, 3]);
  });

  it('leaves the order alone for a drop on itself or a worker it does not have', () => {
    expect(moveTo(order, 2, 1)).toEqual(order);
    expect(moveTo(order, 2, 2)).toEqual(order);
    expect(moveTo(order, 9, 0)).toEqual(order);
  });
});

describe('stepOrder', () => {
  it('moves one place and stops at the ends', () => {
    expect(stepOrder([1, 2, 3], 1, 1)).toEqual([2, 1, 3]);
    expect(stepOrder([1, 2, 3], 3, -1)).toEqual([1, 3, 2]);
    expect(stepOrder([1, 2, 3], 3, 1)).toEqual([1, 2, 3]);
    expect(stepOrder([1, 2, 3], 1, -1)).toEqual([1, 2, 3]);
  });
});

describe('resizePartner', () => {
  const folded = (index: number) => index === 2;

  it('trades with the next open worker below, past a folded one', () => {
    expect(resizePartner([1, 2, 3], folded, 1)).toBe(3);
  });

  it('trades with the nearest open worker above from the bottom of the list', () => {
    expect(resizePartner([1, 2, 3], folded, 3)).toBe(1);
    expect(resizePartner([1, 2, 3], () => false, 3)).toBe(2);
  });

  it('has nobody to trade with alone', () => {
    expect(resizePartner([1, 2], folded, 1)).toBeUndefined();
    expect(resizePartner([1], folded, 4)).toBeUndefined();
  });
});

describe('openBelow', () => {
  it('is the next open worker below, never one above', () => {
    expect(openBelow([1, 2, 3], (index) => index === 2, 1)).toBe(3);
    expect(openBelow([1, 2, 3], (index) => index === 3, 2)).toBeUndefined();
    expect(openBelow([1, 2], () => false, 9)).toBeUndefined();
  });
});

describe('keptOrder', () => {
  it('keeps a number not drawn now where it was, so two panes rebuilt in one sync come back in place', () => {
    expect(keptOrder([2, 1], [])).toEqual([2, 1]);
    expect(keptOrder([2, 1], [1])).toEqual([2, 1]);
    expect(keptOrder([2, 1], [2, 1])).toEqual([2, 1]);
  });

  it('puts a new worker last and drops a repeat', () => {
    expect(keptOrder([3, 1, 3], [3, 1, 4])).toEqual([3, 1, 4]);
  });
});

describe('keepOpen', () => {
  it('drops the place and height of a worker that is not open, and keeps the split', () => {
    const layout = { split: 0.3, order: [2, 1], weights: [null, 1.5, 0.25] };
    expect(keepOpen(layout, [1, 2]).order).toEqual([2, 1]);
    expect(keepOpen(layout, [1])).toEqual({ split: 0.3, order: [1], weights: [null, 1, null] });
    expect(keepOpen(layout, [])).toEqual({ split: 0.3, order: [], weights: [null, null, null] });
  });

  it('scales the open workers to add up to their count, so two left at a quarter can still be resized', () => {
    const kept = keepOpen({ ...evenLayout(), weights: [null, 0.25, 0.25, 2.5] }, [1, 2]);
    expect(kept.weights).toEqual([null, 1, 1, null]);
    expect(resizeLayout(kept, [1, 2], () => false, 1, 1)?.weights).toEqual([null, 1.25, 0.75, null]);
  });
});

describe('drawnWeights', () => {
  it('lets a worker left open alone fill the list', () => {
    const layout = { ...evenLayout(), weights: [null, 0.5, 1.5] };
    expect(drawnWeights(layout, [1, 2], (index) => index === 2)).toEqual([1, 1.5]);
    expect(drawnWeights(layout, [1], () => false)).toEqual([1]);
  });

  it('keeps the open workers in proportion', () => {
    expect(drawnWeights({ ...evenLayout(), weights: [null, 0.5, 1.5] }, [2, 1], () => false)).toEqual([1.5, 0.5]);
    const [first, second] = drawnWeights({ ...evenLayout(), weights: [null, 0.25, 0.5] }, [1, 2], () => false);
    expect(first).toBeCloseTo(2 / 3);
    expect(second).toBeCloseTo(4 / 3);
  });
});

describe('withWeights', () => {
  it('sets the weights by number and pads a new number with the even share', () => {
    expect(withWeights([null, 2], [[3, 0.5], [1, 1.5]])).toEqual([null, 1.5, null, 0.5]);
  });
});

describe('resizeLayout', () => {
  const layout = evenLayout();

  it('moves the split for main, kept off the edges', () => {
    const wider = resizeLayout(layout, [1, 2], () => false, 0, 1)?.split ?? 0;
    expect(wider).toBeGreaterThan(layout.split);
    expect(resizeLayout(layout, [1, 2], () => false, 0, -1)?.split).toBeLessThan(layout.split);
    expect(resizeLayout({ ...layout, split: 0.8 }, [1, 2], () => false, 0, 1)?.split).toBe(0.8);
  });

  it('clamps in drawn units beside a folded worker', () => {
    const weights = resizeLayout({ ...evenLayout(), weights: [null, 0.625, 0.625, 1.75] }, [1, 2, 3], (index) => index === 3, 1, -1)?.weights;
    expect(weights?.[1]).toBeCloseTo(0.5);
    expect(weights?.[2]).toBeCloseTo(0.75);
    expect(resizeLayout({ ...evenLayout(), weights: [null, 0.125, 0.875, 2] }, [1, 2, 3], (index) => index === 3, 1, -1)?.weights)
      .toEqual([null, 0.125, 0.875, 2]);
  });

  it('trades a worker\'s height with its partner, and nobody to trade with is no change', () => {
    expect(resizeLayout(layout, [1, 2], () => false, 2, -1)?.weights).toEqual([null, 1.25, 0.75]);
    expect(resizeLayout(layout, [1], () => false, 1, 1)).toBeUndefined();
  });
});

describe('resizePair', () => {
  it('moves height between the two and keeps their sum', () => {
    expect(resizePair(1, 1, 0.5)).toEqual([1.5, 0.5]);
  });

  it('never squeezes either below half', () => {
    expect(resizePair(1, 1, 5)).toEqual([1.5, 0.5]);
    expect(resizePair(1, 1, -5)).toEqual([0.5, 1.5]);
  });

  // A close can leave one under the floor (keepOpen): a move the other way must not raise it there.
  it('never moves a weight under the floor the wrong way', () => {
    expect(resizePair(1.875, 0.125, 0.25)).toEqual([1.875, 0.125]);
    expect(resizePair(0.125, 1.875, -0.25)).toEqual([0.125, 1.875]);
    expect(resizePair(0.125, 1.875, 0.25)).toEqual([0.375, 1.625]);
  });

  it('never collapses a pair that adds up to under twice the floor', () => {
    expect(resizePair(0.125, 0.125, 0.25)).toEqual([0.125, 0.125]);
    expect(resizePair(0.125, 0.125, -0.25)).toEqual([0.125, 0.125]);
  });
});

describe('edgeStuck', () => {
  it('holds an edge with an open worker below, and no other', () => {
    expect(edgeStuck([1, 2, 3], () => false, 1)).toBe(false);
    expect(edgeStuck([1, 2, 3], (index) => index === 1, 1)).toBe(true);
    expect(edgeStuck([1, 2, 3], (index) => index === 3, 2)).toBe(true);
    expect(edgeStuck([1, 2, 3], () => false, 3)).toBe(true);
  });
});

describe('parseLayout', () => {
  it('reads back what was saved', () => {
    const layout = { split: 0.35, order: [3, 1], weights: [null, 1.5, null, 0.5] };
    expect(parseLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
  });

  it('keeps a weight a close left under the floor', () => {
    const layout = keepOpen({ ...evenLayout(), weights: [null, 2.5, 0.25, 0.25] }, [1, 2]);
    expect(layout.weights[2]).toBeLessThan(0.25);
    expect(parseLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
  });

  // A resize beside a folded worker holds the floor stored too, so opening the fold cannot draw a sliver.
  it('stores no weight under the floor from a resize beside a folded worker', () => {
    const shrink = (layout: PaneLayout | undefined) => layout && resizeLayout(layout, [1, 2, 3], (index) => index === 3, 1, -1);
    const layout = shrink(shrink(shrink({ ...evenLayout(), weights: [null, 0.75, 0.75, 1.5] })));
    expect(layout?.weights[1]).toBe(0.5);
  });

  it('answers the even layout for nothing at all, or a file from before it was saved', () => {
    expect(parseLayout(undefined)).toEqual({ split: 0.5, order: [], weights: [] });
    expect(parseLayout('wide')).toEqual(evenLayout());
  });

  it('drops what is not a sound value, field by field', () => {
    expect(parseLayout({ split: 2, order: [0, 2, 'x', 1.5, -1], weights: [0, 'big', 2, 100, -1] }))
      .toEqual({ split: 0.8, order: [2], weights: [null, null, 2, null, null] });
  });
});

describe('weightOf and clampSplit', () => {
  it('reads a missing weight as the even share', () => {
    expect(weightOf({ ...evenLayout(), weights: [null, 2] }, 1)).toBe(2);
    expect(weightOf({ ...evenLayout(), weights: [null, 2] }, 4)).toBe(1);
  });

  it('keeps a split off the edges', () => {
    expect(clampSplit(0.05)).toBe(0.2);
  });
});
