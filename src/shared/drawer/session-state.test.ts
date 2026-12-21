import { describe, expect, it } from 'vitest';
import { SESSION_DOTS, sessionState } from './session-state';

describe('sessionState', () => {
  const statusOf = (pane: string) => (pane === '2:1' ? 'blocked' as const : 'done' as const);

  it('is the roster\'s word for the pane it runs in', () => {
    expect(sessionState(false, '2:1', statusOf)).toBe('blocked');
    expect(sessionState(false, '2:2', statusOf)).toBe('done');
  });

  it('is the Claude screen for main\'s conversation, and closed with no pane', () => {
    expect(sessionState(true, null, statusOf)).toBe('screen');
    expect(sessionState(false, null, statusOf)).toBe('closed');
  });
});

describe('SESSION_DOTS', () => {
  it('colours the ticket\'s four: yellow working, red asking, green done, grey idle or closed', () => {
    expect(SESSION_DOTS.working.dot).toBe('working');
    expect(SESSION_DOTS.paused.dot).toBe('working');
    expect(SESSION_DOTS.blocked.dot).toBe('asking');
    expect(SESSION_DOTS.done.dot).toBe('done');
    expect(SESSION_DOTS.idle.dot).toBe('idle');
    expect(SESSION_DOTS.closed.dot).toBe('idle');
  });

  it('gives every state a word to say beside the colour', () => {
    expect(Object.values(SESSION_DOTS).every(({ word }) => word !== '')).toBe(true);
  });
});
