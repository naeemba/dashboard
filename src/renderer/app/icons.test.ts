import { describe, expect, it } from 'vitest';
import { titleWithKey } from './icons';

describe('titleWithKey', () => {
  it('names the key that does the same, and only the words when no key does', () => {
    expect(titleWithKey('Board', 'Ctrl+B')).toBe('Board (Ctrl+B)');
    expect(titleWithKey('Board', null)).toBe('Board');
  });
});
