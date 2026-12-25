import type { DashboardBridge } from '../../shared/app/bridge';
import { baseName } from '../../shared/app/base-name';
import { failureText } from '../../shared/errors/failure';
import { closeTab, NO_FILE_TABS, openTab, reopenTab, scrolledTab, stepTab, type FileTab, type FileTabs } from '../../shared/drawer/file-tabs';
import type { ViewerReply } from '../../shared/drawer/drawer';
import type { FilesCommand } from '../../shared/keys/files-actions';
import { icon } from '../app/icons';
import type { OpenCode } from './file-doors';
import { showFile } from './open-in-viewer';
import { sheetHost, type SheetHost } from './sheet-host';

// A project's Files view: a row of tabs, one per open file, over the file in front, drawn read only by
// the viewer the drawer used to open over the page (drawer-decision-10). A tab's file is read the first
// time it is shown and again each time something opens it, so it is as it is on the disk then; walking
// the tabs keeps each as it was, folds and all. What opens, closes and comes forward is file-tabs.ts's.
// A file's changes are not a tab: they are read beside the worker (diff-panel.ts).
export type FilesView = {
  element: HTMLElement;
  // The file in its tab, read now: brought forward when open, else opened beside the tab in front.
  // `line` scrolls there and marks it.
  open(path: string, line?: number): void;
  run(command: FilesCommand): void;
  // The keyboard to the tab in front, back where it was scrolled to.
  focus(): void;
  state(): FileTabs;
  restore(state: FileTabs): void;
  statusLabel(): string;
};

type FilesPorts = {
  bridge: Pick<DashboardBridge, 'readForViewer' | 'openExternal'>;
  projectPath: string;
  // The viewer's Edit row: the file in the project's nvim.
  edit(path: string): void;
  openCode: OpenCode;
  onError(message: string): void;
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
  // Each open tab's sheet by its file, built the first time it is shown.
  const sheets = new Map<string, HTMLElement>();
  // Each sheet's reads are numbered, so an older one answering last does not draw over a newer one.
  const reads = new WeakMap<HTMLElement, number>();
  // Where the viewer draws each sheet's file; it is put away (a PDF's blob let go) as its tab closes.
  const hosts = new WeakMap<HTMLElement, SheetHost>();

  const front = (): FileTab | undefined => tabs.tabs[tabs.active];

  function shownName(path: string): string {
    const inside = path.startsWith(ports.projectPath) && /^[\\/]/.test(path.slice(ports.projectPath.length));
    return inside ? path.slice(ports.projectPath.length + 1) : path;
  }

  function addSheet(key: string): HTMLElement {
    const sheet = document.createElement('div');
    sheet.className = 'files-sheet';
    sheet.tabIndex = 0;
    sheet.hidden = true;
    hosts.set(sheet, sheetHost(sheet));
    sheet.addEventListener('scrollend', () => {
      if (sheet.hidden) return;
      const index = tabs.tabs.findIndex((tab) => tab.path === key);
      const next = scrolledTab(tabs, index, sheet.scrollTop);
      if (next === tabs) return;
      tabs = next;
      ports.onChanged();
    });
    element.append(sheet);
    sheets.set(key, sheet);
    return sheet;
  }

  function read(path: string, sheet: HTMLElement, line?: number): void {
    const ticket = (reads.get(sheet) ?? 0) + 1;
    reads.set(sheet, ticket);
    const show = (reply: ViewerReply): void => showFile(baseName(path), path, reply, () => ports.edit(path), (url) => ports.bridge.openExternal(url), line, hosts.get(sheet)?.host);
    ports.bridge.readForViewer(path).then((reply) => {
      if (reads.get(sheet) !== ticket || !sheet.isConnected) return;
      show(reply);
      // With a line the viewer has scrolled to it, which the sheet's scrollend keeps.
      if (line === undefined) sheet.scrollTop = tabs.tabs.find((each) => each.path === path)?.scroll ?? 0;
    }, (error: unknown) => {
      if (reads.get(sheet) !== ticket || !sheet.isConnected) return;
      // Said in the sheet too: a tab restored onto a file that has gone would otherwise stay blank.
      const message = `Could not read ${shownName(path)}: ${failureText(error)}`;
      show({ unshown: message });
      ports.onError(message);
    });
  }

  function open(path: string, line?: number): void {
    read(path, sheets.get(path) ?? addSheet(path), line);
    change(openTab(tabs, path));
  }

  function tabElement({ path }: FileTab, index: number): HTMLElement {
    const item = document.createElement('div');
    item.className = 'browser-tab files-tab';
    item.classList.toggle('active', index === tabs.active);
    item.title = path;
    const name = document.createElement('span');
    name.textContent = baseName(path);
    item.append(icon('file'), name);
    item.addEventListener('click', () => change({ ...tabs, active: index }));
    return item;
  }

  function draw(): void {
    strip.replaceChildren(...tabs.tabs.map((tab, index) => tabElement(tab, index)));
    strip.hidden = tabs.tabs.length === 0;
    empty.hidden = tabs.tabs.length > 0;
    const shown = front();
    for (const [key, sheet] of sheets) sheet.hidden = shown === undefined || key !== shown.path;
    if (shown === undefined) return;
    let sheet = sheets.get(shown.path);
    if (sheet === undefined) {
      sheet = addSheet(shown.path);
      read(shown.path, sheet);
    }
    sheet.hidden = false;
    // A sheet out of sight loses its place; the tab's own is put back.
    sheet.scrollTop = shown.scroll;
  }

  // In the project's window, or its own folder's for a file from anywhere else.
  function openCode(): void {
    const shown = front();
    if (shown === undefined) return ports.openCode(ports.projectPath, null, null);
    const name = shownName(shown.path);
    if (name !== shown.path) return ports.openCode(ports.projectPath, name, null);
    const file = baseName(shown.path);
    ports.openCode(shown.path.slice(0, -file.length - 1), file, null);
  }

  function focus(): void {
    const shown = front();
    (shown === undefined ? element : sheets.get(shown.path) ?? element).focus();
  }

  // A closed tab's sheet goes with it. Drawn by the caller: a restore waits for the view to be shown,
  // so a project left on another view reads no file at launch.
  function apply(next: FileTabs): void {
    tabs = next;
    for (const [key, sheet] of sheets) {
      if (tabs.tabs.some((tab) => tab.path === key)) continue;
      hosts.get(sheet)?.close();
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
    run(command) {
      if (command === 'tab-next' || command === 'tab-previous') return change(stepTab(tabs, command === 'tab-next' ? 1 : -1));
      if (command === 'tab-close') return change(closeTab(tabs));
      if (command === 'open-code') return openCode();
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
      return shown === undefined ? 'no file' : shownName(shown.path);
    },
  };
}
