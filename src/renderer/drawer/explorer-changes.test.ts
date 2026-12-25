import { describe, expect, it } from 'vitest';
import type { ChangedFile, ExplorerPlace } from '../../shared/drawer/changes';
import type { LineComment } from './line-comments';
import { drawerKey, rowKey, rowName, type DrawerRow } from './drawer-rows';
import {
  commentRowText, explorerRows, firstTreeRow, headRows, isHeadRow, isRelisted, openChanged, placeAfterFocus, placeAtOpen, pullAskedFor, rowChange, type BranchView,
} from './explorer-changes';

const file = (name: string, status: ChangedFile['status'] = 'modified', added = 2, removed = 1): ChangedFile => ({ name, status, added, removed });
const comment = (over: Partial<LineComment> = {}): LineComment => ({
  id: 'c1', root: '/w', branch: 'fix', name: 'src/a.ts', side: 'after', from: 4, to: 4, quote: ['+x'], text: 'why?\nreally', ...over,
});
const view = (over: Partial<BranchView> = {}): BranchView => ({
  root: '/w', changes: { branch: 'fix', base: 'origin/main', files: [file('src/a.ts'), file('src/old/gone.ts', 'deleted', 0, 9), file('.env.sample', 'added', 3, 0)] },
  pull: null, comments: [], only: false, folded: new Set(), code: false, ...over,
});
const onDisk = [{ path: '/w/src', name: 'src', folder: true as const }, { path: '/w/src/a.ts', name: 'src/a.ts' }, { path: '/w/b.ts', name: 'b.ts' }];
const SHOWS = { showIgnored: true, showHidden: true };
const names = (rows: readonly DrawerRow[]): (string | undefined)[] => rows.map((row) => (isHeadRow(row) ? `[${row.kind}]` : row.kind === 'comment' ? `"${row.comment.text}"` : rowName(row)));

describe('headRows', () => {
  it('leads with the branch and its totals, then only what there is something to do with', () => {
    expect(headRows(view())).toEqual([
      { kind: 'place', name: 'fix', detail: '+5 −10' },
      { kind: 'only', name: 'Show changed files only', detail: '3 changed files' },
    ]);
  });

  it('adds the pull request with its checks, the comments waiting and VS Code', () => {
    const rows = headRows(view({
      pull: { number: 12, url: 'u', status: 'failed' }, comments: [comment(), comment({ id: 'c2', sent: true }), comment({ id: 'c3', root: '/x' })], only: true, code: true,
    }));
    expect(rows.map((row) => `${row.name} | ${row.detail}`)).toEqual([
      'fix | +5 −10', 'Pull request #12 | ✗ checks failed', 'Show every file | 3 changed files', 'Send to agent | 1 comment', 'Open in VS Code | ',
    ]);
    expect(headRows(view({ pull: { number: 12, url: 'u', status: null } }))[1].detail).toBe('');
  });

  it('names a detached HEAD, and offers a folder git does not track only VS Code', () => {
    expect(headRows(view({ changes: { branch: '', base: 'HEAD', files: [] } }))[0].name).toBe('detached HEAD');
    expect(headRows(view({ changes: null, code: true })).map((row) => row.kind)).toEqual(['code']);
    expect(headRows(view({ changes: null }))).toEqual([]);
  });
});

describe('explorerRows', () => {
  const open = new Set(['src']);

  it('puts a deleted file back in its folder, and a comment under its file', () => {
    const rows = explorerRows(view({ comments: [comment(), comment({ id: 'c0', from: 1, text: 'first' })] }), onDisk, open, '', '/p', null, SHOWS);
    expect(names(rows)).toEqual(['[place]', '[only]', '[send]', 'src', 'src/old', 'src/a.ts', '"first"', '"why?\nreally"', 'b.ts']);
  });

  it('puts a comment whose file has no row over the tree, naming the file, and not one in a closed folder', () => {
    const comments = [comment({ id: 'c2', name: 'src/draft.ts', text: 'gone' }), comment()];
    const closed = explorerRows(view({ comments }), onDisk, new Set(), '', '/p', null, SHOWS);
    expect(names(closed)).toEqual(['[place]', '[only]', '[send]', '"gone"', 'src', 'b.ts']);
    expect(commentRowText(comments[0], true).detail).toBe('src/draft.ts line 4');
    expect(rowName(closed[firstTreeRow(closed)])).toBe('src');
    const hidden = [comment({ name: '.env.sample', text: 'dot' })];
    expect(names(explorerRows(view({ comments: hidden }), [...onDisk, { path: '/w/.env.sample', name: '.env.sample' }], new Set(), '', '/p', null, { showIgnored: true, showHidden: false }))).toContain('"dot"');
    const putBack = [comment({ name: 'b.ts', text: 'as it was' })];
    expect(names(explorerRows(view({ comments: putBack, only: true, folded: new Set(['src']) }), onDisk, new Set(), '', '/p', null, SHOWS)))
      .toEqual(['[place]', '[only]', '[send]', '"as it was"', 'src', '.env.sample']);
  });

  it('leaves a comment out of sight while the folder just opened over its file, or the tree, is not read yet', () => {
    const unread = onDisk.filter(({ name }) => name !== 'src/a.ts');
    const listed = (files: typeof onDisk, read: string[]) => names(explorerRows(view({ comments: [comment({ text: 'here' })] }), files, open, '', '/p', null, SHOWS, new Set(read)));
    expect(listed(unread, [])).toEqual(['[place]', '[only]', '[send]', 'src', 'src/old', 'b.ts']);
    expect(listed([], [])).not.toContain('"here"');
    // Read, and with no row for it all the same: a broken link is one git lists and the tree does not.
    // Alone in its folder, the read answers nothing under it.
    expect(listed([...unread, { path: '/w/src/z.ts', name: 'src/z.ts' }], ['src'])[3]).toBe('"here"');
    expect(listed(unread, ['src'])[3]).toBe('"here"');
  });

  it('is the changed files alone, folders open but the ones closed, with a dot file the settings hide', () => {
    const only = (folded: string[]) => names(explorerRows(view({ only: true, folded: new Set(folded) }), onDisk, new Set(), '', '/p', null, { showIgnored: false, showHidden: false }));
    expect(only([])).toEqual(['[place]', '[only]', 'src', 'src/old', 'src/old/gone.ts', 'src/a.ts', '.env.sample']);
    expect(only(['src/old'])).toEqual(['[place]', '[only]', 'src', 'src/old', 'src/a.ts', '.env.sample']);
  });

  it('filters the whole project with the deleted files, or the changed ones alone', () => {
    expect(names(explorerRows(view(), onDisk, open, 'gone', '/p', onDisk, SHOWS))).toEqual(['src/old/gone.ts']);
    expect(names(explorerRows(view({ only: true }), onDisk, open, 'ts', '/p', onDisk, SHOWS))).not.toContain('b.ts');
    expect(names(explorerRows(view({ changes: null, only: true }), onDisk, open, 'b.ts', '/p', null, SHOWS))).toEqual(['b.ts']);
  });
});

describe('openChanged', () => {
  it('opens every folder on the way to a changed file', () => {
    expect([...openChanged([file('a/b/c.ts'), file('d.ts')], new Set())]).toEqual(['a', 'a/b']);
  });
});

describe('rowChange', () => {
  const rows = explorerRows(view(), onDisk, new Set(['src', 'src/old']), '', '/p', null, SHOWS);
  const change = (name: string) => rowChange(rows.find((row) => rowName(row) === name)!, view().changes);

  it('marks a file by its status and counts, and a folder with a change under it', () => {
    expect(change('src/a.ts')).toEqual({ status: 'modified', letter: 'M', counts: '+2 −1' });
    expect(change('src/old/gone.ts')).toEqual({ status: 'deleted', letter: 'D', counts: '−9' });
    expect(change('src')).toEqual({ status: 'modified', letter: '', counts: '' });
    expect(change('b.ts')).toBeNull();
    expect(rowChange(rows[0], view().changes)).toBeNull();
    expect(rowChange(rows[3], null)).toBeNull();
  });

  it('marks a submodule as the one file git has it as, and not a folder that took a deleted file\'s place', () => {
    const folder: DrawerRow = { kind: 'folder', path: 'vendor/lib', name: 'lib', depth: 1, open: false };
    const changed = (status: ChangedFile['status']) => ({ branch: 'fix', base: 'origin/main', files: [file('vendor/lib', status, 1, 1)] });
    expect(rowChange(folder, changed('modified'))).toEqual({ status: 'modified', letter: 'M', counts: '+1 −1' });
    expect(rowChange(folder, changed('deleted'))).toBeNull();
  });
});

describe('the rows as the keys see them', () => {
  const flags = { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false, isResize: false };
  const row: DrawerRow = { kind: 'comment', comment: comment(), depth: 1 };

  it('keeps a comment by its id and a head row by its kind, and deletes a comment with Delete', () => {
    expect([rowKey(row), rowKey(headRows(view())[0]), rowKey(undefined)]).toEqual(['c1', 'head:place', undefined]);
    expect(drawerKey('Delete', row, flags)).toBe('remove');
    expect(drawerKey('Delete', row, { ...flags, filtering: true })).toBe('ignore');
    expect(commentRowText(comment())).toEqual({ name: 'why?', detail: 'line 4' });
    expect(commentRowText(comment({ sent: true, to: 6 })).detail).toBe('sent · line 4-6');
  });

  it('starts on the first row of the tree', () => {
    expect(firstTreeRow(explorerRows(view(), onDisk, new Set(), '', '/p', null, SHOWS))).toBe(2);
    expect(firstTreeRow(headRows(view()))).toBe(0);
  });
});

describe('where Explorer stands', () => {
  const places: ExplorerPlace[] = [
    { path: '/p', branch: 'main', checkout: true, panes: ['0:1'] }, { path: '/w', branch: 'fix', panes: ['0:2'] }, { path: '/x', branch: 'other', panes: [] },
  ];

  it('opens on the focused worker\'s worktree, else the checkout', () => {
    expect(placeAtOpen(places, '0:2', undefined, '/p', '/p')).toBe('/w');
    expect(placeAtOpen(places, '0:0', undefined, '/p', '/p')).toBe('/p');
  });

  it('opens where it was left for a pane in no worktree, until that folder is removed', () => {
    expect(placeAtOpen(places, '0:0', undefined, '/x', '/p')).toBe('/x');
    expect(placeAtOpen(places, '0:2', undefined, '/x', '/p')).toBe('/w');
    expect(placeAtOpen(places, '0:0', undefined, '/gone', '/p')).toBe('/p');
  });

  it('keeps a pick while the same pane is focused and the folder is there', () => {
    expect(placeAtOpen(places, '0:0', { root: '/x', focused: '0:0' }, '/p', '/p')).toBe('/x');
    expect(placeAtOpen(places, '0:2', { root: '/x', focused: '0:0' }, '/p', '/p')).toBe('/w');
    expect(placeAtOpen(places, '0:0', { root: '/gone', focused: '0:0' }, '/p', '/p')).toBe('/p');
  });

  it('follows a worker focused while open, stays for any other pane, and leaves a folder removed', () => {
    expect(placeAfterFocus(places, '0:2', '/x', '/p')).toBe('/w');
    expect(placeAfterFocus(places, '0:0', '/x', '/p')).toBe('/x');
    expect(placeAfterFocus(places, '0:1', '/x', '/p')).toBe('/x');
    expect(placeAfterFocus(places, '0:0', '/gone', '/p')).toBe('/p');
  });
});

describe('files come and gone', () => {
  const on = (...files: ChangedFile[]) => ({ branch: 'fix', base: 'origin/main', files });

  it('lists a file deleted since the folder was read once', () => {
    const files = ['src/a.ts', 'src/old/gone.ts'].map((name) => ({ name, path: `/w/${name}` }));
    const rows = explorerRows(view(), files, new Set(['src', 'src/old']), '', '/w', null, { showIgnored: true, showHidden: true });
    expect(rows.filter((row) => row.kind === 'file' && row.file.name === 'src/old/gone.ts')).toHaveLength(1);
  });

  it('reads the folders again for a file come or gone, not for one edited or a first read', () => {
    const before = on(file('a.ts'));
    expect(isRelisted(before, on(file('a.ts', 'modified', 9, 9), file('b.ts')))).toBe(false);
    expect(isRelisted(before, on(file('a.ts'), file('new.ts', 'added')))).toBe(true);
    expect(isRelisted(on(file('a.ts', 'deleted')), before)).toBe(true);
    expect([isRelisted(null, before), isRelisted(before, null)]).toEqual([false, false]);
  });
});

describe('pullAskedFor', () => {
  const on = (branch: string, base = 'origin/main') => pullAskedFor({ branch, base, files: [] });

  it('is the branch, one ending in the base\'s name included', () => {
    expect(on('fix')).toBe('fix');
    expect(on('feature/main', 'origin/feature/other')).toBe('feature/main');
    expect(on('main', 'origin/release/main')).toBe('main');
  });

  it('is nothing for the base, a detached HEAD, no remote, or nothing read yet', () => {
    expect([on('main'), on(''), on('fix', 'HEAD'), pullAskedFor(null)]).toEqual([null, null, null, null]);
  });
});
