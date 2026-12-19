import { describe, expect, it } from 'vitest';
import { rankFiles } from './file-match';

const paths = (query: string, files: string[]): string[] => rankFiles(files, (path) => path, query, 50).map((match) => match.item);

describe('rankFiles', () => {
  it('lists the first ones as given when nothing is typed', () => {
    expect(rankFiles(['b.ts', 'a/c.ts', 'd.ts'], (path) => path, '  ', 2)).toEqual([
      { item: 'b.ts', name: 'b.ts', folder: '', nameMarks: [], folderMarks: [] },
      { item: 'a/c.ts', name: 'c.ts', folder: 'a', nameMarks: [], folderMarks: [] },
    ]);
  });

  it('keeps only the files holding every letter in order, case and spaces aside', () => {
    expect(paths('R T', ['src/renderer.ts', 'README.md', 'tr.md'])).toEqual(['src/renderer.ts']);
  });

  it('puts a match in the name before one that needs the folder', () => {
    expect(paths('page', ['app/pager-setup/index.ts', 'src/app/page.ts'])).toEqual(['src/app/page.ts', 'app/pager-setup/index.ts']);
  });

  it('puts the tighter match first, then the shorter path', () => {
    expect(paths('pt', ['p-x-x-t.md', 'a/pt.md', 'pt.md'])).toEqual(['pt.md', 'a/pt.md', 'p-x-x-t.md']);
  });

  it('marks the tightest letters, in the name and in the folder', () => {
    expect(rankFiles(['tests/setup.ts'], (path) => path, 'ts', 1)[0]).toMatchObject({ nameMarks: [6, 7], folderMarks: [] });
    expect(rankFiles(['src/app/page.ts'], (path) => path, 'apppa', 1)[0]).toMatchObject({ name: 'page.ts', folder: 'src/app', nameMarks: [0, 1], folderMarks: [4, 5, 6] });
  });

  it('stops at the limit', () => {
    expect(paths('a', ['a1', 'a2', 'a3']).length).toBe(3);
    expect(rankFiles(['a1', 'a2', 'a3'], (path) => path, 'a', 2)).toHaveLength(2);
  });
});
