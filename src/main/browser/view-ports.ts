import type { BrowserState, ViewportSize } from '../../shared/browser/browser';
import type { BrowserProxy } from '../../shared/browser/proxy';
import type { Settings } from '../../shared/settings/settings';
import type { BrowserPorts } from '../actions/browser/browser-ports';
import type { BrowserPagePorts } from './browser-page';
import type { PageLog } from './page-log';
import type { LoadFailure } from './page-loaded';

// What the browser's views and everything that drives them agree on, with nothing of Electron in it: the
// views themselves are electron/browser-views.ts's, handed to core by main.ts (app-rule-3).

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

// A page that does not answer the protocol in this long, a hung script, is said to be so.
export const PROTOCOL_SECONDS = 15;

// What send throws for a page that has not answered in its wait, so browser-page.ts stops a script
// still running then, not left to run on beside the next one.
export class PageTimeout extends Error {
  constructor(id: number, method: string, readonly seconds: number) {
    super(`tab ${id} did not answer ${method} in ${seconds} seconds`);
  }
}

// The ports the views give the actions; the page's own are browser-page.ts's, and isFile and
// serveLocal are browser-actions.ts's.
export type ViewPorts = Omit<BrowserPorts, keyof BrowserPagePorts | 'isFile' | 'serveLocal' | 'tellMain' | 'mainOf' | 'leaving'>;

// What the views ask of core as they go.
export type BrowserViewsCore = {
  keys(): Settings['keys'];
  // The settings' browser.proxy, read live: a session is given it by its first tab and on each change.
  proxy(): BrowserProxy | null;
  // The answer to a request of LOCAL_SCHEME, a file a tab was given (local-files.ts).
  localFile(request: { url: string }): Promise<Response>;
};

// What a page does to its tabs, each a browser action: a new window opened, which is a tab
// (browser.open), with the tab that opened it, and itself closed (browser.close), with the tab that
// opened it, if one did. `changed` hears every change to a project's tabs, an action's or the page's
// own, for the list the next launch reopens (tab-memory.ts).
export type BrowserPageDoors = {
  opened(projectPath: string, url: string, opener: number): void;
  closed(projectPath: string, tab: number, opener: number | null): void;
  changed(projectPath: string, state: BrowserState): void;
};

// The views as core is handed them: made with what they ask of it and the doors a page's own doings
// come in by. `shown` is the tab on screen, for the idle clock (tab-idle.ts).
export type MakeBrowserViews = (core: BrowserViewsCore, page: BrowserPageDoors) => { ports: ViewPorts; pages: PagePorts; shown(): number | null };
