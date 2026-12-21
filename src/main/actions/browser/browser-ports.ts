import type { BrowserPlacement, BrowserState, BrowserStep, ViewportSize } from '../../../shared/browser/browser';
import type { Refused } from '../../../shared/app/bridge';
import type { BrowserProxy } from '../../../shared/browser/proxy';
import type { KeyEvent } from '../../browser/page-keys';

// What the browser actions do to the views, handed to them by browser-views.ts, the one module that
// holds a WebContentsView, and browser-page.ts, the one that drives a page's content. Nothing here
// decides anything: every rule is in the actions, browser-tabs.ts and browser-holds.ts, so each action
// is tested against a fake of these (browser-fixture.ts).

// An element a snapshot named: its DOM node, in the protocol session of the frame it is in, '' for
// the page's own and same-process frames, a frame from another site's own session for one of its.
export type PageNode = { session: string; node: number };

// What an agent does in a page, on an element a snapshot named, or text or a key to the page, where
// its own focus is: an editor such as CodeMirror, whose content no snapshot names.
export type PageAct =
  | { kind: 'click'; node: PageNode }
  | { kind: 'type'; node: PageNode | null; text: string }
  | { kind: 'press'; key: KeyEvent; node: PageNode | null }
  | { kind: 'upload'; node: PageNode; files: readonly string[] };

// How `browser eval` runs its script: once `waitFor` matches and then `until` is true, each waited on
// for `timeout` seconds (10 when null), its answer written to the file `out` names when there is one,
// in the frame of the last snapshot `frame` names (f1), or the page itself when null.
export type ScriptOptions = { waitFor: string | null; until: string | null; timeout: number | null; out: string | null; frame: string | null };

export type BrowserPorts = {
  browserOf(projectPath: string): BrowserState;
  // Every project's tabs, for a door that names a tab by its id alone: the browser command.
  allBrowsers(): ReadonlyMap<string, BrowserState>;
  // The project's tabs as they now are: kept, sent to the window, and the view on screen put right.
  keep(projectPath: string, state: BrowserState): void;
  // A new tab's view, loading `url`; answers the tab's id.
  makeView(projectPath: string, url: string): number;
  dropView(id: number): void;
  // The project's tabs go from this screen without the person closing them (browser.reset): the list
  // the next launch reopens stays as it was (tab-memory.ts).
  leaving(projectPath: string): void;
  load(id: number, url: string): void;
  step(id: number, step: BrowserStep): void;
  // The project whose tab on screen is drawn, and where; null draws none.
  place(placed: BrowserPlacement | null): void;
  focus(id: number): void;
  // The page laid out as if its window were this size, or as the view is again for null.
  emulate(id: number, size: ViewportSize | null): Promise<void>;
  // The element refs the tab's last snapshot handed out, each to its DOM node.
  refsOf(id: number): ReadonlyMap<string, PageNode>;
  act(id: number, act: PageAct): Promise<void>;
  // What has focus in the page when it takes text, as its tag and name (`textarea "Query"`); null
  // when nothing that takes text has: `type` with no ref would put its text nowhere.
  focusedField(id: number): Promise<string | null>;
  // What changed on the page since the agent last saw it, once it settles after an act on the node
  // (page-changes.ts): the lines click, type and press answer under their own.
  changesAfter(id: number, target: PageNode | null): Promise<string>;
  // Whether the node is an <input type=file>, and if so whether it takes more than one file.
  fileInputOf(id: number, node: PageNode): Promise<{ multiple: boolean } | null>;
  // Whether a click on the node submits its form, which `upload` refuses rather than click.
  submitsForm(id: number, node: PageNode): Promise<boolean>;
  // The node clicked, and the file input whose chooser that opened, caught before any dialog shows;
  // null when no chooser opened.
  chooserOf(id: number, node: PageNode): Promise<{ node: PageNode; multiple: boolean } | null>;
  // A message into that page's main session, queued behind its turn: the tabs a pane let go of left open.
  tellMain(slot: number, text: string): void;
  // The page whose main a worker pane reports to: the one that dispatched it, which may be another
  // project's (session-requests.ts's mainOf).
  mainOf(pane: string): number;
  // Whether a file is there to upload: a regular file this user can see.
  isFile(file: string): Promise<boolean>;
  // The address a file or folder on this disk is served at, granted to the tabs, or why it is not
  // (local-files.ts).
  serveLocal(file: string): Promise<string | Refused>;
  // The script run in the page once its waits are met: the line saying what it answered or where the
  // answer was saved, or why it was not.
  runScript(id: number, script: string, options: ScriptOptions): Promise<string | Refused>;
  // A new proxy for every project's browser to send its listed hosts through: each session given its
  // PAC script, with its open connections closed so none is reused past the change.
  useProxy(proxy: BrowserProxy | null): Promise<void>;
};
