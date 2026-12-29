import { describe, expect, it } from 'vitest';
import { columnIcon, titleWithKey } from './icons';

describe('titleWithKey', () => {
  it('names the key that does the same, and only the words when no key does', () => {
    expect(titleWithKey('Board', 'Ctrl+B')).toBe('Board (Ctrl+B)');
    expect(titleWithKey('Board', null)).toBe('Board');
  });
});

describe('columnIcon', () => {
  it('knows the shipped columns whatever their case', () => {
    expect(columnIcon('Todo')).toBe('todo');
    expect(columnIcon(' REVIEW ')).toBe('review');
  });

  it('gives a column it does not know the plain board icon', () => {
    expect(columnIcon('Icebox')).toBe('board');
  });
});
