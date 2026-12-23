import { describe, expect, it } from 'vitest';
import { isDrag } from './is-drag';

describe('isDrag', () => {
  it('takes a hand moving a little in a click for no drag, and a move either way for one', () => {
    expect(isDrag({ x: 100, y: 50 }, { x: 102, y: 48 })).toBe(false);
    expect(isDrag({ x: 100, y: 50 }, { x: 80, y: 50 })).toBe(true);
    expect(isDrag({ x: 100, y: 50 }, { x: 100, y: 70 })).toBe(true);
  });
});
