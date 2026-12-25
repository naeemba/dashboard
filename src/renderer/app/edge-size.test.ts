import { describe, expect, it } from 'vitest';
import { edgeSize } from './edge-size';

const BOUNDS = { start: 380, min: 240, step: 40, maxShare: 0.5 };
const size = edgeSize(BOUNDS);

describe('edgeSize', () => {
  it('starts at its start size with none kept, or anything kept that is not a size', () => {
    for (const stored of [null, '', 'wide', '-20', '0', 'Infinity']) expect(size.kept(stored), String(stored)).toBe(BOUNDS.start);
  });

  it('comes back at the size kept, never under the least', () => {
    expect(size.kept('512.4')).toBe(512);
    expect(size.kept('100')).toBe(BOUNDS.min);
  });

  it('is held between the least and its share of the room', () => {
    expect(size.held(100, 1600)).toBe(BOUNDS.min);
    expect(size.held(500, 1600)).toBe(500);
    expect(size.held(1200, 1600)).toBe(800);
  });

  it('takes only its share of a room too small for the least', () => {
    expect(size.held(300, 400)).toBe(200);
  });

  it('steps from the size drawn, so the smaller key works at once in a smaller window', () => {
    expect(size.stepped(400, 400, 1, 1600)).toBe(400 + BOUNDS.step);
    expect(size.stepped(700, 400, -1, 1600)).toBe(400 - BOUNDS.step);
    expect(size.stepped(BOUNDS.min, BOUNDS.min, -1, 1600)).toBe(BOUNDS.min);
  });

  it('keeps the size kept when the bounds hold a step back, so larger never makes it smaller', () => {
    expect(size.stepped(380, 200, 1, 400)).toBe(380);
    expect(size.stepped(900, 800, 1, 1600)).toBe(900);
    expect(size.stepped(700, 500, 1, 1001)).toBe(700);
  });

  it('is drawn never past its share', () => {
    expect(size.style(420)).toBe('min(420px, 50%)');
  });
});
