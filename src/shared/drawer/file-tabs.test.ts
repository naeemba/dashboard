import { describe, expect, it } from 'vitest';
import { closeTab, codePlace, nameInProject, NO_FILE_TABS, openTab, parseFileTabs, reopenTab, scrolledTab, stepTab, type FileTabs } from './file-tabs';

const tab = (path: string, scroll = 0): { path: string; scroll: number } => ({ path, scroll });
const three: FileTabs = { tabs: [tab('/a'), tab('/b'), tab('/c')], active: 1, closed: [] };

describe('openTab', () => {
  it('opens the first tab in front', () => {
    expect(openTab(NO_FILE_TABS, '/a')).toEqual({ tabs: [tab('/a')], active: 0, closed: [] });
  });

  it('puts a new tab beside the one in front', () => {
    expect(openTab(three, '/d').tabs.map((each) => each.path)).toEqual(['/a', '/b', '/d', '/c']);
    expect(openTab(three, '/d').active).toBe(2);
  });

  it('brings an open file forward rather than opening it twice', () => {
    expect(openTab(three, '/c')).toEqual({ ...three, active: 2 });
  });
});

describe('closeTab', () => {
  it('brings the next tab forward', () => {
    expect(closeTab(three)).toEqual({ tabs: [tab('/a'), tab('/c')], active: 1, closed: [tab('/b')] });
  });

  it('brings the one before forward when the last closes', () => {
    expect(closeTab({ ...three, active: 2 }).active).toBe(1);
  });

  it('leaves no tab in front once the last is closed', () => {
    expect(closeTab(openTab(NO_FILE_TABS, '/a')).active).toBe(-1);
  });

  it('keeps only the newest closed tabs', () => {
    let state: FileTabs = NO_FILE_TABS;
    for (let each = 0; each < 21; each += 1) state = closeTab(openTab(state, `/${each}`));
    expect(state.closed.map((closed) => closed.path)).toEqual(Array.from({ length: 20 }, (_none, each) => `/${each + 1}`));
  });

  it('does nothing with no tab open', () => {
    expect(closeTab(NO_FILE_TABS)).toBe(NO_FILE_TABS);
  });
});

describe('reopenTab', () => {
  it('opens the last closed tab again where it was scrolled to', () => {
    const closed = closeTab(scrolledTab(three, 1, 240));
    expect(reopenTab(closed)).toEqual({ tabs: [tab('/a'), tab('/c'), tab('/b', 240)], active: 2, closed: [] });
  });

  it('brings forward a closed file opened again since, without a second tab', () => {
    const closed = closeTab(three);
    const reopened = reopenTab(openTab(closed, '/b'));
    expect(reopened.tabs.map((each) => each.path)).toEqual(['/a', '/c', '/b']);
    expect(reopened.active).toBe(2);
    expect(reopened.closed).toEqual([]);
  });

  it('does nothing with none closed', () => {
    expect(reopenTab(three)).toBe(three);
  });
});

describe('stepTab', () => {
  it('walks round from the last to the first and back', () => {
    expect(stepTab({ ...three, active: 2 }, 1).active).toBe(0);
    expect(stepTab({ ...three, active: 0 }, -1).active).toBe(2);
  });
});

describe('scrolledTab', () => {
  it('hands back the same state when the scroll has not changed', () => {
    expect(scrolledTab(three, 1, 0)).toBe(three);
  });
});

describe('codePlace', () => {
  it('is the file in the project\'s window, or in its own folder\'s from outside it', () => {
    expect(codePlace('/w/api', undefined)).toEqual({ root: '/w/api', name: null });
    expect(codePlace('/w/api', '/w/api')).toEqual({ root: '/w/api', name: null });
    expect(codePlace('/w/api', '/w/api/src/a.ts')).toEqual({ root: '/w/api', name: 'src/a.ts' });
    expect(codePlace('/w/api', '/w/api.fix/src/a.ts')).toEqual({ root: '/w/api.fix/src', name: 'a.ts' });
  });
});

describe('nameInProject', () => {
  it('is whole for a file outside the project, and cut on either separator', () => {
    expect(nameInProject('/w/api', '/w/api.fix/a.ts')).toBe('/w/api.fix/a.ts');
    expect(nameInProject('C:\\w', 'C:\\w\\a.ts')).toBe('a.ts');
  });
});

describe('parseFileTabs', () => {
  it('drops a tab saved while a file\'s changes were one', () => {
    expect(parseFileTabs({ tabs: [{ path: '/w/a.ts', scroll: 4, diff: '/w' }, { path: '/w/a.ts', scroll: 0 }], active: 1 }))
      .toEqual({ tabs: [{ path: '/w/a.ts', scroll: 0 }], active: 0, closed: [] });
  });

  it('keeps the file in front there when one before it is dropped', () => {
    const saved = { tabs: [{ ...tab('/a'), diff: '/w' }, tab('/a'), tab('/b'), tab('/c')], active: 2 };
    expect(parseFileTabs(saved)).toEqual(three);
    expect(parseFileTabs({ ...saved, active: 0 }).active).toBe(0);
    expect(parseFileTabs({ tabs: [tab('/a'), { ...tab('/b'), diff: '/w' }], active: 1 }).active).toBe(0);
  });

  it('reads back what it was given', () => {
    const state = { tabs: [tab('/a', 12)], active: 0, closed: [tab('/b', 3)] };
    expect(parseFileTabs(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('opens on nothing from a file written before the view', () => {
    expect(parseFileTabs(undefined)).toEqual(NO_FILE_TABS);
  });

  it('drops a broken tab and lands an active that names none on the first', () => {
    expect(parseFileTabs({ tabs: [{ path: '' }, { path: '/a', scroll: -4 }, 7], active: 9 }))
      .toEqual({ tabs: [tab('/a')], active: 0, closed: [] });
  });
});
