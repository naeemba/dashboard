import { describe, expect, it } from 'vitest';
import type { ChangedFile } from '../../shared/drawer/changes';
import { codeFile, neighborFile, panelEmpty, panelFiles, panelHighlight, panelListKey, panelRowKey, panelRows, scrollToKeep } from './diff-panel-rows';
import type { BranchView } from './explorer-changes';

const file = (name: string): ChangedFile => ({ name, status: 'modified', added: 2, removed: 1 });
const changes = { branch: 'fix', base: 'origin/main', files: [file('src/b.ts'), file('src/a.ts'), file('new.ts')] };
const view: BranchView = { root: '/w', changes, pull: null, comments: [], only: false, folded: new Set(), code: true };
const keys = (split = false, over: Partial<BranchView> = {}): string[] => panelRows({ ...view, ...over }, split).map(panelRowKey);

describe('panelRows', () => {
  it('leads with the branch, how the diffs are drawn and VS Code, then the files by name', () => {
    expect(keys()).toEqual(['place', 'split', 'code', 'file:new.ts', 'file:src/a.ts', 'file:src/b.ts']);
  });

  it('offers sending only while a comment waits', () => {
    const comments = [{ id: 'c', root: '/w', branch: 'fix', name: 'new.ts', side: 'after' as const, from: 1, to: 1, quote: ['+a'], text: 'why?' }];
    expect(keys(false, { comments })).toContain('send');
  });

  it('names the layout it turns to, and says the one drawn now', () => {
    const row = (split: boolean) => panelRows(view, split).find(({ kind }) => kind === 'split');
    expect(row(false)).toMatchObject({ name: 'Show old and new side by side', detail: 'unified' });
    expect(row(true)).toMatchObject({ name: 'Show one column', detail: 'split' });
  });

  it('has no file before the changes are read', () => {
    expect(keys(false, { changes: null, code: false })).toEqual([]);
  });
});

describe('panelHighlight', () => {
  it('stays on its row, and starts on the first file, or the top with none', () => {
    const rows = panelRows(view, false);
    expect(panelHighlight(rows, 'file:src/b.ts')).toBe(5);
    expect(panelHighlight(rows, '')).toBe(3);
    expect(panelHighlight(rows, 'file:gone.ts')).toBe(3);
    expect(panelHighlight(panelRows({ ...view, changes: { ...changes, files: [] } }, false), '')).toBe(0);
  });
});

describe('panelEmpty', () => {
  it('says why there is no diff', () => {
    expect(panelEmpty(null, false)).toBe('Reading what the branch changed');
    expect(panelEmpty(null, true)).toContain('does not track');
    expect(panelEmpty({ ...changes, files: [] }, true)).toBe('Nothing changed on fix against origin/main');
    expect(panelEmpty({ ...changes, branch: '', files: [] }, true)).toBe('Nothing changed on this commit against origin/main');
    expect(panelEmpty(changes, true)).toBeNull();
  });
});

describe('neighborFile', () => {
  it('is the next or previous in the list, and none past either end', () => {
    const files = panelFiles(changes);
    expect([neighborFile(files, 'new.ts', 1), neighborFile(files, 'src/b.ts', -1)]).toEqual(['src/a.ts', 'src/a.ts']);
    expect([neighborFile(files, 'src/b.ts', 1), neighborFile(files, 'new.ts', -1), neighborFile(files, 'gone.ts', 1)]).toEqual([undefined, undefined, undefined]);
  });
});

describe('codeFile', () => {
  it('is the diff\'s file at its line, else the row\'s, else none', () => {
    const row = { kind: 'file' as const, file: file('new.ts') };
    expect(codeFile({ name: 'src/a.ts', line: 7 }, row)).toEqual({ name: 'src/a.ts', line: 7 });
    expect(codeFile(undefined, row)).toEqual({ name: 'new.ts', line: null });
    expect(codeFile(undefined, panelRows(view, false)[0])).toEqual({ name: null, line: null });
    expect(codeFile(undefined, undefined)).toEqual({ name: null, line: null });
  });
});

describe('scrollToKeep', () => {
  it('keeps the share of the file scrolled past, and the place of one that starts lower down', () => {
    expect(scrollToKeep(100, { top: -100, height: 400 }, { top: 50, height: 200 })).toBe(50);
    expect(scrollToKeep(100, { top: 160, height: 400 }, { top: 200, height: 200 })).toBe(40);
    expect(scrollToKeep(100, { top: 100, height: 400 }, { top: 100, height: 200 })).toBe(0);
  });
});

describe('the list\'s keys', () => {
  it('answers each by name, a capital from Caps Lock included', () => {
    expect(['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'T', 's', 'Escape', 'x'].map(panelListKey)).toEqual([
      'next', 'previous', 'act', 'diff', 'split', 'send', 'leave', 'ignore',
    ]);
  });
});
