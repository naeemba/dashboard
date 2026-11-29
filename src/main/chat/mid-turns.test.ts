import { describe, expect, it } from 'vitest';
import { midTurns } from './mid-turns';

describe('midTurns', () => {
  it('holds a session this app started from the prompt until it says idle', () => {
    const turns = midTurns();
    turns.started(1, undefined);
    turns.sent(1);
    expect(turns.has(1)).toBe(true);
    turns.stateChanged(1, true);
    turns.resulted(1);
    expect(turns.has(1)).toBe(true);
    turns.stateChanged(1, false);
    expect(turns.has(1)).toBe(false);
  });

  it('never holds a kept session that has not reported a state, and clears one taken back busy at its result', () => {
    const turns = midTurns();
    turns.started(1, { busy: false });
    turns.sent(1);
    expect(turns.has(1)).toBe(false);
    turns.started(2, { busy: true });
    expect(turns.has(2)).toBe(true);
    turns.resulted(2);
    expect(turns.has(2)).toBe(false);
  });

  it('holds a kept session once it reports its turns', () => {
    const turns = midTurns();
    turns.started(1, { busy: false });
    turns.stateChanged(1, false);
    turns.sent(1);
    expect(turns.has(1)).toBe(true);
  });

  it('keeps the next session mid-turn when the one the app stopped ends after it started', () => {
    const turns = midTurns();
    turns.started(1, undefined);
    turns.sent(1);
    turns.stopped(1);
    expect(turns.has(1)).toBe(false);
    turns.started(1, undefined);
    turns.sent(1);
    turns.ended(1, true);
    expect(turns.has(1)).toBe(true);
    turns.ended(1, false);
    expect(turns.has(1)).toBe(false);
  });
});
