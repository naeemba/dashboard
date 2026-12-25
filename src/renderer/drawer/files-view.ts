import type { DashboardBridge } from '../../shared/app/bridge';
import { baseName } from '../../shared/app/base-name';
import { isViewOn } from '../../shared/features/features';
import { failureText } from '../../shared/errors/failure';
import { closeTab, NO_FILE_TABS, openTab, reopenTab, scrolledTab, stepTab, tabKey, type FileTab, type FileTabs } from '../../shared/drawer/file-tabs';
import type { ViewerReply } from '../../shared/drawer/drawer';
import type { FilesCommand } from '../../shared/keys/files-actions';
import { icon } from '../app/icons';
import { answerKeys, type ClosedBy } from '../app/overlay';
import { diffOverlay, type DiffViewer } from './diff-viewer';
import type { ViewerHost } from './doc-viewer';
import type { LineComment } from './line-comments';
import { showFile } from './open-in-viewer';

// A project's Files view: a row of tabs, one per open file, over the file in front, drawn read only by
// the viewer the drawer used to open over the page (drawer-decision-10). A tab's file is read the first
// time it is shown and again each time something opens it, so it is as it is on the disk then; walking
// the tabs keeps each as it was, folds and all. What opens, closes and comes forward is file-tabs.ts's.
// A tab with a `diff` shows the file's changes on the branch checked out there (diff-viewer.ts).
export type FilesView = {
  element: HTMLElement;
  // The file in its tab, read now: brought forward when open, else opened beside the tab in front.
  // `line` scrolls there and marks it.
  open(path: string, line?: number): void;
  // The changes to `name` on the branch checked out in `root`, in a tab of its own, read now and opened on
  // `comment` when one is given.
  openDiff(root: string, name: string, comment?: LineComment): void;
  run(command: FilesCommand): void;
  // The keyboard to the tab in front, back where it was scrolled to.
  focus(): void;
  state(): FileTabs;
  restore(state: FileTabs): void;
  statusLabel(): string;
};

type FilesPorts = {
  bridge: Pick<DashboardBridge, 'readForViewer' | 'openExternal' | 'readChangeDiff' | 'hasCode' | 'openCode'>;
  projectPath: string;
  // The viewer's Edit row: the file in the project's nvim.
  edit(path: string): void;
  // The comments waiting on the branch checked out in `root`, sent to its agent.
  sendComments(root: string): void;
  onError(message: string): void;
  onNotice(message: string): void;
  // A tab opened, closed, walked to or scrolled: the status bar and the saved layout follow.
  onChanged(): void;
};

export function createFilesView(ports: FilesPorts): FilesView {
  const element = document.createElement('div');
  element.className = 'files';
  element.tabIndex = -1;
  const strip = document.createElement('div');
  strip.className = 'browser-tabs';
  const empty = document.createElement('p');
  empty.className = 'files-empty';
  empty.textContent = 'No file open. A file opened from Explorer, quick open or a link on the Claude screen opens here, in a tab.';
  element.append(strip, empty);

  let tabs: FileTabs = NO_FILE_TABS;
  // Each open tab's sheet by its key, built the first time it is shown.
  const sheets = new Map<string, HTMLElement>();
  // Each sheet's reads are numbered, so an older one answering last does not draw over a newer one.
  const reads = new WeakMap<HTMLElement, number>();
  // What the viewer drawn in each sheet does with Enter and its other keys, and what it does once put
  // away (a PDF's blob let go), replaced on each read.
  const handlers = new WeakMap<HTMLElement, { enter?: () => void; keys?: (event: KeyboardEvent) => void; closed?: (by: ClosedBy) => void }>();

  // The diff drawn in each sheet, asked for the line its keys are on as a newer read replaces it.
  const diffs = new WeakMap<HTMLElement, DiffViewer>();

  const front = (): FileTab | undefined => tabs.tabs[tabs.active];

  function shownName(path: string): string {
    const inside = path.startsWith(ports.projectPath) && /^[\\/]/.test(path.slice(ports.projectPath.length));
    return inside ? path.slice(ports.projectPath.length + 1) : path;
  }

  // Where the viewer draws a tab's file: into its sheet, with Enter and the viewer's own keys heard
  // there. Nothing puts a tab away but the close key, so the close it hands back does nothing; what
  // was drawn before is put away when a read draws over it, or its tab closes.
  function hostOn(sheet: HTMLElement): ViewerHost {
    return {
      closes: false,
      show(_name, shown, { enter, keys, closed, head } = {}) {
        handlers.get(sheet)?.closed?.('key');
        sheet.replaceChildren(...(head === undefined ? [] : [head]), shown);
        handlers.set(sheet, { enter, keys, closed });
        return () => undefined;
      },
    };
  }

  function addSheet(key: string): HTMLElement {
    const sheet = document.createElement('div');
    sheet.className = 'files-sheet';
    sheet.tabIndex = 0;
    sheet.hidden = true;
    answerKeys(sheet, (key) => { if (key === 'Enter') handlers.get(sheet)?.enter?.(); });
    sheet.addEventListener('keydown', (event) => handlers.get(sheet)?.keys?.(event));
    sheet.addEventListener('scrollend', () => {
      if (sheet.hidden) return;
      const index = tabs.tabs.findIndex((tab) => tabKey(tab) === key);
      const next = scrolledTab(tabs, index, sheet.scrollTop);
      if (next === tabs) return;
      tabs = next;
      ports.onChanged();
    });
    element.append(sheet);
    sheets.set(key, sheet);
    return sheet;
  }

  // What the Edit row at the top of a file's viewer does, null with nvim off: there is no row then.
  const editOf = (path: string): (() => void) | null => (isViewOn('nvim', ports.projectPath) ? () => ports.edit(path) : null);

  function read(tab: Pick<FileTab, 'path' | 'diff'>, sheet: HTMLElement, target?: number | LineComment): void {
    const { path, diff } = tab;
    const ticket = (reads.get(sheet) ?? 0) + 1;
    reads.set(sheet, ticket);
    const edit = editOf(path);
    const show = (reply: ViewerReply, at?: number): void => showFile(baseName(path), path, reply, edit, (url) => ports.bridge.openExternal(url), at, hostOn(sheet));
    const drawn = diff === undefined
      ? ports.bridge.readForViewer(path).then((reply) => () => show(reply, typeof target === 'number' ? target : undefined))
      : readDiff(diff, path, sheet, show, typeof target === 'object' ? target : undefined);
    drawn.then((draw) => {
      if (reads.get(sheet) !== ticket || !sheet.isConnected) return;
      const before = diffs.get(sheet);
      const keysAt = before?.line() ?? null;
      draw();
      // With a target the viewer has scrolled to it, which the sheet's scrollend keeps; a diff opened for the
      // first time has gone to its first change.
      const scroll = tabs.tabs.find((each) => tabKey(each) === tabKey(tab))?.scroll ?? 0;
      if (target !== undefined || (diff !== undefined && scroll === 0 && before === undefined)) return;
      sheet.scrollTop = scroll;
      diffs.get(sheet)?.keysInSight(keysAt);
    }, (error: unknown) => {
      if (reads.get(sheet) !== ticket || !sheet.isConnected) return;
      // Said in the sheet too: a tab restored onto a file that has gone would otherwise stay blank.
      const message = `Could not read ${shownName(path)}: ${failureText(error)}`;
      show({ unshown: message });
      ports.onError(message);
    });
  }

  // A file's changes, answered as what draws them once the read is known to be the newest.
  async function readDiff(root: string, path: string, sheet: HTMLElement, show: (reply: ViewerReply) => void, comment?: LineComment): Promise<() => void> {
    const name = path.slice(root.length + 1);
    // A VS Code that cannot be asked about is one row fewer, never a diff not shown.
    const [reply, hasCode] = await Promise.all([ports.bridge.readChangeDiff(root, name), ports.bridge.hasCode().catch(() => false)]);
    if ('unshown' in reply) {
      // No lines to compare, but maybe a file to look at: an image the branch added, a script made runnable.
      const file = await ports.bridge.readForViewer(path).catch(() => reply);
      return () => {
        diffs.delete(sheet);
        show('unshown' in file ? reply : file);
        if ('text' in file) ports.onNotice(reply.unshown);
      };
    }
    return () => void diffs.set(sheet, diffOverlay({ name, root, branch: reply.branch, patch: reply.patch, comment }, {
      edit: editOf(path),
      openFile: (at) => open(path, at ?? undefined),
      openCode: hasCode ? (at) => openCode(root, name, at) : null,
      send: () => ports.sendComments(root),
    }, hostOn(sheet)));
  }

  function openCode(root: string, name: string, line: number | null): void {
    ports.bridge.openCode(root, name, line).then(
      (reply) => { if (reply !== null) ports.onError(reply.refused); },
      (error: unknown) => ports.onError(`Could not open VS Code: ${failureText(error)}`),
    );
  }

  function openIn(tab: Pick<FileTab, 'path' | 'diff'>, target?: number | LineComment): void {
    read(tab, sheets.get(tabKey(tab)) ?? addSheet(tabKey(tab)), target);
    change(openTab(tabs, tab.path, 0, tab.diff));
  }
  const open = (path: string, line?: number): void => openIn({ path }, line);

  function tabElement({ path, diff }: FileTab, index: number): HTMLElement {
    const item = document.createElement('div');
    item.className = 'browser-tab files-tab';
    item.classList.toggle('active', index === tabs.active);
    item.title = diff === undefined ? path : `Changes to ${path}`;
    const name = document.createElement('span');
    name.textContent = baseName(path);
    item.append(icon(diff === undefined ? 'file' : 'branch'), name);
    item.addEventListener('click', () => change({ ...tabs, active: index }));
    return item;
  }

  function draw(): void {
    strip.replaceChildren(...tabs.tabs.map((tab, index) => tabElement(tab, index)));
    strip.hidden = tabs.tabs.length === 0;
    empty.hidden = tabs.tabs.length > 0;
    const shown = front();
    for (const [key, sheet] of sheets) sheet.hidden = shown === undefined || key !== tabKey(shown);
    if (shown === undefined) return;
    let sheet = sheets.get(tabKey(shown));
    if (sheet === undefined) {
      sheet = addSheet(tabKey(shown));
      read(shown, sheet);
    }
    sheet.hidden = false;
    // A sheet out of sight loses its place; the tab's own is put back.
    sheet.scrollTop = shown.scroll;
  }

  function focus(): void {
    const shown = front();
    (shown === undefined ? element : sheets.get(tabKey(shown)) ?? element).focus();
  }

  // A closed tab's sheet goes with it. Drawn by the caller: a restore waits for the view to be shown,
  // so a project left on another view reads no file at launch.
  function apply(next: FileTabs): void {
    tabs = next;
    for (const [key, sheet] of sheets) {
      if (tabs.tabs.some((tab) => tabKey(tab) === key)) continue;
      handlers.get(sheet)?.closed?.('key');
      sheet.remove();
      sheets.delete(key);
    }
  }

  function change(next: FileTabs): void {
    apply(next);
    draw();
    focus();
    ports.onChanged();
  }

  return {
    element,
    open,
    openDiff: (root, name, comment) => openIn({ path: `${root}/${name}`, diff: root }, comment),
    run(command) {
      if (command === 'tab-next' || command === 'tab-previous') return change(stepTab(tabs, command === 'tab-next' ? 1 : -1));
      if (command === 'tab-close') return change(closeTab(tabs));
      change(reopenTab(tabs));
    },
    focus() {
      draw();
      focus();
    },
    state: () => tabs,
    restore: apply,
    statusLabel() {
      const shown = front();
      if (shown === undefined) return 'no file';
      return shown.diff === undefined ? shownName(shown.path) : `changes to ${shownName(shown.path)}`;
    },
  };
}
