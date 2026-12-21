import { describe, expect, it } from 'vitest';
import { sessionState } from './session-state';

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
