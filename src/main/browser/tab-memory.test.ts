import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrowserState, BrowserTab } from '../../shared/browser/browser';
import { NO_TABS } from '../../shared/browser/browser';
import type { Rows } from '../records/state';
import { readSavedTabs, savedTabs, tabMemory, WRITE_DELAY_MS } from './tab-memory';

const tab = (id: number, url: string, holder = 'user'): BrowserTab => ({ id, url, title: '', holder });

describe('savedTabs', () => {
  it('keeps the person\'s tabs in order and which one is on screen', () => {
    const state: BrowserState = { tabs: [tab(1, 'https://a.test/'), tab(2, 'https://b.test/x')], active: 2 };
    expect(savedTabs(state)).toEqual({ urls: ['https://a.test/', 'https://b.test/x'], active: 1 });
  });

  it('leaves out an agent\'s tab and a blank one, and the screen on one of them', () => {
    const state: BrowserState = { tabs: [tab(1, 'https://a.test/'), tab(2, 'https://agent.test/', '2:1'), tab(3, 'about:blank')], active: 2 };
    expect(savedTabs(state)).toEqual({ urls: ['https://a.test/'], active: null });
  });
});

describe('readSavedTabs', () => {
  it('reads each project\'s entry', () => {
    const rows = { '/work/api': { urls: ['https://a.test/'], active: 0 } };
    expect([...readSavedTabs(rows)]).toEqual([['/work/api', { urls: ['https://a.test/'], active: 0 }]]);
  });

  it('reads back a data: tab the person held, leaving browser.open to refuse what it refuses', () => {
    const state: BrowserState = { tabs: [tab(1, 'https://a.test/'), tab(2, 'data:text/html,<p>fixture')], active: 2 };
    const rows = { '/work/api': savedTabs(state) };
    expect(readSavedTabs(rows).get('/work/api')).toEqual({ urls: ['https://a.test/', 'data:text/html,<p>fixture'], active: 1 });
  });

  it('drops an entry with an address that is no string, keeps the others, and an active out of range', () => {
    const rows = { '/work/api': { urls: ['https://a.test/', 7], active: 0 }, '/work/web': { urls: ['https://a.test/'], active: 7 } };
    expect([...readSavedTabs(rows)]).toEqual([['/work/web', { urls: ['https://a.test/'], active: null }]]);
  });

  it('drops an entry that is no list of addresses', () => {
    expect(readSavedTabs({ '/work/api': 'https://a.test/', '/work/web': { urls: [] } }).size).toBe(0);
  });
});

// A memory over saved tabs and a browser of the tabs it opened. Each write is copied, since the memory
// goes on changing what it handed over.
function memory(saved: Record<string, unknown>, joined = () => false, isOn = () => true) {
  const written: Rows[] = [];
  const browsers = new Map<string, BrowserState>();
  let id = 10;
  const remembered = tabMemory({
    kept: { read: () => saved, write: (rows) => { written.push(structuredClone(rows)); } },
    async open(projectPath, url) {
      const state = browsers.get(projectPath) ?? NO_TABS;
      browsers.set(projectPath, { tabs: [...state.tabs, tab(++id, url)], active: id });
      return id;
    },
    async show(projectPath, active) {
      browsers.set(projectPath, { ...(browsers.get(projectPath) ?? NO_TABS), active });
    },
    current: (projectPath) => browsers.get(projectPath) ?? NO_TABS,
    joined,
    isOn,
  });
  const last = () => {
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    return written.at(-1);
  };
  return { remembered, written, browsers, last };
}

const SAVED = { '/work/api': { urls: ['https://a.test/', 'https://b.test/'], active: 0 }, '/work/web': { urls: ['https://w.test/'], active: 0 } };

describe('tabMemory', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('reopens a project\'s tabs on its first show, the saved one on screen, and once only', async () => {
    const { remembered, browsers } = memory(SAVED);
    await remembered.shown('/work/api');
    await remembered.shown('/work/api');
    expect(browsers.get('/work/api')).toEqual({ tabs: [tab(11, 'https://a.test/'), tab(12, 'https://b.test/')], active: 11 });
  });

  it('writes nothing for a project before it is shown, so an agent\'s tab never writes over its list', () => {
    const { remembered, written } = memory(SAVED);
    remembered.saw('/work/api', { tabs: [tab(1, 'https://agent.test/', '2:1')], active: 1 });
    expect(written).toEqual([]);
  });

  it('writes each change once shown, keeping the projects not shown yet', async () => {
    const { remembered, last } = memory(SAVED);
    await remembered.shown('/work/api');
    remembered.saw('/work/api', { tabs: [tab(11, 'https://a.test/next')], active: 11 });
    expect(last()).toEqual({ '/work/api': { urls: ['https://a.test/next'], active: 0 }, '/work/web': { urls: ['https://w.test/'], active: 0 } });
  });

  it('writes nothing for a change that saves the same, a title', async () => {
    const { remembered, written, browsers } = memory(SAVED);
    await remembered.shown('/work/api');
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    const count = written.length;
    remembered.saw('/work/api', browsers.get('/work/api') ?? NO_TABS);
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    expect(written.length).toBe(count);
  });

  it('forgets a project whose last tab the person closed', async () => {
    const { remembered, last } = memory(SAVED);
    await remembered.shown('/work/api');
    remembered.saw('/work/api', NO_TABS);
    expect(last()).toEqual({ '/work/web': { urls: ['https://w.test/'], active: 0 } });
  });

  it('keeps the list of a project let go of, and reopens it on its next show', async () => {
    const { remembered, written, browsers } = memory(SAVED);
    await remembered.shown('/work/api');
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    const count = written.length;
    remembered.letGo('/work/api');
    remembered.saw('/work/api', NO_TABS);
    expect(written.length).toBe(count);
    browsers.delete('/work/api');
    await remembered.shown('/work/api');
    expect(browsers.get('/work/api')?.tabs.map((each) => each.url)).toEqual(['https://a.test/', 'https://b.test/']);
  });

  it('gathers a burst of changes into one write, a second on', async () => {
    const { remembered, written } = memory(SAVED);
    await remembered.shown('/work/api');
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    const count = written.length;
    remembered.saw('/work/api', { tabs: [tab(11, 'https://a.test/1')], active: 11 });
    remembered.saw('/work/api', { tabs: [tab(11, 'https://a.test/2')], active: 11 });
    expect(written.length).toBe(count);
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    expect(written.length).toBe(count + 1);
  });

  it('writes what is waiting at the quit, and nothing after it', async () => {
    const { remembered, written } = memory(SAVED);
    await remembered.shown('/work/api');
    remembered.saw('/work/api', { tabs: [tab(11, 'https://a.test/last')], active: 11 });
    remembered.stop();
    remembered.saw('/work/api', NO_TABS);
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    expect(written.length).toBe(1);
    expect(written[0]).toMatchObject({ '/work/api': { urls: ['https://a.test/last'] } });
  });

  it('stops reopening a project let go of part way, and writes nothing for it', async () => {
    const opened: string[] = [];
    const tries: Rows[] = [];
    const remembered = tabMemory({
      kept: { read: () => SAVED, write: (rows) => { tries.push(rows); } },
      async open(projectPath, url) {
        opened.push(url);
        remembered.letGo(projectPath);
        return 1;
      },
      show: async () => undefined,
      current: () => NO_TABS,
      joined: () => false,
      isOn: () => true,
    });
    await remembered.shown('/work/api');
    remembered.stop();
    expect(opened).toEqual(['https://a.test/']);
    expect(tries).toEqual([]);
  });

  it('once a project let go of mid-restore is shown again, only the second run reopens its tabs', async () => {
    const opened: string[] = [];
    let again: Promise<void> | undefined;
    let letGoOnce = true;
    const remembered = tabMemory({
      kept: { read: () => SAVED, write: () => undefined },
      async open(projectPath, url) {
        opened.push(url);
        if (letGoOnce) {
          letGoOnce = false;
          remembered.letGo(projectPath);
          again = remembered.shown(projectPath);
        }
        return opened.length;
      },
      show: async () => undefined,
      current: () => NO_TABS,
      joined: () => false,
      isOn: () => true,
    });
    await remembered.shown('/work/api');
    await again;
    expect(opened).toEqual(['https://a.test/', 'https://a.test/', 'https://b.test/']);
  });

  it('neither reopens nor writes while joined to a host, whose project may share a folder path', async () => {
    let joined = true;
    const { remembered, browsers, written } = memory(SAVED, () => joined);
    await remembered.shown('/work/api');
    remembered.saw('/work/api', { tabs: [tab(1, 'https://host.test/')], active: 1 });
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    expect(browsers.get('/work/api')).toBeUndefined();
    expect(written).toEqual([]);
    joined = false;
    await remembered.shown('/work/api');
    expect(browsers.get('/work/api')?.tabs.map((each) => each.url)).toEqual(['https://a.test/', 'https://b.test/']);
  });

  it('keeps the list of a project whose browser is off, and reopens it once on', async () => {
    let on = false;
    const { remembered, browsers, written } = memory(SAVED, () => false, () => on);
    await remembered.shown('/work/api');
    remembered.stop();
    expect(browsers.get('/work/api')).toBeUndefined();
    expect(written).toEqual([]);
    on = true;
    await remembered.shown('/work/api');
    expect(browsers.get('/work/api')?.tabs.map((each) => each.url)).toEqual(['https://a.test/', 'https://b.test/']);
  });

  it('writes no host page seen after joining, before the join lets the restored project go', async () => {
    let joined = false;
    const { remembered, written } = memory(SAVED, () => joined);
    await remembered.shown('/work/api');
    joined = true;
    remembered.saw('/work/api', { tabs: [tab(1, 'https://host.test/')], active: 1 });
    vi.advanceTimersByTime(WRITE_DELAY_MS);
    expect(written).toEqual([]);
  });

  it('starts a project with nothing saved empty, and writes its first tab', async () => {
    const { remembered, browsers, last } = memory({});
    await remembered.shown('/work/new');
    expect(browsers.get('/work/new')).toBeUndefined();
    remembered.saw('/work/new', { tabs: [tab(1, 'https://n.test/')], active: 1 });
    expect(last()).toEqual({ '/work/new': { urls: ['https://n.test/'], active: 0 } });
  });
});
