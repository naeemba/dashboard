import { describe, expect, it } from 'vitest';
import { DRAWER_WIDTH, drawerWidthStyle, heldDrawerWidth, keptDrawerWidth, steppedDrawerWidth } from './drawer-width';

describe('the drawer width', () => {
  it('starts at its start width with none kept, or anything kept that is not a width', () => {
    for (const stored of [null, '', 'wide', '-20', '0', 'Infinity']) expect(keptDrawerWidth(stored), String(stored)).toBe(DRAWER_WIDTH.start);
  });

  it('comes back at the width kept, never under the least', () => {
    expect(keptDrawerWidth('512.4')).toBe(512);
    expect(keptDrawerWidth('100')).toBe(DRAWER_WIDTH.min);
  });

  it('is held between the least and half the page', () => {
    expect(heldDrawerWidth(100, 1600)).toBe(DRAWER_WIDTH.min);
    expect(heldDrawerWidth(500, 1600)).toBe(500);
    expect(heldDrawerWidth(1200, 1600)).toBe(800);
  });

  it('gives the page its share on a page too narrow for the least', () => {
    expect(heldDrawerWidth(300, 400)).toBe(200);
  });

  it('steps from the width drawn, so the narrower key works at once on a narrower window', () => {
    expect(steppedDrawerWidth(400, 400, 1, 1600)).toBe(400 + DRAWER_WIDTH.step);
    expect(steppedDrawerWidth(700, 400, -1, 1600)).toBe(400 - DRAWER_WIDTH.step);
    expect(steppedDrawerWidth(DRAWER_WIDTH.min, DRAWER_WIDTH.min, -1, 1600)).toBe(DRAWER_WIDTH.min);
  });

  it('keeps the width kept when the bounds hold a step back, so wider never makes it narrower', () => {
    expect(steppedDrawerWidth(380, 200, 1, 400)).toBe(380);
    expect(steppedDrawerWidth(900, 800, 1, 1600)).toBe(900);
    expect(steppedDrawerWidth(700, 500, 1, 1001)).toBe(700);
  });

  it('is drawn never past the page share', () => {
    expect(drawerWidthStyle(420)).toBe('min(420px, 50%)');
  });
});
