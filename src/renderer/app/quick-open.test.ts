import { describe, expect, it } from 'vitest';
import { emptyLine, fileRows } from './quick-open';

describe('fileRows', () => {
  it('lists files, not folders, and marks the name and the folder each where they matched', () => {
    const rows = fileRows([{ path: '/p/src', name: 'src', folder: true }, { path: '/p/src/app/page.ts', name: 'src/app/page.ts' }], () => {})('page');
    expect(rows.map((row) => row.name)).toEqual(['page.ts']);
    expect(rows[0].marks).toEqual({ name: [0, 1, 2, 3], detail: [] });
  });
});

describe('emptyLine', () => {
  it('tells a list still coming from a folder with no files from a query nothing matches', () => {
    expect(emptyLine(undefined)).toBe('Listing the files…');
    expect(emptyLine([{ path: '/p/src', name: 'src', folder: true }])).toBe('No files git sees here');
    expect(emptyLine([{ path: '/p/a.ts', name: 'a.ts' }])).toBe('No file matches.');
  });
});
