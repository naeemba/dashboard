import { describe, expect, it, vi } from 'vitest';
import { off, PROJECT_WITH_ALL } from '../../shared/testing/features-off';
import { MANAGER_BROWSER_PATH, MANAGER_SLOT } from '../../shared/manager/manager';
import type { BoundAction } from '../actions/action';
import { answered } from '../workers/session-cli';
import { BROWSER_REQUEST } from './browser-cli';
import { browserProject, browserRequests, paneIsOpen, type BrowserRequestPorts } from './browser-requests';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

// Each action and read as a record of what it was called with.
// `landing` is what reads.arrived answers after open and go: '' for a page loaded and nothing asked.
function fakeDoor(landing: string | { refused: string } = '') {
  const calls: string[] = [];
  const used: string[] = [];
  // Actions and uses together, in the order they ran.
  const order: string[] = [];
  const bound = (name: string): BoundAction => ({
    name, words: [], call: async (raw) => { calls.push(`${name} ${JSON.stringify(raw)}`); order.push(name); return { output: `${name} done`, tab: 7 }; },
  });
  const read = (name: string) => async (pane: string, tab: number, options: unknown) => {
    calls.push(`${name} ${pane} ${tab} ${JSON.stringify(options)}`);
    return name === 'screenshot' ? '/tmp/shot.png' : { refused: 'not yours' };
  };
  const ports: BrowserRequestPorts = {
    hasCommand: (pane) => ['2:1', `${MANAGER_SLOT}:0`].includes(pane),
    projectPath: (slot) => (slot === 2 ? '/work/api' : undefined),
    slotOfProject: (folder) => ({ '/work/api': 2, '/work/web': 3, [PROJECT_WITH_ALL]: 2 } as Record<string, number>)[folder] ?? -1,
    actions: Object.fromEntries(['open', 'claim', 'release', 'close', 'navigate', 'step', 'resize', 'click', 'type', 'press', 'upload', 'eval']
      .map((name) => [name, bound(name)])) as BrowserRequestPorts['actions'],
    reads: {
      tabs: (pane, projectPath) => `tabs of ${projectPath} for ${pane}`,
      arrived: async (pane, tab, options) => { calls.push(`arrived ${pane} ${tab} ${JSON.stringify(options)}`); return landing; },
      read: read('read'), screenshot: read('screenshot'), snapshot: read('snapshot'), console: read('console'), network: read('network'),
    },
    used: (pane, tab) => { used.push(`${pane} ${tab}`); order.push('used'); },
  };
  const ask = browserRequests(ports, async () => answered('otherwise'));
  return {
    calls,
    used,
    order,
    ask: (pane: string, command: object, paneProject = '/work/api') => ask({ directory: '/', args: [BROWSER_REQUEST, pane, JSON.stringify(command), paneProject] }),
  };
}

describe('browserRequests', () => {
  it('opens a tab for the pane in its own project, or the open project named', async () => {
    const door = fakeDoor();
    await door.ask('2:1', { verb: 'open', url: 'example.com', project: null, read: null });
    await door.ask('2:1', { verb: 'open', url: 'example.com', project: '/work/web', read: null });
    expect(door.calls).toEqual([
      'open {"projectPath":"/work/api","url":"example.com","pane":"2:1"}',
      'arrived 2:1 7 null',
      'open {"projectPath":"/work/web","url":"example.com","pane":"2:1"}',
      'arrived 2:1 7 null',
    ]);
  });

  // A session that started before the browser was turned off still has the tools.
  it('refuses every verb with the browser off for the pane\'s project, and one named that has it off', async () => {
    off.add('browser');
    const door = fakeDoor();
    const refused = { ok: false, output: 'the browser is turned off for this project' };
    for (const command of [{ verb: 'open', url: 'example.com', project: null, read: null }, { verb: 'tabs', project: null }, { verb: 'click', tab: 7, ref: 'e1' }]) {
      await expect(door.ask('2:1', command)).resolves.toEqual(refused);
    }
    await expect(door.ask('2:1', { verb: 'tabs', project: '/work/web' }, PROJECT_WITH_ALL)).resolves.toEqual(refused);
    await expect(door.ask('2:1', { verb: 'tabs', project: PROJECT_WITH_ALL }, PROJECT_WITH_ALL)).resolves.toMatchObject({ ok: true });
    expect(door.calls).toEqual([]);
  });

  it('answers open and go once their load ends: the page under the line, or the failed load', async () => {
    const read = { maxTokens: null, selector: null, scroll: false, find: 'salary' };
    await expect(fakeDoor('~40 tokens\nPay: 90k').ask('2:1', { verb: 'go', tab: 7, url: 'example.com', read }))
      .resolves.toEqual({ ok: true, output: 'navigate done\n~40 tokens\nPay: 90k' });
    await expect(fakeDoor().ask('2:1', { verb: 'open', url: 'example.com', project: null, read: null }))
      .resolves.toEqual({ ok: true, output: 'open done' });
    const failed = fakeDoor({ refused: 'tab 7 failed to load http://localhost:20100/: connection refused' });
    await expect(failed.ask('2:1', { verb: 'open', url: 'localhost:20100', project: null, read: null }))
      .resolves.toEqual({ ok: false, output: 'tab 7 failed to load http://localhost:20100/: connection refused' });
  });

  it('hands each verb on a tab to its action with the pane', async () => {
    const door = fakeDoor();
    await door.ask('2:1', { verb: 'back', tab: 4 });
    await door.ask('2:1', { verb: 'reset', tab: 4 });
    await door.ask('2:1', { verb: 'press', tab: 4, key: 'Enter', ref: null });
    await door.ask('2:1', { verb: 'eval', tab: 4, script: 'document.title', waitFor: 'main', until: null, timeout: 5, out: null, frame: null });
    await door.ask('2:1', { verb: 'close', tab: 5 });
    expect(door.used).toEqual(['2:1 4', '2:1 4', '2:1 4', '2:1 4', '2:1 5']);
    expect(door.calls).toEqual([
      'step {"pane":"2:1","tab":4,"step":"back"}',
      'resize {"pane":"2:1","tab":4}',
      'press {"pane":"2:1","tab":4,"key":"Enter","ref":null}',
      'eval {"pane":"2:1","tab":4,"script":"document.title","waitFor":"main","until":null,"timeout":5,"out":null,"frame":null}',
      'close {"pane":"2:1","tab":5}',
    ]);
  });

  it('counts a call on a tab after its action, so a claim counts as its new holder\'s', async () => {
    const door = fakeDoor();
    await door.ask('2:1', { verb: 'claim', tab: 4 });
    expect(door.order).toEqual(['claim', 'used']);
  });

  it('answers a read with what it printed, or its refusal', async () => {
    const door = fakeDoor();
    await expect(door.ask('2:1', { verb: 'screenshot', tab: 4, full: true, element: null })).resolves.toEqual({ ok: true, output: '/tmp/shot.png' });
    await expect(door.ask('2:1', { verb: 'console', tab: 4 })).resolves.toEqual({ ok: false, output: 'not yours' });
    await expect(door.ask('2:1', { verb: 'tabs', project: null })).resolves.toEqual({ ok: true, output: 'tabs of /work/api for 2:1' });
  });

  it('refuses a pane the app does not have, before anything is done', async () => {
    const door = fakeDoor();
    await expect(door.ask('2:7', { verb: 'claim', tab: 4 })).resolves.toEqual({ ok: false, output: 'pane 2:7 is not open in this app' });
    await expect(door.ask('nobody', { verb: 'tabs', project: null })).resolves.toEqual({ ok: false, output: 'pane nobody is not open in this app' });
    expect(door.calls).toEqual([]);
  });

  it('acts for a kept shell\'s pane as this run numbers it, and refuses it once its project is closed', async () => {
    const door = fakeDoor();
    await door.ask('0:1', { verb: 'claim', tab: 4 }, '/work/api');
    expect(door.calls).toEqual(['claim {"pane":"2:1","tab":4}']);
    await expect(door.ask('2:1', { verb: 'claim', tab: 4 }, '/work/gone'))
      .resolves.toEqual({ ok: false, output: 'pane 2:1 is of /work/gone, which is not open in this app' });
  });

  it('refuses a verb it does not know rather than answering nothing', async () => {
    const door = fakeDoor();
    await expect(door.ask('2:1', { verb: 'clik', tab: 4 })).resolves.toEqual({ ok: false, output: 'the browser request was not one the app could read' });
  });

  it('says a read that failed, rather than failing the socket', async () => {
    const door = fakeDoor();
    const failing = browserRequests({
      ...({} as BrowserRequestPorts), hasCommand: () => true, slotOfProject: () => 2, used: () => undefined,
      reads: { snapshot: async () => { throw new Error('tab 4 is closed'); } } as unknown as BrowserRequestPorts['reads'],
    }, async () => answered('otherwise'));
    await expect(failing({ directory: '/', args: [BROWSER_REQUEST, '2:1', '{"verb":"snapshot","tab":4}', '/work/api'] }))
      .resolves.toEqual({ ok: false, output: 'tab 4 is closed' });
    await expect(door.ask('2:1', {})).resolves.toEqual({ ok: false, output: 'the browser request was not one the app could read' });
  });

  it('leaves every other request to the next door', async () => {
    const ask = browserRequests({} as BrowserRequestPorts, async () => answered('otherwise'));
    await expect(ask({ directory: '/', args: ['list'] })).resolves.toEqual({ ok: true, output: 'otherwise' });
  });
});

describe('browserProject', () => {
  const ports = { projectPath: (slot: number) => (slot === 2 ? '/work/api' : undefined), slotOfProject: (folder: string) => (folder === '/work/web' ? 3 : -1) };

  it('gives the manager its own browser, the named project for --project, and refuses one not open', () => {
    expect(browserProject(ports, `${MANAGER_SLOT}:0`, null)).toBe(MANAGER_BROWSER_PATH);
    expect(browserProject(ports, `${MANAGER_SLOT}:3`, null)).toBe(MANAGER_BROWSER_PATH);
    expect(browserProject(ports, `${MANAGER_SLOT}:0`, '/work/web')).toBe('/work/web');
    expect(browserProject(ports, '2:1', '/work/gone')).toEqual({ refused: '/work/gone is not open in the app; `dashboard project open` it first' });
  });
});

describe('paneIsOpen', () => {
  const ports = { hasCommand: (pane: string) => pane === '2:1', projectPath: (slot: number) => (slot === 2 || slot === MANAGER_SLOT ? '/work' : undefined) };

  it('takes a terminal pane and the main of an open page, the manager\'s included', () => {
    expect(paneIsOpen(ports, '2:1')).toBe(true);
    expect(paneIsOpen(ports, '2:0')).toBe(true);
    expect(paneIsOpen(ports, `${MANAGER_SLOT}:0`)).toBe(true);
  });

  it('refuses a main whose page is closed, and a pane that is not running', () => {
    expect(paneIsOpen(ports, '3:0')).toBe(false);
    expect(paneIsOpen(ports, '2:5')).toBe(false);
  });
});
