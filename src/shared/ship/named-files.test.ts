import { describe, expect, it } from 'vitest';
import { namedFiles } from './named-files';

describe('namedFiles', () => {
  it('names up to five and counts the rest', () => {
    expect(namedFiles(['a', 'b'])).toBe('a, b');
    expect(namedFiles(['a', 'b', 'c', 'd', 'e', 'f', 'g'])).toBe('a, b, c, d, e and 2 more');
  });
});
