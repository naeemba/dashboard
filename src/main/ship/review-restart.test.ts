import { describe, expect, it } from 'vitest';
import { restartChoice } from './review-restart';

describe('restartChoice', () => {
  it('leaves a review whose loop finished alone, restarted or not', () => {
    expect(restartChoice('finished', false)).toBe('nothing');
    expect(restartChoice('finished', true)).toBe('nothing');
  });

  it('restarts at re-review once the loop posted threads, and from the start before', () => {
    expect(restartChoice('threads', false)).toBe('rereview');
    expect(restartChoice('none', false)).toBe('review');
    expect(restartChoice(null, false)).toBe('review');
  });

  it('stops at the second death', () => {
    expect(restartChoice('threads', true)).toBe('stop');
    expect(restartChoice(null, true)).toBe('stop');
  });
});
