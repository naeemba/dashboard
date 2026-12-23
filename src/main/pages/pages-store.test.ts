import { lstatSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPages, writePage } from './pages-store';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';

describe('readPages', () => {
  it('is every .md file in tab order, dot files and the rest left out', () => {
    const folder = temporaryFolder('pages-');
    for (const file of ['plan.md', 'general.md', '.draft.md', 'notes.txt']) writeFileSync(join(folder, file), file);
    expect(readPages(folder)).toEqual([{ file: 'general.md', text: 'general.md' }, { file: 'plan.md', text: 'plan.md' }]);
  });

  it('is no page with no folder', () => {
    expect(readPages(join(temporaryFolder('pages-'), 'gone'))).toEqual([]);
  });

  it('throws on any other failure, so the screen keeps its tabs', () => {
    const folder = temporaryFolder('pages-');
    writeFileSync(join(folder, 'file'), '');
    expect(() => readPages(join(folder, 'file'))).toThrow();
    mkdirSync(join(folder, 'folder.md'));
    expect(() => readPages(folder)).toThrow();
  });

  posixModesOnly('skips a file that is listed but gone when read', () => {
    const folder = temporaryFolder('pages-');
    symlinkSync(join(folder, 'nowhere'), join(folder, 'gone.md'));
    writeFileSync(join(folder, 'plan.md'), '# Plan');
    expect(readPages(folder)).toEqual([{ file: 'plan.md', text: '# Plan' }]);
  });
});

describe('writePage', () => {
  posixModesOnly('writes the file a page links to and leaves the link', () => {
    const folder = temporaryFolder('pages-');
    const dotfiles = temporaryFolder('dotfiles-');
    writeFileSync(join(dotfiles, 'general.md'), 'old');
    symlinkSync(join(dotfiles, 'general.md'), join(folder, 'general.md'));
    expect(writePage(folder, 'general.md', 'new')).toBeUndefined();
    expect(readFileSync(join(dotfiles, 'general.md'), 'utf8')).toBe('new');
    expect(lstatSync(join(folder, 'general.md')).isSymbolicLink()).toBe(true);
  });

  posixModesOnly('refuses a link into a folder that is not there', () => {
    const folder = temporaryFolder('pages-');
    symlinkSync(join(folder, 'dotfiles', 'general.md'), join(folder, 'general.md'));
    expect(writePage(folder, 'general.md', 'new')?.refused).toContain('general.md not written: it links to');
  });
});
