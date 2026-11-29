import { describe, expect, it } from 'vitest';
import { isActionOf } from './action-of';

describe('isActionOf', () => {
  it('takes a kind with the prefix and a hyphen, and no other', () => {
    expect(isActionOf({ kind: 'command-open' }, 'command')).toBe(true);
    expect(isActionOf({ kind: 'project-close' }, 'command')).toBe(false);
    expect(isActionOf({ kind: 'log-open' }, 'lo')).toBe(false);
  });
});
