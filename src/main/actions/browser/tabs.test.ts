import { describe, expect, it, vi } from 'vitest';
import { off } from '../../../shared/testing/features-off';
import { bind } from '../action';
import { fakePorts } from './browser-fixture';
import { browserClose, browserOpen, browserSwitch } from './tabs';

vi.mock('../../../shared/features/is-feature-on', () => import('../../../shared/testing/features-off'));

const tab = (id: number, url = 'about:blank') => ({ id, url, title: '', holder: 'user' });
const project = '/work/api';

describe('browser.open', () => {
  it('opens a tab for you at the address, on screen', async () => {
    const ports = fakePorts();
    await expect(bind(browserOpen, ports).call({ projectPath: project, url: 'example.com' }))
      .resolves.toEqual({ output: 'opened tab 11', tab: 11 });
    expect(ports.done).toEqual(['make 11 https://example.com in /work/api']);
    expect(ports.browsers.get(project)).toEqual({ tabs: [tab(11, 'https://example.com')], active: 11 });
  });

  it('makes no tab once the browser is turned off, a popup or one on its way back included', async () => {
    off.add('browser');
    const ports = fakePorts();
    await expect(bind(browserOpen, ports).call({ projectPath: project, url: 'example.com' }))
      .resolves.toEqual({ refused: 'the browser is turned off for this project' });
    expect(ports.done).toEqual([]);
  });

  it('opens an agent\'s tab held by its pane, behind the one on screen', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1)], active: 1 } });
    await bind(browserOpen, ports).call({ projectPath: project, url: 'example.com', pane: '3:1' });
    expect(ports.browsers.get(project)).toEqual({ tabs: [tab(1), { ...tab(11, 'https://example.com'), holder: '3:1' }], active: 1 });
  });

  it('gives a popup from an agent\'s tab to that agent, behind the one on screen', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1), { ...tab(2), holder: '3:1' }], active: 1 } });
    await bind(browserOpen, ports).call({ projectPath: project, url: 'example.com', opener: 2 });
    expect(ports.browsers.get(project)?.tabs[2]).toEqual({ ...tab(11, 'https://example.com'), holder: '3:1' });
    expect(ports.browsers.get(project)?.active).toBe(1);
  });

  it('puts a popup from the tab on screen on screen, still held by the agent holding its opener', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1), { ...tab(2), holder: '3:1' }], active: 2 } });
    await bind(browserOpen, ports).call({ projectPath: project, url: 'example.com', opener: 2 });
    expect(ports.browsers.get(project)?.tabs[2]).toEqual({ ...tab(11, 'https://example.com'), holder: '3:1' });
    expect(ports.browsers.get(project)?.active).toBe(11);
  });

  it('opens an empty tab with no address', async () => {
    const ports = fakePorts();
    await bind(browserOpen, ports).call({ projectPath: project });
    expect(ports.done).toEqual(['make 11 about:blank in /work/api']);
  });

  it('refuses what is not a web page, and a file that is not there, making nothing', async () => {
    const ports = fakePorts();
    await expect(bind(browserOpen, ports).call({ projectPath: project, url: 'chrome://settings' }))
      .resolves.toEqual({ refused: 'chrome://settings is not a web page' });
    await expect(bind(browserOpen, ports).call({ projectPath: project, url: 'file:///etc/passwd' }))
      .resolves.toEqual({ refused: 'there is no file or folder at /etc/passwd' });
    await expect(bind(browserOpen, ports).call({ url: 'example.com' })).resolves.toEqual({ refused: 'no project folder was given' });
    expect(ports.done).toEqual([]);
  });
});

describe('browser.open of a file', () => {
  it('opens the address the file is served at', async () => {
    const ports = fakePorts({}, {}, {}, ['/tmp/qa190/gallery.html']);
    await expect(bind(browserOpen, ports).call({ projectPath: project, url: 'file:///tmp/qa190/gallery.html', pane: '3:1' }))
      .resolves.toEqual({ output: 'opened tab 11', tab: 11 });
    expect(ports.done).toEqual(['make 11 dashboard-file://grant/gallery.html in /work/api']);
    expect(ports.browsers.get(project)?.tabs[0]).toMatchObject({ url: 'dashboard-file://grant/gallery.html', holder: '3:1' });
  });
});

describe('browser.close', () => {
  it('drops the view and hands the screen on', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1), tab(2)], active: 1 } });
    await expect(bind(browserClose, ports).call({ projectPath: project, tab: 1 })).resolves.toEqual({ output: 'closed tab 1' });
    expect(ports.done).toEqual(['drop 1']);
    expect(ports.browsers.get(project)).toEqual({ tabs: [tab(2)], active: 2 });
  });

  it('hands the screen back to the opener of a popup that closed itself', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1), tab(2), tab(3)], active: 3 } });
    await bind(browserClose, ports).call({ projectPath: project, tab: 3, opener: 1 });
    expect(ports.browsers.get(project)).toEqual({ tabs: [tab(1), tab(2)], active: 1 });
  });

  it('reads the tab id the command sends as a word', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1), tab(3)], active: 1 } });
    await expect(bind(browserClose, ports).call({ projectPath: project, tab: '3' })).resolves.toEqual({ output: 'closed tab 3' });
    await expect(bind(browserClose, ports).call({ projectPath: project, tab: 'three' })).resolves.toEqual({ refused: 'no tab was named' });
  });

  it('closes a tab an agent holds, in whichever project it is, and refuses one it does not hold', async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1)], active: 1 }, '/work/web': { tabs: [{ ...tab(2), holder: '3:1' }], active: null } });
    await expect(bind(browserClose, ports).call({ pane: '3:2', tab: 2 })).resolves.toEqual({ refused: 'tab 2 is held by pane 3:1' });
    await expect(bind(browserClose, ports).call({ pane: '3:1', tab: 1 })).resolves.toEqual({ refused: 'tab 1 is the user\'s; `browser claim 1` it first' });
    await expect(bind(browserClose, ports).call({ pane: '3:1', tab: 2 })).resolves.toEqual({ output: 'closed tab 2' });
    expect(ports.done).toEqual(['drop 2']);
    expect(ports.browsers.get('/work/web')).toEqual({ tabs: [], active: null });
  });

  it("refuses another project's tab", async () => {
    const ports = fakePorts({ [project]: { tabs: [tab(1)], active: 1 }, '/work/web': { tabs: [tab(2)], active: 2 } });
    await expect(bind(browserClose, ports).call({ projectPath: project, tab: 2 }))
      .resolves.toEqual({ refused: 'there is no tab 2 in this project' });
    expect(ports.done).toEqual([]);
  });
});

describe('browser.switch', () => {
  const ports = () => fakePorts({ [project]: { tabs: [tab(1), tab(2), tab(3)], active: 1 } });

  it('puts the named tab on screen', async () => {
    const fake = ports();
    await expect(bind(browserSwitch, fake).call({ projectPath: project, tab: 3 })).resolves.toEqual({ output: 'on tab 3' });
    expect(fake.browsers.get(project)?.active).toBe(3);
  });

  it('reads the tab id the command sends as a word, and refuses naming nothing', async () => {
    await expect(bind(browserSwitch, ports()).call({ projectPath: project, tab: '3' })).resolves.toEqual({ output: 'on tab 3' });
    await expect(bind(browserSwitch, ports()).call({ projectPath: project })).resolves.toEqual({ refused: 'no tab was named' });
  });

  it('steps from the tab on screen, round the ends', async () => {
    const fake = ports();
    await bind(browserSwitch, fake).call({ projectPath: project, step: -1 });
    expect(fake.browsers.get(project)?.active).toBe(3);
  });

  it('refuses a tab that is not there, and a step with no tabs', async () => {
    await expect(bind(browserSwitch, ports()).call({ projectPath: project, tab: 7 }))
      .resolves.toEqual({ refused: 'there is no tab 7 in this project' });
    await expect(bind(browserSwitch, fakePorts()).call({ projectPath: project, step: 1 }))
      .resolves.toEqual({ refused: 'this project has no tab open' });
  });
});
