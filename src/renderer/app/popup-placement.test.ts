import { describe, expect, it } from 'vitest';
import { placePopup, POPUP_GAP, roomierSide } from './popup-placement';

const window = { width: 1000, height: 800 };

describe('placePopup', () => {
  it('opens above an anchor on the right, lined up with its right edge', () => {
    expect(placePopup({ left: 800, right: 900, top: 780, bottom: 796 }, window, 300, 'above')).toEqual({ top: null, bottom: 20 + POPUP_GAP, left: null, right: 100, maxHeight: 780 - 2 * POPUP_GAP });
  });

  it('opens above an anchor on the left, lined up with its left edge', () => {
    expect(placePopup({ left: 120, right: 200, top: 780, bottom: 796 }, window, 300, 'above')).toMatchObject({ left: 120, right: null });
  });

  it('keeps a gap from the window edge for an anchor that touches it', () => {
    expect(placePopup({ left: 0, right: 50, top: 780, bottom: 796 }, window, 300, 'above').left).toBe(POPUP_GAP);
    expect(placePopup({ left: 950, right: 1000, top: 780, bottom: 796 }, window, 300, 'above').right).toBe(POPUP_GAP);
  });

  it('slides a popup wider than the room on its side back until it fits', () => {
    expect(placePopup({ left: 400, right: 490, top: 780, bottom: 796 }, window, 680, 'above').left).toBe(1000 - 680 - POPUP_GAP);
    expect(placePopup({ left: 510, right: 600, top: 780, bottom: 796 }, window, 680, 'above').right).toBe(1000 - 680 - POPUP_GAP);
  });

  it('opens below an anchor high on the screen, as tall as the room under it', () => {
    expect(placePopup({ left: 120, right: 200, top: 100, bottom: 120 }, window, 260, 'below'))
      .toEqual({ top: 120 + POPUP_GAP, bottom: null, left: 120, right: null, maxHeight: 680 - 2 * POPUP_GAP });
  });
});

describe('roomierSide', () => {
  it('opens below in the top half of the window and above in the bottom half', () => {
    expect(roomierSide({ top: 100, bottom: 132 }, 800)).toBe('below');
    expect(roomierSide({ top: 700, bottom: 732 }, 800)).toBe('above');
  });
});
