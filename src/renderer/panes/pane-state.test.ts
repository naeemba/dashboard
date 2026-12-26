import { describe, expect, it } from 'vitest';
import { changeTeller, paneState, type PaneReading } from './pane-state';

const read = (reading: Partial<PaneReading>) => {
  const { dot, word } = paneState({ turn: undefined, worker: undefined, isLimited: false, isRinging: false, ...reading });
  return `${dot}: ${word}`;
};

describe('paneState', () => {
  it('says how a screen\'s own turn stands, with no worker listed for it', () => {
    expect(read({ turn: 'working' })).toBe('working: Working');
    expect(read({ turn: 'ready' })).toBe('done: Ready');
    expect(read({ turn: 'waiting' })).toBe('asking: Needs an answer');
  });

  it('takes the screen\'s word over a roster read before its turn started or ended', () => {
    expect(read({ turn: 'working', worker: 'done' })).toBe('working: Working');
    expect(read({ turn: 'ready', worker: 'working' })).toBe('done: Ready');
    expect(read({ turn: 'ready', worker: 'blocked', isRinging: true })).toBe('done: Ready');
  });

  it('adds what only the roster knows of a screen', () => {
    expect(read({ turn: 'working', worker: 'stalled' })).toBe('working: Working, silent a while');
    expect(read({ turn: 'ready', worker: 'paused' })).toBe('working: Paused on its own work');
    expect(read({ turn: 'ready', worker: 'limited' })).toBe('working: Waiting out the usage limit');
  });

  it('says the usage limit of a pane the roster leaves out or has not caught up on', () => {
    expect(read({ turn: 'ready', isLimited: true })).toBe('working: Waiting out the usage limit');
    expect(read({ worker: 'working', isLimited: true })).toBe('working: Waiting out the usage limit');
    expect(read({ turn: 'waiting', isLimited: true })).toBe('asking: Needs an answer');
  });

  it('reads a terminal worker off the roster, and its bell first', () => {
    expect(read({ worker: 'working' })).toBe('working: Working');
    expect(read({ worker: 'done' })).toBe('done: Done');
    expect(read({ worker: 'blocked' })).toBe('asking: Needs an answer');
    expect(read({ worker: 'working', isRinging: true })).toBe('asking: Needs an answer');
  });

  it('is grey for a plain shell until it rings', () => {
    expect(read({})).toBe('idle: No agent running');
    expect(read({ isRinging: true })).toBe('asking: Needs an answer');
  });
});

describe('changeTeller', () => {
  it('tells the first answer and each change once', () => {
    let turn = 'ready';
    const told: string[] = [];
    const ask = changeTeller(() => turn, () => told.push(turn));
    ask();
    ask();
    turn = 'working';
    ask();
    ask();
    expect(told).toEqual(['ready', 'working']);
  });
});
