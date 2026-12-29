import { describe, expect, it } from 'vitest';
import { newColumn } from '../../shared/board/board';
import { columnIcon, titleWithKey } from './icons';

describe('titleWithKey', () => {
  it('names the key that does the same, and only the words when no key does', () => {
    expect(titleWithKey('Board', 'Ctrl+B')).toBe('Board (Ctrl+B)');
    expect(titleWithKey('Board', null)).toBe('Board');
  });
});

describe('columnIcon', () => {
  it('knows the shipped columns whatever their case', () => {
    expect(columnIcon(newColumn('Todo', []))).toBe('todo');
    expect(columnIcon(newColumn(' REVIEW ', []))).toBe('review');
  });

  it('gives a column it does not know the icon of its type', () => {
    expect(columnIcon(newColumn('Building', [], { type: 'in progress' }))).toBe('doing');
    expect(columnIcon(newColumn('Ideas', [], { type: 'not started' }))).toBe('todo');
  });

  it('draws a finished or cancelled column as one, whatever its name', () => {
    expect(columnIcon(newColumn('Shipped', [], { type: 'finished' }))).toBe('done');
    expect(columnIcon(newColumn('Todo', [], { type: 'cancelled' }))).toBe('cancelled');
  });
});
