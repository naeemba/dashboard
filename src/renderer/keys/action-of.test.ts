import { describe, expect, it } from 'vitest';
import { isActionOf } from './action-of';

describe('isActionOf', () => {
  it('takes a kind with the prefix and a hyphen, and no other', () => {
    expect(isActionOf({ kind: 'log-open' }, 'log')).toBe(true);
    expect(isActionOf({ kind: 'project-close' }, 'log')).toBe(false);
    expect(isActionOf({ kind: 'log-open' }, 'lo')).toBe(false);
  });
});
