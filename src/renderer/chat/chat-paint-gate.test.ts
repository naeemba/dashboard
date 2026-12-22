import { describe, expect, it } from 'vitest';
import { createPaintGate } from './chat-paint-gate';

function gate(onScreen: boolean) {
  const state = { onScreen, scheduled: 0 };
  const paints = createPaintGate({ onScreen: () => state.onScreen, schedule: () => { state.scheduled++; } });
  return { state, paints };
}

describe('createPaintGate', () => {
  it('schedules a change on screen at once', () => {
    const { state, paints } = gate(true);
    paints.request();
    expect(state.scheduled).toBe(1);
  });

  // Another project's worker streaming behind the page you type on.
  it('paints nothing off screen, and once on coming back however many changes came', () => {
    const { state, paints } = gate(false);
    paints.request();
    paints.request();
    expect(state.scheduled).toBe(0);
    state.onScreen = true;
    paints.back();
    paints.back();
    expect(state.scheduled).toBe(1);
  });

  it('owes nothing when no change came while away', () => {
    const { state, paints } = gate(true);
    paints.back();
    expect(state.scheduled).toBe(0);
  });

  // Told the log entered the window while its page is still hidden: the debt stays.
  it('keeps what it owes while still off screen', () => {
    const { state, paints } = gate(false);
    paints.request();
    paints.back();
    state.onScreen = true;
    paints.back();
    expect(state.scheduled).toBe(1);
  });
});
