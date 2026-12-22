import { describe, expect, it } from 'vitest';
import {
  drawerFollows, drawerKey, drawerRows, drawerToggle, fileTree, filterHighlight, isDotted, landedHighlight, refreshDraws, revealedFolders, rowIndexOf, rowKey, rowLook,
  listsSessions, memoryDetail, rowName, sessionDetail, showsNotice, showsRemove, toggledFolders, treeStep, type DrawerRow,
} from './drawer-rows';
import type { ListedSession } from '../../shared/drawer/drawer';

const PROJECT = '/work/dashboard';
const session = (label: string, directory = PROJECT): ListedSession => ({
  id: 'ccaaf965-c864-48db-8044-30bf27d93087', label, directory, card: null, startedAt: 1, lastUsedAt: 1, state: 'closed',
});
const files = [{ path: '/work/dashboard/README.md', name: 'README.md' }, { path: '/x', name: 'docs/decisions.md' }];
const none = new Set<string>();

describe('drawerRows', () => {
  it('lists the files on Explorer, and the sessions then Load more on Sessions', () => {
    const sessions = { rows: [session('dashboard-2')], more: true };
    expect(drawerRows('explorer', files, none, sessions, '', PROJECT).map((row) => row.kind)).toEqual(['folder', 'file']);
    expect(drawerRows('sessions', files, none, sessions, '', PROJECT).map((row) => row.kind)).toEqual(['session', 'more']);
    expect(drawerRows('sessions', files, none, { rows: [], more: false }, '', PROJECT)).toEqual([]);
  });

  it('narrows the sessions to what the filter matches and keeps Load more for searching further back', () => {
    const rows = drawerRows('sessions', files, none, { rows: [session('dashboard-2'), session('drawer work')], more: true }, 'draw', PROJECT);
    expect(rows).toEqual([{ kind: 'session', session: session('drawer work') }, { kind: 'more' }]);
  });

  it('finds a file in a closed folder read before, by its name with its folder beside it, the letters marked', () => {
    const rows = drawerRows('explorer', files, none, { rows: [], more: false }, 'decisions', PROJECT);
    expect(rows).toEqual([{ kind: 'match', match: { item: files[1], name: 'decisions.md', folder: 'docs', nameMarks: [0, 1, 2, 3, 4, 5, 6, 7, 8], folderMarks: [] } }]);
  });

  it('searches the whole project when it is listed, a folder never opened included', () => {
    const whole = [...files, { path: '/w/src/never/opened.ts', name: 'src/never/opened.ts' }];
    const names = drawerRows('explorer', files, none, { rows: [], more: false }, 'opened', PROJECT, whole).map((row) => row.kind === 'match' && row.match.item.name);
    expect(names).toEqual(['src/never/opened.ts']);
  });

  it('never matches an ignored file in a folder read while the whole list is on its way', () => {
    const read = [...files, { path: '/w/out/main.js', name: 'out/main.js', ignored: true as const }];
    expect(drawerRows('explorer', read, none, { rows: [], more: false }, 'main', PROJECT)).toEqual([]);
  });

  it('searches the folders read so far in a folder git cannot list, which answers no files', () => {
    const names = drawerRows('explorer', files, none, { rows: [], more: false }, 'readme', PROJECT, []).map((row) => row.kind === 'match' && row.match.item.name);
    expect(names).toEqual(['README.md']);
  });

  it('ranks a match in the file name above one that needs the folder', () => {
    const twoPages = [{ path: '/w/app/pager-setup/index.ts', name: 'app/pager-setup/index.ts' }, { path: '/w/src/app/page.ts', name: 'src/app/page.ts' }];
    expect(drawerRows('explorer', twoPages, none, { rows: [], more: false }, 'page', PROJECT).map((row) => row.kind === 'match' && row.match.item.name))
      .toEqual(['src/app/page.ts', 'app/pager-setup/index.ts']);
  });
});

describe('drawerToggle', () => {
  it('opens on any key while closed, switches to another tool, and closes on the drawer key or the tool showing', () => {
    expect(drawerToggle(false, 'sessions', 'explorer')).toBe('open');
    expect(drawerToggle(false, 'sessions', null)).toBe('open');
    expect(drawerToggle(true, 'sessions', 'explorer')).toBe('switch');
    expect(drawerToggle(true, 'sessions', 'sessions')).toBe('close');
    expect(drawerToggle(true, 'explorer', null)).toBe('close');
  });
});

describe('fileTree', () => {
  const tree = [
    { path: '/d/README.md', name: 'README.md' },
    { path: '/d/board/README.md', name: 'board/README.md' },
    { path: '/d/board/old/a.md', name: 'board/old/a.md' },
    { path: '/d/board/z.md', name: 'board/z.md' },
    { path: '/d/app/README.md', name: 'app/README.md' },
  ];
  const shape = (rows: DrawerRow[]): string[] => rows.map((row) => (row.kind === 'folder'
    ? `${row.depth}:${row.name}/${row.open ? '-' : '+'}` : row.kind === 'file' ? `${row.depth}:${row.file.name.split('/').pop()}` : row.kind));

  it("lists each level's folders, closed until opened, then its files", () => {
    expect(shape(fileTree(tree, none))).toEqual(['0:app/+', '0:board/+', '0:README.md']);
    expect(shape(fileTree(tree, new Set(['board', 'board/old'])))).toEqual(
      ['0:app/+', '0:board/-', '1:old/-', '2:a.md', '1:README.md', '1:z.md', '0:README.md']);
  });

  it('keeps a folder inside a closed one hidden even when it is open', () => {
    expect(shape(fileTree(tree, new Set(['board/old'])))).toEqual(['0:app/+', '0:board/+', '0:README.md']);
  });

  it('opens and steps in on Right, closes and steps out on Left', () => {
    const closed = fileTree(tree, none);
    expect(treeStep(closed, 1, 'right')).toEqual({ toggle: 'board', highlight: 1 });
    const opened = fileTree(tree, new Set(['board']));
    expect(treeStep(opened, 1, 'right')).toEqual({ toggle: null, highlight: 2 });
    expect(treeStep(opened, 1, 'left')).toEqual({ toggle: 'board', highlight: 1 });
    expect(treeStep(opened, 4, 'left')).toEqual({ toggle: null, highlight: 1 });
    expect(treeStep(opened, 5, 'left')).toEqual({ toggle: null, highlight: 5 });
    expect(treeStep(opened, 5, 'right')).toEqual({ toggle: null, highlight: 5 });
  });

  it("lists a folder entry before anything in it is read, and Right on it open stays put", () => {
    const manager = [{ path: '/h/.claude', name: '.claude', folder: true as const }, { path: '/h/.dashboard', name: '.dashboard', folder: true as const }];
    const rows = fileTree(manager, new Set(['.claude']));
    expect(shape(rows)).toEqual(['0:.claude/-', '0:.dashboard/+']);
    expect(treeStep(rows, 0, 'right')).toEqual({ toggle: null, highlight: 0 });
    const read = [...manager, { path: '/h/.claude/CLAUDE.md', name: '.claude/CLAUDE.md' }, { path: '/h/.claude/rules', name: '.claude/rules', folder: true as const }];
    expect(shape(fileTree(read, new Set(['.claude'])))).toEqual(['0:.claude/-', '1:rules/+', '1:CLAUDE.md', '0:.dashboard/+']);
    expect(drawerRows('explorer', read, none, { rows: [], more: false }, 'claude', '').map((row) => row.kind === 'match' && row.match.item.name)).toEqual(['.claude/CLAUDE.md']);
  });

  it('dims a folder git ignores as its own entry says, and only that one', () => {
    const project = [
      { path: '/p/node_modules', name: 'node_modules', folder: true as const, ignored: true as const },
      { path: '/p/src', name: 'src', folder: true as const },
      { path: '/p/node_modules/x', name: 'node_modules/x', folder: true as const, ignored: true as const },
    ];
    const rows = fileTree(project, new Set(['node_modules']));
    expect(rows.map((row) => row.kind === 'folder' && `${row.path}:${row.ignored === true}`)).toEqual(['node_modules:true', 'node_modules/x:true', 'src:false']);
  });
});

describe('what Explorer shows of ignored and dot files', () => {
  const project = [
    { path: '/p/.github', name: '.github', folder: true as const },
    { path: '/p/.github/ci.yml', name: '.github/ci.yml' },
    { path: '/p/node_modules', name: 'node_modules', folder: true as const, ignored: true as const },
    { path: '/p/node_modules/x.js', name: 'node_modules/x.js', ignored: true as const },
    { path: '/p/.env', name: '.env', ignored: true as const },
    { path: '/p/main.ts', name: 'main.ts' },
  ];
  const open = new Set(['.github', 'node_modules']);
  const listed = (showIgnored: boolean, showHidden: boolean, query = '', whole: typeof project | null = null): string[] =>
    drawerRows('explorer', project, open, { rows: [], more: false }, query, PROJECT, whole, { showIgnored, showHidden })
      .map((row) => rowName(row) ?? row.kind);

  it('lists everything with both on, and leaves out each kind, folders and all, with its own off', () => {
    expect(listed(true, true)).toEqual(['.github', '.github/ci.yml', 'node_modules', 'node_modules/x.js', '.env', 'main.ts']);
    expect(listed(false, true)).toEqual(['.github', '.github/ci.yml', 'main.ts']);
    expect(listed(true, false)).toEqual(['node_modules', 'node_modules/x.js', 'main.ts']);
    expect(listed(false, false)).toEqual(['main.ts']);
  });

  it('leaves dot files out of the filter with them off, a file inside a dot folder too', () => {
    expect(listed(true, true, 'ci', project)).toEqual(['.github/ci.yml']);
    expect(listed(true, false, 'ci', project)).toEqual([]);
    expect(listed(true, false, 'ma', [])).toEqual(['main.ts']);
  });

  it("keeps the manager's ~/.claude root, a dot folder only by name", () => {
    expect(isDotted('.claude', true)).toBe(false);
    expect(isDotted('.claude/.cache', true)).toBe(true);
    expect(isDotted('.claude', false)).toBe(true);
    const manager = [{ path: '/h/.claude', name: '.claude', folder: true as const }, { path: '/h/.claude/.cache', name: '.claude/.cache', folder: true as const }];
    const rows = drawerRows('explorer', manager, new Set(['.claude']), { rows: [], more: false }, '', '', null, { showIgnored: true, showHidden: false });
    expect(rows.map((row) => row.kind === 'folder' && row.path)).toEqual(['.claude']);
  });

  it('dims an ignored row and slants one whose own name starts with a dot, apart or both', () => {
    const looks = drawerRows('explorer', project, open, { rows: [], more: false }, '', PROJECT).map((row) => rowLook(row, false));
    expect(looks).toEqual([
      { ignored: false, dotted: true }, { ignored: false, dotted: false }, { ignored: true, dotted: false },
      { ignored: true, dotted: false }, { ignored: true, dotted: true }, { ignored: false, dotted: false },
    ]);
    expect(rowLook({ kind: 'folder', path: '.claude', name: '.claude', depth: 0, open: false }, true)).toEqual({ ignored: false, dotted: false });
    expect(rowLook({ kind: 'more' }, false)).toEqual({ ignored: false, dotted: false });
  });
});

describe('sessionDetail', () => {
  it("names the worktree a session ran in, and calls the project's own checkout the project", () => {
    expect(sessionDetail(session('a'), PROJECT)).toBe('project');
    expect(sessionDetail(session('a', '/work/dashboard.worktrees/card-12'), PROJECT)).toBe('card-12');
  });

  it("says nothing on the manager's page, whose sessions all run in its own folder", () => {
    expect(sessionDetail(session('a', '/home/me/.dashboard'), '')).toBe('');
  });
});

describe('toggledFolders', () => {
  it('opens a closed folder, and closes an open one with every folder inside it', () => {
    expect(toggledFolders(new Set(['ab']), 'a')).toEqual(new Set(['ab', 'a']));
    expect(toggledFolders(new Set(['a', 'a/b', 'a/b/c', 'ab']), 'a')).toEqual(new Set(['ab']));
  });
});

describe('revealedFolders', () => {
  it('opens every folder a path runs through, keeping those already open', () => {
    expect(revealedFolders(new Set(['docs']), 'src/main/app/git.ts')).toEqual(new Set(['docs', 'src', 'src/main', 'src/main/app']));
    expect(revealedFolders(none, 'README.md')).toEqual(none);
  });
});

describe('rowIndexOf', () => {
  it('finds the file or folder row a match names, or -1 while its folder is still being read', () => {
    const tree = fileTree([...files, { path: '/w/out', name: 'out', folder: true }], new Set(['docs']));
    expect(rowIndexOf(tree, 'docs/decisions.md')).toBe(1);
    expect(rowIndexOf(tree, 'out')).toBe(2);
    expect(rowIndexOf(tree, 'src/main.ts')).toBe(-1);
  });
});

describe('a session list read again', () => {
  const older = { ...session('older'), id: 'older' };
  const newer = { ...session('newer'), id: 'newer' };

  it('keeps the highlight on the same session once a newer one moves it down', () => {
    const before = drawerRows('sessions', [], none, { rows: [older], more: false }, '', PROJECT);
    const after = drawerRows('sessions', [], none, { rows: [newer, older], more: false }, '', PROJECT);
    expect(landedHighlight(after, rowKey(before[0]), 0)).toEqual({ highlighted: 1, found: true });
    expect(rowIndexOf(after, 'newer')).toBe(0);
  });

  it('is drawn only while Sessions shows, no later load replaced it, and something changed', () => {
    const drawn = { rows: [older], more: false };
    const changed = { rows: [{ ...older, state: 'working' as const }], more: false };
    expect(refreshDraws(true, false, changed, drawn)).toBe(true);
    expect(refreshDraws(true, false, { rows: [older], more: false }, drawn)).toBe(false);
    expect(refreshDraws(false, false, changed, drawn)).toBe(false);
    expect(refreshDraws(true, true, changed, drawn)).toBe(false);
  });
});

describe('landedHighlight', () => {
  const match = (name: string): DrawerRow => ({ kind: 'match', match: { item: { path: `/w/${name}`, name }, name, folder: '', nameMarks: [], folderMarks: [] } });
  it('follows the row sought to where the rows moved it, the whole list having landed or a reveal read', () => {
    const landed = [match('src/cart/index.ts'), match('test/cart-fixture.ts'), match('src/cart/cart.ts')];
    expect(landedHighlight(landed, 'src/cart/cart.ts', 1)).toEqual({ highlighted: 2, found: true });
    expect(landedHighlight(fileTree(files, new Set(['docs'])), 'docs/decisions.md', 0)).toEqual({ highlighted: 1, found: true });
  });

  it('keeps the highlight where it was, inside the rows, when the row sought is not there or none is', () => {
    expect(landedHighlight(fileTree(files, none), 'docs/decisions.md', 1)).toEqual({ highlighted: 1, found: false });
    expect(landedHighlight(fileTree(files, none), undefined, 7)).toEqual({ highlighted: 1, found: false });
  });
});

describe('filterHighlight', () => {
  it('keeps the tree\'s row on the first letter and starts the search, then the top match on every letter', () => {
    expect(filterHighlight('d', 4, null)).toEqual({ highlighted: 0, beforeFilter: 4, starts: true });
    expect(filterHighlight('do', 2, 4)).toEqual({ highlighted: 0, beforeFilter: 4, starts: false });
  });

  it('puts the tree back at the row it had once the filter is emptied', () => {
    expect(filterHighlight('', 0, 4)).toEqual({ highlighted: 4, beforeFilter: null, starts: false });
    expect(filterHighlight('', 3, null)).toEqual({ highlighted: 3, beforeFilter: null, starts: false });
  });
});

describe('showsNotice', () => {
  it('says what Explorer now lists or leaves out', () => {
    expect(showsNotice('showHidden', { showIgnored: true, showHidden: false })).toBe('Explorer leaves out dot files');
    expect(showsNotice('showHidden', { showIgnored: false, showHidden: true })).toBe('Explorer lists dot files');
    expect(showsNotice('showIgnored', { showIgnored: false, showHidden: true })).toBe('Explorer leaves out ignored files');
  });
});

describe('drawerKey', () => {
  const sessionRow: DrawerRow = { kind: 'session', session: session('a') };
  const fileRow: DrawerRow = { kind: 'file', file: files[0], depth: 0 };

  it("closes on the drawer's own key even though it is modified, and on Escape", () => {
    expect(drawerKey('D', fileRow, { modified: true, isToggle: true, isTool: false, filtering: false, isShow: false })).toBe('close');
    expect(drawerKey('Escape', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('close');
  });

  it("hands a tool's key, modified, to drawerToggle", () => {
    expect(drawerKey('F', fileRow, { modified: true, isToggle: false, isTool: true, filtering: false, isShow: false })).toBe('tool');
  });

  it("hands Explorer's own keys, modified, to the show toggle while filtering", () => {
    expect(drawerKey('.', fileRow, { modified: true, isToggle: false, isTool: false, filtering: true, isShow: true })).toBe('show');
    expect(drawerKey('Tab', fileRow, { modified: true, isToggle: false, isTool: false, filtering: false, isShow: true })).toBe('show');
  });

  it('leaves every other modified key alone, and keeps Tab from leaving the drawer', () => {
    expect(drawerKey('ArrowDown', fileRow, { modified: true, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('ignore');
    expect(drawerKey('Tab', fileRow, { modified: true, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('swallow');
  });

  it('walks with the arrows, acts on Enter, and renames only a session', () => {
    expect(drawerKey('ArrowDown', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('next');
    expect(drawerKey('ArrowUp', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('previous');
    expect(drawerKey('Enter', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('act');
    expect(drawerKey('Enter', undefined, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('swallow');
    expect(drawerKey('F2', sessionRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('rename');
    expect(drawerKey('F2', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('ignore');
  });

  it('takes a Sessions row into Memory on Delete, only while the filter is empty, where Delete edits no text', () => {
    const flags = { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false };
    expect(drawerKey('Delete', sessionRow, { ...flags, removes: true })).toBe('remove');
    expect(drawerKey('Delete', sessionRow, { ...flags, removes: true, filtering: true })).toBe('ignore');
    expect(drawerKey('Delete', sessionRow, flags)).toBe('ignore');
    expect(drawerKey('Delete', fileRow, { ...flags, removes: true })).toBe('ignore');
  });

  it('empties the filter on Escape while there is text in it', () => {
    expect(drawerKey('Escape', fileRow, { modified: false, isToggle: false, isTool: false, filtering: true, isShow: false })).toBe('clear');
  });

  it('walks the tree with Left and Right, and leaves them to the caret while filtering', () => {
    expect(drawerKey('ArrowLeft', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('left');
    expect(drawerKey('ArrowRight', fileRow, { modified: false, isToggle: false, isTool: false, filtering: false, isShow: false })).toBe('right');
    expect(drawerKey('ArrowRight', fileRow, { modified: false, isToggle: false, isTool: false, filtering: true, isShow: false })).toBe('ignore');
  });
});

describe('drawerFollows', () => {
  const first = { name: 'dashboard' };
  const second = { name: 'manager' };

  it('lists the page in front once another one comes in front of the open drawer', () => {
    expect(drawerFollows(true, first, second)).toBe('show');
    expect(drawerFollows(true, null, second)).toBe('show');
  });

  it('puts the open drawer out of sight on a project whose folder has gone, without closing it', () => {
    expect(drawerFollows(true, first, null)).toBe('conceal');
  });

  it('leaves the drawer alone while it is closed or the same page is still in front', () => {
    expect(drawerFollows(false, null, second)).toBe('keep');
    expect(drawerFollows(true, first, first)).toBe('keep');
    expect(drawerFollows(true, null, null)).toBe('keep');
  });
});

describe('Memory', () => {
  it('lists sessions on Sessions and Memory, found by the outcome too', () => {
    const remembered = { ...session('api-4'), report: { outcome: 'shipped the login fix', pullRequest: '#9', at: 2 } };
    expect(drawerRows('memory', files, none, { rows: [remembered, session('api-5')], more: false }, 'login', PROJECT)).toEqual([{ kind: 'session', session: remembered }]);
    expect([listsSessions('sessions'), listsSessions('memory'), listsSessions('explorer')]).toEqual([true, true, false]);
  });

  it("says an entry's outcome and pull request, or that no report was kept", () => {
    expect(memoryDetail({ ...session('a'), report: { outcome: 'done', pullRequest: '#9', at: 2 } })).toEqual({ outcome: 'done', pullRequest: '#9' });
    expect(memoryDetail(session('a'))).toEqual({ outcome: 'No report kept', pullRequest: '' });
  });

  it('shows the × only on a gone Sessions row', () => {
    const gone: DrawerRow = { kind: 'session', session: session('a') };
    const running: DrawerRow = { kind: 'session', session: { ...session('a'), state: 'working' } };
    expect([showsRemove('sessions', gone), showsRemove('sessions', running), showsRemove('memory', gone), showsRemove('sessions', { kind: 'more' })]).toEqual([true, false, false, false]);
  });
});
