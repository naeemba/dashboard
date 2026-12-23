import { session, WebContentsView, type BrowserWindow, type WebContents } from 'electron';
import { NO_TABS, type BrowserBounds, type BrowserPlacement, type BrowserState, type BrowserTab, type ViewportSize } from '../../shared/browser/browser';
import { MANAGER_BROWSER_PATH } from '../../shared/manager/manager';
import { leavingKey } from './browser-keys';
import type { Settings } from '../../shared/settings/settings';
import type { BrowserPorts } from '../actions/browser/browser-ports';
import type { BrowserPagePorts } from './browser-page';
import { isBrowsable } from './address';
import { LOCAL_SCHEME } from './local-files';
import { appLoad, keyboardOwner, keyboardTaken, mayAsk, partitionOf, shownTab, viewBounds, withTabChange, zoomedBounds } from './browser-tabs';
import { pageLog, requestFailure, type PageLog } from './page-log';
import { setTimeout as delay } from 'node:timers/promises';
import { loadFailure, pageLoaded, type LoadFailure } from './page-loaded';
import { pageLandings } from './page-landings';
import { proxyConfig, proxyFailureTitle, type BrowserProxy } from '../../shared/browser/proxy';

// The one module that holds a WebContentsView, a tab each. The browser actions reach the views only
// through the ports below and every door reaches them only through the actions (actions-rule-1);
// bypasses.test.ts keeps every view's construction here. Main-process wiring: every rule it follows is in
// browser-tabs.ts, browser-keys.ts and the actions.

export type BrowserViewsMain = {
  window(): BrowserWindow | undefined;
  keys(): Settings['keys'];
  // The settings' browser.proxy, read live: a session is given it by its first tab and on each change.
  proxy(): BrowserProxy | null;
  // The answer to a request of LOCAL_SCHEME, a file a tab was given (local-files.ts).
  localFile(request: Request): Promise<Response>;
};

// What browser-page.ts drives a page's content with: the DevTools protocol, the view's own size, and
// what the page logged. The protocol goes through the tab's own webContents.debugger, never a
// --remote-debugging-port, which would hand the app's window and terminals to anyone who asks. A
// session of '' is the page's own; another is a frame from another site's, which page-frames.ts
// attaches to and names.
export type PagePorts = {
  // Throws PageTimeout past `seconds`, the protocol's own 15 when none are named.
  send(id: number, method: string, parameters?: Record<string, unknown>, session?: string, seconds?: number): Promise<unknown>;
  // The view's size, hidden as an agent's tab is too: where it was last drawn, else what it was made at.
  size(id: number): ViewportSize;
  logOf(id: number): PageLog | undefined;
  // Settles once the tab's page has stopped loading, or at once when it is not loading.
  loaded(id: number): Promise<void>;
  // Why the last load an action began in the tab failed, once it ends; null when it loaded, is still
  // loading after a read's wait, or there was none.
  landed(id: number): Promise<LoadFailure | null>;
  // The same, at once: null too while that load is still on its way.
  failure(id: number): LoadFailure | null;
  // The parameters of the next protocol event of that method from the session, or null past `ms`.
  next(id: number, method: string, ms: number, session?: string): Promise<Record<string, unknown> | null>;
  // The parameters of every event of that method the session sends while `run` goes: what a command
  // sends before it answers, as Target.setAutoAttach does each frame it attaches to.
  heard(id: number, session: string, method: string, run: () => Promise<unknown>): Promise<Record<string, unknown>[]>;
};

// A protocol event as the debugger hands it on: the page's own with a session of ''.
type DebuggerMessage = (event: unknown, method: string, parameters: Record<string, unknown>, session?: string) => void;

// Each event of that method from the session handed to `heard` until the answer is called.
function listen(contents: WebContents, session: string, method: string, heard: (parameters: Record<string, unknown>) => void): () => void {
  const message: DebuggerMessage = (_event, name, parameters, from = '') => {
    if (name === method && from === session) heard(parameters);
  };
  contents.debugger.on('message', message);
  return () => { contents.debugger.off('message', message); };
}

// What send throws for a page that has not answered in its wait, so browser-page.ts stops a script
// still running then, not left to run on beside the next one.
export class PageTimeout extends Error {
  constructor(id: number, method: string, readonly seconds: number) {
    super(`tab ${id} did not answer ${method} in ${seconds} seconds`);
  }
}

// The ports the views give the actions; the page's own are browser-page.ts's, and isFile and
// serveLocal are browser-actions.ts's.
type ViewPorts = Omit<BrowserPorts, keyof BrowserPagePorts | 'isFile' | 'serveLocal' | 'tellMain' | 'mainOf' | 'leaving'>;

// The size a tab is laid out at before it was ever on screen, an agent's tab: a laptop's window.
const UNPLACED: BrowserBounds = { x: 0, y: 0, width: 1280, height: 800 };
// A page that does not answer the protocol in this long, a hung script, is said to be so.
export const PROTOCOL_SECONDS = 15;
// How long a read waits for a page still loading before it reads the page as it is (page-loaded.ts).
const LOAD_WAIT = 10_000;
// The promise's value, or `otherwise` past LOAD_WAIT; the timer is stopped once either comes.
function withinLoadWait<T>(promise: Promise<T>, otherwise: T): Promise<T> {
  const timer = new AbortController();
  const late = delay(LOAD_WAIT, otherwise, { signal: timer.signal }).catch(() => otherwise);
  return Promise.race([promise, late]).finally(() => timer.abort());
}

// What a page does to its tabs, each a browser action: a new window opened, which is a tab
// (browser.open), with the tab that opened it, and itself closed (browser.close), with the tab that
// opened it, if one did. `changed` hears every change to a project's tabs, an action's or the page's
// own, for the list the next launch reopens (tab-memory.ts).
export type BrowserPageDoors = {
  opened(projectPath: string, url: string, opener: number): void;
  closed(projectPath: string, tab: number, opener: number | null): void;
  changed(projectPath: string, state: BrowserState): void;
};

export function browserViews(main: BrowserViewsMain, page: BrowserPageDoors) {
  const browsers = new Map<string, BrowserState>();
  const views = new Map<number, WebContentsView>();
  let placed: BrowserPlacement | null = null;
  // Where the last tab on screen was drawn, for a tab made while none is: the size the page will get.
  let lastBounds = UNPLACED;
  let lastId = 0;
  const logs = new Map<number, PageLog>();
  // The window a page's window.open made and the tab that opened it, held for the browser.open call
  // that makes its tab: the next view made takes it rather than making contents of its own. That
  // happens inside `page.opened` only because `bind`'s `call` awaits nothing before `run`.
  let adopting: { contents: WebContents; opener: number } | null = null;
  // Each partition's permission rule is set once, by its first tab, and its proxy then and on each
  // change: the proxy each was last given, which its tabs' loads wait for, so a listed host's first
  // load never goes direct.
  const ruled = new Map<string, Promise<void>>();
  // The tabs a load no page started (the app's: an address, back, forward, reload) is on its way in,
  // which take the keyboard uninvited (keyboardTaken); each is let go once its page commits.
  const loading = new Set<number>();
  // Where each view was last put, so a title ticking every second touches no view.
  const drawn = new Map<number, string>();
  // What the last load an action began in each tab came to (page-landings.ts).
  const { land, forget, landing, failure } = pageLandings();
  // When a new tab's load is begun: once its partition has its proxy.
  const starts = new Map<number, Promise<void>>();
  const begin = (id: number, url: string): Promise<LoadFailure | null> =>
    views.get(id)?.webContents.loadURL(url).then(() => null, (error: unknown) => loadFailure(url, error, main.proxy())) ?? Promise.resolve(null);
  // The tab the person last put the keyboard in, null for the window's own page, and whether a tab
  // took it while the window did not have it, to be given back when the window gets it again.
  let typing: number | null = null;
  let owed = false;
  // The tab the person just asked for (focus), until it takes the keyboard or the screen says where
  // it is drawn: the ask reaches main a frame before the placement does.
  let asked: number | null = null;
  const watched = new WeakSet<BrowserWindow>();

  // To the local window only: a remote screen has a browser of its own.
  function send(projectPath: string): void {
    const state = browsers.get(projectPath) ?? NO_TABS;
    main.window()?.webContents.send('browser:change', projectPath, state);
    page.changed(projectPath, state);
  }

  // The placed project's tab on screen, every agent's tab drawn off the window but a pixel, and every
  // other one hidden (viewBounds).
  const shown = (): number | null => shownTab(placed?.projectPath ?? null, browsers);

  function apply(): void {
    const onScreen = shown();
    if (placed !== null) lastBounds = placed.bounds;
    const tabs = [...browsers.values()].flatMap((state) => state.tabs);
    for (const tab of tabs) {
      const view = views.get(tab.id);
      if (view === undefined) continue;
      const bounds = viewBounds(tab, tabs, onScreen, placed?.bounds ?? null, view.getBounds());
      const place = JSON.stringify(bounds);
      if (drawn.get(tab.id) === place) continue;
      drawn.set(tab.id, place);
      view.setVisible(bounds !== null);
      if (bounds !== null) view.setBounds(bounds);
    }
  }

  function giveKeyboardBack(): void {
    owed = false;
    const owner = keyboardOwner(typing, shown(), asked);
    (owner === null ? main.window()?.webContents : views.get(owner)?.webContents)?.focus();
  }

  // Where the person puts the keyboard in the window's own page, and the window getting it back.
  function watchWindow(): void {
    const window = main.window();
    if (window === undefined || watched.has(window)) return;
    watched.add(window);
    window.webContents.on('focus', () => { typing = null; });
    window.on('focus', () => { if (owed) setImmediate(giveKeyboardBack); });
  }

  // What the page did by itself, a link followed or a title set: written down, not asked for, so it
  // is no action's. A site that sets the same title every second sends nothing (withTabChange).
  function record(projectPath: string, id: number, change: Partial<Omit<BrowserTab, 'id'>>): void {
    const state = browsers.get(projectPath);
    if (state === undefined) return;
    const next = withTabChange(state, id, change);
    if (next === state) return;
    browsers.set(projectPath, next);
    send(projectPath);
  }

  function wire(projectPath: string, id: number, contents: WebContents, opener: number | null): void {
    // The new window is a tab built from the contents Chromium made for it, so it keeps its
    // `window.opener` and a sign-in popup can hand the sign-in back. It outlives its opener, as a tab
    // does: the opener going elsewhere never takes a half-done sign-in with it.
    contents.setWindowOpenHandler(({ url }) => {
      if (!isBrowsable(url)) return { action: 'deny' };
      return {
        action: 'allow',
        outlivesOpener: true,
        createWindow(options) {
          // Electron passes the contents it made in `webContents`, which its type leaves out. A page
          // that gave up its opener gets none and nothing loads it, so its tab loads the address, and
          // what is returned then is never read.
          const popup = (options as { webContents?: WebContents }).webContents;
          adopting = popup === undefined ? null : { contents: popup, opener: id };
          page.opened(projectPath, url, id);
          adopting = null;
          return popup ?? contents;
        },
      };
    });
    // A page that closes itself (window.close, as a sign-in popup does once it is done) takes its tab
    // with it, and the screen goes back to the tab that opened it. A tab an action dropped has left
    // `views` already.
    contents.once('destroyed', () => { if (views.has(id)) page.closed(projectPath, id, opener); });
    contents.on('page-title-updated', (_event, title) => record(projectPath, id, { title }));
    // A page the proxy did not carry is titled with its host: its title says why instead.
    contents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
      const title = isMainFrame ? proxyFailureTitle(code, main.proxy()) : null;
      if (title !== null) record(projectPath, id, { title });
    });
    // A navigation written down with where the tab's history now stands, for the back and forward buttons.
    const navigated = (change: Partial<Omit<BrowserTab, 'id'>> = {}): void => record(projectPath, id, {
      ...change, canGoBack: contents.navigationHistory.canGoBack(), canGoForward: contents.navigationHistory.canGoForward(),
    });
    contents.on('did-navigate', (_event, url) => {
      navigated({ url });
      // After the focus the commit hands out, which comes before this.
      setImmediate(() => loading.delete(id));
    });
    // A frame's own load ends here too, and adds to the tab's history though the address stays the page's.
    contents.on('did-stop-loading', () => {
      loading.delete(id);
      navigated();
    });
    // Chromium's own word that a load no frame started is under way, heard before the focus it hands out.
    contents.on('did-start-navigation', (start) => { if (appLoad(start)) loading.add(id); });
    // Given back on the next turn: Chromium is still moving it when this is heard, and a focus asked
    // for now is undone.
    contents.on('focus', () => {
      const taken = keyboardTaken({ onScreen: id === shown(), asked: id === asked, loadStarting: loading.has(id), windowFocused: main.window()?.isFocused() ?? false });
      if (id === asked) asked = null;
      if (taken === 'kept') typing = id;
      else if (taken === 'given back') setImmediate(giveKeyboardBack);
      else owed = true;
    });
    contents.on('did-navigate-in-page', (_event, url, isMainFrame) => navigated(isMainFrame ? { url } : {}));
    contents.on('console-message', ({ level, message, sourceId, lineNumber }) => logs.get(id)?.console(level, message, sourceId, lineNumber));
    // A web page has the keyboard to itself. The keys the window's lookup acts on in browser mode are
    // taken off it and handed to the window, which gets the keyboard back with them.
    contents.on('before-input-event', (event, input) => {
      const key = leavingKey(input, main.keys(), projectPath === MANAGER_BROWSER_PATH);
      const window = main.window();
      if (key === null || window === undefined) return;
      event.preventDefault();
      window.webContents.focus();
      window.webContents.send('browser:key', key);
    });
  }

  const ports: ViewPorts = {
    browserOf: (projectPath) => browsers.get(projectPath) ?? NO_TABS,
    allBrowsers: () => browsers,
    keep(projectPath, state) {
      browsers.set(projectPath, state);
      send(projectPath);
      apply();
    },
    makeView(projectPath, url) {
      const id = ++lastId;
      const partition = partitionOf(projectPath);
      // Electron grants a page every permission it asks for unless told otherwise: the camera, the
      // microphone, your location, banners. A check (`Notification.permission`) answers the same.
      if (!ruled.has(partition)) {
        const browserSession = session.fromPartition(partition);
        browserSession.setPermissionRequestHandler((_contents, permission, answer) => answer(mayAsk(permission)));
        browserSession.setPermissionCheckHandler((_contents, permission) => mayAsk(permission));
        // A file named for a tab, served from its grant: a scheme is the session's own, not the app's.
        browserSession.protocol.handle(LOCAL_SCHEME, (request) => main.localFile(request));
        // Every failed request of the partition's tabs, to the tab that made it.
        const failed = (contentsId: number | undefined, method: string, url: string, failure: string | null) => {
          if (failure === null) return;
          const tab = [...views].find(([, each]) => each.webContents.id === contentsId)?.[0];
          if (tab !== undefined) logs.get(tab)?.request(method, url, failure);
        };
        browserSession.webRequest.onCompleted((details) => failed(details.webContentsId, details.method, details.url, requestFailure(details.statusCode, null)));
        browserSession.webRequest.onErrorOccurred((details) => failed(details.webContentsId, details.method, details.url, requestFailure(null, details.error)));
        ruled.set(partition, browserSession.setProxy(proxyConfig(main.proxy())).catch(() => undefined));
      }
      // No preload, so a page has no bridge to call; sandboxed and isolated like any browser tab. A
      // popup is already all that, in its opener's partition, which Electron gave it. No load hands the
      // tab the keyboard (browser-rule-4): Chromium's default takes it out of the window's page for a
      // moment on every agent's open or link followed, however quickly it is given back.
      const popup = adopting;
      adopting = null;
      const view = new WebContentsView(popup === null
        ? { webPreferences: { partition, sandbox: true, contextIsolation: true, nodeIntegration: false, focusOnNavigation: false } }
        : { webContents: popup.contents });
      logs.set(id, pageLog());
      wire(projectPath, id, view.webContents, popup?.opener ?? null);
      watchWindow();
      view.setVisible(false);
      view.setBounds(lastBounds);
      // Added once and never again: viewBounds reads a later id as a view stacked over an earlier one.
      main.window()?.contentView.addChildView(view);
      views.set(id, view);
      if (popup === null) {
        const start = Promise.resolve(ruled.get(partition));
        starts.set(id, start);
        land(id, start.then(() => begin(id, url)));
      }
      return id;
    },
    dropView(id) {
      const view = views.get(id);
      views.delete(id);
      logs.delete(id);
      forget(id);
      starts.delete(id);
      loading.delete(id);
      drawn.delete(id);
      if (view === undefined) return;
      main.window()?.contentView.removeChildView(view);
      if (!view.webContents.isDestroyed()) view.webContents.close();
    },
    async useProxy(next) {
      const config = proxyConfig(next);
      for (const partition of ruled.keys()) {
        const browserSession = session.fromPartition(partition);
        ruled.set(partition, browserSession.setProxy(config).then(() => browserSession.closeAllConnections()).catch(() => undefined));
      }
      await Promise.all(ruled.values());
    },
    // A load that fails shows Chromium's own error page in the tab, which says why better than a bar.
    load: (id, url) => { land(id, begin(id, url)); },
    step(id, step) {
      const contents = views.get(id)?.webContents;
      if (contents === undefined) return;
      forget(id);
      ({ back: () => contents.navigationHistory.goBack(), forward: () => contents.navigationHistory.goForward(), reload: () => contents.reload() })[step]();
    },
    // The keyboard goes back to the window with the view, so it is never left in a page nobody sees.
    place(next) {
      placed = next === null ? null : { ...next, bounds: zoomedBounds(next.bounds, main.window()?.webContents.getZoomFactor() ?? 1) };
      asked = null;
      apply();
      if (next === null) main.window()?.webContents.focus();
    },
    // The person's own ask, so a load on its way no longer gives the keyboard back.
    focus(id) {
      loading.delete(id);
      asked = id;
      views.get(id)?.webContents.focus();
    },
  };

  // The tab's protocol, attached on its first use and kept for the tab's life.
  const pages: PagePorts = {
    async send(id, method, parameters, session = '', seconds = PROTOCOL_SECONDS) {
      const contents = views.get(id)?.webContents;
      if (contents === undefined) throw new Error(`tab ${id} is closed`);
      if (!contents.debugger.isAttached()) contents.debugger.attach('1.3');
      let timer: NodeJS.Timeout | undefined;
      const late = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new PageTimeout(id, method, seconds)), seconds * 1000);
      });
      try {
        return await Promise.race([contents.debugger.sendCommand(method, parameters, session === '' ? undefined : session), late]);
      } finally {
        clearTimeout(timer);
      }
    },
    size(id) {
      const { width, height } = views.get(id)?.getBounds() ?? UNPLACED;
      return { width, height };
    },
    logOf: (id) => logs.get(id),
    // A tab just opened waits on its proxy before its load begins, so that start is waited for first.
    loaded: (id) => withinLoadWait(starts.get(id) ?? Promise.resolve(), undefined).then(() => pageLoaded(views.get(id)?.webContents, LOAD_WAIT)),
    landed: (id) => withinLoadWait(landing(id), null),
    failure,
    next(id, method, ms, session = '') {
      const contents = views.get(id)?.webContents;
      if (contents === undefined) return Promise.resolve(null);
      return new Promise((resolve) => {
        const timer = setTimeout(() => done(null), ms);
        const stop = listen(contents, session, method, done);
        function done(answer: Record<string, unknown> | null): void {
          clearTimeout(timer);
          stop();
          resolve(answer);
        }
      });
    },
    async heard(id, session, method, run) {
      const contents = views.get(id)?.webContents;
      if (contents === undefined) throw new Error(`tab ${id} is closed`);
      const found: Record<string, unknown>[] = [];
      const stop = listen(contents, session, method, (parameters) => found.push(parameters));
      try {
        await run();
      } finally {
        stop();
      }
      return found;
    },
  };

  return {
    ports,
    pages,
    // The tab on screen, for the idle clock (tab-idle.ts).
    shown,
    // Whether a contents is one of the browser's tabs, for the window's navigation rule.
    owns: (contents: WebContents): boolean => [...views.values()].some((view) => view.webContents === contents),
  };
}
