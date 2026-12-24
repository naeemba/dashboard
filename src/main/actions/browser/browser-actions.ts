import { rm } from 'node:fs/promises';
import path from 'node:path';
import { homedir } from 'node:os';
import { app, net, protocol } from 'electron';
import type { BrowserProxy } from '../../../shared/browser/proxy';
import type { Channels } from '../../app/channels';
import { browserFileFolder } from '../../browser/browser-files';
import { browserPage } from '../../browser/browser-page';
import { browserRequests, type BrowserRequestPorts } from '../../browser/browser-requests';
import { browserViews, type BrowserViewsMain } from '../../browser/browser-views';
import { LOCAL_SCHEME, localFiles } from '../../browser/local-files';
import { idleQuestion, tabClock, turnEndQuestion } from '../../browser/tab-idle';
import { TABS_FILE, tabMemory } from '../../browser/tab-memory';
import { replaceFile } from '../../app/replace-file';
import { readText } from '../../app/missing-file';
import { firstFile } from '../../nvim/file-open';
import type { SessionReply, SessionRequest } from '../../workers/session-cli';
import { bind, registerActions } from '../action';
import type { BrowserPorts } from './browser-ports';
import { browserClaim, browserRelease, browserRevoke } from './claims';
import { browserNavigate, browserStep } from './navigate';
import { browserProxy } from './proxy';
import { browserClick, browserEval, browserPress, browserResize, browserType, browserUpload } from './page';
import { browserClose, browserOpen, browserSwitch } from './tabs';
import { browserFocus, browserHide, browserReset, browserShow } from './view';
import { isCommandOn, isTimerOn, whileOn } from '../../../shared/features/features';

// Main's wiring for the browser actions and their doors, out of main.ts, which is at its 600-line
// ceiling. The screen reaches each through its `browser:<verb>` channel; a page's new window is
// browser.open and a page closing itself browser.close; a project closing, or its page leaving the
// screen, is browser.reset; the browser command reaches them through `requests`, and a pane let go
// of is browser.release of all its tabs. docs/browser/README.md has the whole of it.
// `panes` is what the browser command's door asks main of the panes and pages (browser-requests.ts).
type PaneLookups = Omit<BrowserRequestPorts, 'actions' | 'reads' | 'used'>;

// How the app asks a tab's agent, and when: a main through its chat, queued behind its turn, once its
// tab goes unused; a worker as its next prompt, a Claude screen's or typed into its terminal, once its
// turn ends (tab-idle.ts). `idleMinutes` is the setting, null never asking. `mainOf` is the main a
// worker reports to, told of the tabs it still held when let go of.
type TabAsking = {
  tellMain(slot: number, text: string): void;
  tellWorker(pane: string, text: string): void;
  mainOf(pane: string): number;
  idleMinutes(): number | null;
};

const SWEEP_MS = 60_000;

// `joined` is true while this screen is joined to a host: its projects' tabs are not ours to save.
export function browserActions(table: Channels, main: Omit<BrowserViewsMain, 'localFile'>, panes: PaneLookups, asking: TabAsking, joined: () => boolean) {
  // Before the app is ready, as Electron asks, which main.ts calls this before. Standard, so an .html
  // file's relative addresses resolve, and fetch reaches the files beside it (local-files.ts).
  protocol.registerSchemesAsPrivileged([{ scheme: LOCAL_SCHEME, privileges: { standard: true, supportFetchAPI: true, stream: true } }]);
  const local = localFiles((url) => net.fetch(url), homedir());
  // A page's window that is no web page is denied before it opens (browser-views.ts).
  const views = browserViews({ ...main, localFile: local.respond }, {
    opened: (projectPath, url, opener) => void open.call({ projectPath, url, opener }),
    closed: (projectPath, tab, opener) => void close.call({ projectPath, tab, opener }),
    changed: (projectPath, state) => memory.saw(projectPath, state),
  });
  // Each project's tabs, reopened through browser.open and browser.switch the first time its browser
  // is on screen (tab-memory.ts). Beside the sign-ins in userData, never the project's .dashboard,
  // which is committed: a signed-in address does not belong in a repository (browser-decision-15).
  const tabsFile = path.join(app.getPath('userData'), TABS_FILE);
  const memory = tabMemory({
    read: () => readText(tabsFile),
    write: (text) => replaceFile(tabsFile, text),
    open: async (projectPath, url) => {
      const answer = await open.call({ projectPath, url });
      return 'tab' in answer ? answer.tab : null;
    },
    show: (projectPath, tab) => switchTab.call({ projectPath, tab }),
    current: (projectPath) => views.ports.browserOf(projectPath),
    joined,
  });
  const page = browserPage(views.pages, views.ports.allBrowsers, browserFileFolder(app.getPath('userData')));
  // The folder screenshots were saved in before browser-files/, which nothing clears any more.
  void rm(path.join(app.getPath('userData'), 'browser-screenshots'), { recursive: true, force: true }).catch(() => undefined);
  const isFile = async (file: string): Promise<boolean> => (await firstFile([file])) !== undefined;
  // Every state kept is seen by the idle clock, so it knows who opened each tab (tab-idle.ts).
  const clock = tabClock();
  const keep: BrowserPorts['keep'] = (projectPath, state) => {
    views.ports.keep(projectPath, state);
    clock.seen(state, Date.now());
  };
  const place: BrowserPorts['place'] = (placed) => {
    views.ports.place(placed);
    // Turned off, every reopening is refused, and the empty browser left would be saved over the list.
    if (placed !== null && isCommandOn('browser', placed.projectPath)) void memory.shown(placed.projectPath);
  };
  const ports: BrowserPorts = {
    ...views.ports, ...page.ports, isFile, serveLocal: local.serve, keep, place, leaving: memory.letGo, tellMain: asking.tellMain, mainOf: asking.mainOf,
  };
  // An agent that does not answer keeps its tab: a question is asked once and nothing closes on a timer.
  setInterval(whileOn('idle-tabs', () => {
    const minutes = asking.idleMinutes();
    const browsers = new Map([...views.ports.allBrowsers()].filter(([project]) => isTimerOn('idle-tabs', project)));
    const questions = clock.due(browsers, Date.now(), views.shown(), minutes);
    for (const { main: slot, tabs } of questions) asking.tellMain(slot, idleQuestion(tabs, minutes ?? 0));
  }), SWEEP_MS).unref();
  // Each change to the settings' proxy main keeps; a session's first tab gives it the proxy at launch.
  const proxy = bind(browserProxy, ports);
  const open = bind(browserOpen, ports);
  const close = bind(browserClose, ports);
  const reset = bind(browserReset, ports);
  const release = bind(browserRelease, ports);
  const navigate = bind(browserNavigate, ports);
  const step = bind(browserStep, ports);
  const switchTab = bind(browserSwitch, ports);
  registerActions(table, [
    open, close, switchTab, navigate, step, bind(browserShow, ports),
    bind(browserHide, ports), bind(browserFocus, ports), reset, bind(browserRevoke, ports),
  ]);
  // A read, so no action: the tabs a page built after they were opened draws.
  table.handle('browser:read', (_screen, projectPath: unknown) => views.ports.browserOf(String(projectPath)));
  const actions: BrowserRequestPorts['actions'] = {
    open, release, close, navigate, step, claim: bind(browserClaim, ports), resize: bind(browserResize, ports),
    click: bind(browserClick, ports), type: bind(browserType, ports), press: bind(browserPress, ports),
    upload: bind(browserUpload, ports), eval: bind(browserEval, ports),
  };
  return {
    owns: views.owns,
    useProxy: (next: BrowserProxy | null): void => void proxy.call({ proxy: next }),
    reset,
    // The browser was turned off for some projects: their tabs go as a closed project's do, their
    // sign-ins and the person's list of tabs staying for when it is on again.
    closeTurnedOff(): void {
      for (const [projectPath, { tabs }] of views.ports.allBrowsers()) if (tabs.length > 0 && !isCommandOn('browser', projectPath)) void reset.call({ projectPath });
    },
    // The quit was answered Quit: the tabs the window takes down with it are not closed by the person.
    quitting: memory.stop,
    // Every tab the pane holds back to the user, still open, and its main told which: the pane released,
    // finished, its agent exited, or another agent started in it.
    letGo: (pane: string): void => void release.call({ pane }),
    // The worker's turn ended with nothing left running: asked about the tabs it still holds.
    turnEnded(pane: string): void {
      const tabs = clock.ended(views.ports.allBrowsers(), pane, views.shown());
      if (tabs.length > 0) asking.tellWorker(pane, turnEndQuestion(tabs));
    },
    requests: (otherwise: (request: SessionRequest) => Promise<SessionReply>) => browserRequests({
      ...panes, actions, reads: page.reads, used: (pane, tab) => clock.calledOn(views.ports.allBrowsers(), pane, tab, Date.now()),
    }, otherwise),
  };
}
