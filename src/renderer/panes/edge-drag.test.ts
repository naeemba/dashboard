import { describe, expect, it } from 'vitest';
import { cancelledEdgeDrag, edgeDragWeights, startEdgeDrag } from './edge-drag';
import { evenLayout, keepOpen } from '../../shared/panes/pane-arrangement';

describe('edge drag', () => {
  // Two workers 200px tall together, each an even share: 100px a weight.
  const layout = { ...evenLayout(), weights: [null, 1, 1] };
  const drag = startEdgeDrag(layout, 1, 2, 500, 200, 1);

  it('reads the pointer as weight traded between the pair', () => {
    expect(drag.pixelsPerWeight).toBe(100);
    expect(edgeDragWeights(drag, layout, 550, 1)).toEqual([null, 1.5, 0.5]);
    expect(edgeDragWeights(drag, layout, 900, 1)).toEqual([null, 1.5, 0.5]);
  });

  it('puts the start weights back when given up', () => {
    layout.weights = edgeDragWeights(drag, layout, 550, 1) ?? [];
    expect(cancelledEdgeDrag(drag, layout)).toEqual([null, 1, 1]);
  });

  // A close and an open with the same number rescale every weight on a new layout: the drag's old pair
  // would no longer fit it.
  it('holds no longer once the page has another layout', () => {
    const rescaled = keepOpen(keepOpen(layout, [1]), [1, 2]);
    expect(edgeDragWeights(drag, rescaled, 550, 1)).toBeUndefined();
    expect(cancelledEdgeDrag(drag, rescaled)).toBeUndefined();
  });
});
