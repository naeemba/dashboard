import { describe, expect, it } from 'vitest';
import { treeOrder } from './tree-order';

describe('treeOrder', () => {
  it('puts the README first, then the names case ignored, their numbers in natural order', () => {
    const names = ['file10.md', 'b.md', 'README.md', 'file2.md', 'A.md', 'a1.md'];
    expect(names.toSorted(treeOrder)).toEqual(['README.md', 'A.md', 'a1.md', 'b.md', 'file2.md', 'file10.md']);
  });

  it('reads a readme in any case as the README', () => {
    expect(['a.md', 'readme.md'].toSorted(treeOrder)).toEqual(['readme.md', 'a.md']);
  });
});
