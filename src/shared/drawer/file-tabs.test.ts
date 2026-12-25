import { describe, expect, it } from 'vitest';
import { closeTab, NO_FILE_TABS, openTab, parseFileTabs, reopenTab, scrolledTab, stepTab, type FileTabs } from './file-tabs';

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

describe('a file and its changes', () => {
  it('are two tabs, each brought forward by its own, and a diff comes back as one', () => {
    const both = openTab(openTab(NO_FILE_TABS, '/w/a.ts'), '/w/a.ts', 0, '/w');
    expect(both.tabs).toEqual([{ path: '/w/a.ts', scroll: 0 }, { path: '/w/a.ts', scroll: 0, diff: '/w' }]);
    expect(openTab(both, '/w/a.ts').active).toBe(0);
    expect(openTab(both, '/w/a.ts', 0, '/w').active).toBe(1);
    expect(openTab(both, '/w/a.ts', 0, '/').tabs).toHaveLength(3);
    expect(reopenTab(closeTab(both))).toEqual({ ...both, closed: [] });
    expect(parseFileTabs(JSON.parse(JSON.stringify(both)))).toEqual(both);
    expect(parseFileTabs({ tabs: [{ path: '/a', diff: 7 }], active: 0 }).tabs).toEqual([{ path: '/a', scroll: 0 }]);
  });
});

describe('parseFileTabs', () => {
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
