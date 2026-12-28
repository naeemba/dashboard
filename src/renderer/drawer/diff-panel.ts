import type { DashboardBridge } from '../../shared/app/bridge';
import { baseName } from '../../shared/app/base-name';
import { failureText } from '../../shared/errors/failure';
import type { DiffCommand } from '../../shared/keys/diff-actions';
import { isViewOn } from '../../shared/features/features';
import { isProjectPage } from '../../shared/manager/manager';
import { terminalId } from '../../shared/panes/terminals';
import { edgeSize } from '../app/edge-size';
import { iconOnlyButton } from '../app/icons';
import type { Page } from '../app/page';
import { addResizeEdge } from '../app/resize-edge';
import { isModified } from '../keys/shortcuts';
import { fitPanes } from '../panes/pane';
import type { HandoverVoices } from '../nvim/handover';
import { diffLayout } from './diff-layout';
import {
  codeFile, panelEmpty, panelFiles, panelHighlight, panelListKey, panelRowKey, panelRows, type PanelRow,
} from './diff-panel-rows';
import { diffKeysLine } from './diff-rows';
import { createDiffStack, type StackPlace } from './diff-stack';
import type { PanelAsk } from './diff-viewer';
import { explorerBranch } from './explorer-branch';
import { fileChange } from './explorer-changes';
import { fileIcon, fillHeadRow, markChanged } from './explorer-rows-view';
import type { FileDoors } from './file-doors';
import { unsentIn, type LineComment } from './line-comments';

// The changes of a worker's branch, to the right of a project's terminals (drawer-decision-15): the branch and its
// changed files in a list, and under it every file's diff, one after another. Which folder it stands in
// follows the focused worker as Explorer's does, by the same code (explorer-branch.ts). Open or closed is one
// value for the app, as the drawer's is; it shows on the terminals view alone. What a row or a key does
// is diff-panel-rows.ts's, the diffs are diff-stack.ts's; this is the DOM.
export type DiffPanelPorts = Pick<FileDoors, 'viewFile' | 'openCode'> & HandoverVoices & {
  bridge: DashboardBridge;
  page(): Page;
  // The page in front on its terminals view.
  showTerminals(): void;
  // The keyboard back on the pane beside the panel, or on one of them by its number.
  focusPage(): void;
  focusPane(index: number): void;
  // A file in the project's nvim, or VS Code.
  edit(page: Page, path: string): void;
  sendComments(page: Page, root: string): void;
  // A comment written on the page's branch, to go with its agent's next message.
  putOnAgent(page: Page, comment: LineComment): void;
  // The terminals view's width changed: its panes are measured again.
  resized(): void;
};

export type DiffPanel = {
  element: HTMLElement;
  run(command: DiffCommand): void;
  // A file's changes on the branch checked out in `root`, at `comment` when one is given. The keyboard is
  // left to whoever asked.
  show(page: Page, root: string, name: string, comment?: LineComment): void;
  // A worker's own button: its changes, or, showing beside it already, the panel closed.
  toggleBeside(page: Page, index: number): void;
  // The page, its view or its focused pane changed.
  render(): void;
  // The keyboard into the panel from the pane beside it, or back as a dialog opened from it closes. False when it
  // does not show, or did not have it.
  enter(): boolean;
  takeBack(): boolean;
  // The keyboard went to a pane or a view asked for, from a dialog opened here or not: not to be taken back.
  letGo(): void;
};

export function createDiffPanel(ports: DiffPanelPorts): DiffPanel {
  // The dock covers a page and takes no pointer, so the panel's share is of the width the view's own is.
  const dock = document.createElement('div');
  dock.className = 'diff-dock';
  dock.hidden = true;
  const panel = document.createElement('section');
  panel.className = 'diff-panel';
  panel.setAttribute('aria-label', 'Changes');
  // A click where nothing takes the keyboard, on the heading say, puts it in the list: dropped to the
  // page, the next Escape would stop the worker's turn.
  panel.tabIndex = -1;
  panel.addEventListener('focus', () => list.focus({ preventScroll: true }));
  const head = document.createElement('div');
  head.className = 'diff-head';
  const title = document.createElement('span');
  title.textContent = 'Changes';
  head.append(title, iconOnlyButton('diff-close', 'reset', 'Close the changes', () => close()));
  const list = document.createElement('ul');
  list.className = 'drawer-list diff-list';
  list.tabIndex = 0;
  const scroller = document.createElement('div');
  scroller.className = 'diff-scroll';
  const empty = document.createElement('p');
  empty.className = 'drawer-empty';
  scroller.append(empty);
  const keysLine = document.createElement('p');
  keysLine.className = 'drawer-keys';
  panel.append(head, list, scroller, keysLine);
  dock.append(panel);
  const resize = addResizeEdge({
    parent: panel, className: 'diff-edge', storageKey: 'diff-panel-width', property: '--diff-panel-width', resized: ports.resized,
    size: edgeSize({ start: 560, min: 320, step: 40, maxShare: 0.7 }),
    room: () => dock.clientWidth,
    drawn: () => panel.offsetWidth,
    sizeAt: (pointer) => panel.getBoundingClientRect().right - pointer.clientX,
  });

  let isOpen = false;
  // The page it shows the changes on, null while it is out of sight.
  let shownFor: Page | null = null;
  let rows: PanelRow[] = [];
  let items: HTMLElement[] = [];
  let highlighted = 0;
  // The row the highlight was moved to, by panelRowKey; none until someone moves it.
  let chosen = '';
  // The folder the list and the diffs are of, and whether git has answered about it.
  let drawnRoot = '';
  let isRead = false;
  // The file asked for before the changes are read.
  let wanted: { root: string; name: string; comment?: LineComment; isAsked: boolean } | null = null;
  // Where each folder was scrolled to and its row chosen, for coming back from another's.
  const left = new Map<string, StackPlace & { chosen: string }>();

  const branch = explorerBranch({
    bridge: ports.bridge,
    report: ports.onError,
    changed: () => draw(),
    moved: () => draw(),
    read: () => {
      // A change is drawn by `changed`: only the first answer has more to say, that git tracks nothing here.
      if (!isRead) {
        isRead = true;
        draw();
      }
      goToWanted(true);
      stack.readAgain();
    },
  });
  diffLayout.onChange(() => draw());
  const stack = createDiffStack({
    bridge: ports.bridge, scroller, edit, ask: answer,
    keeper() {
      const page = shownFor;
      return (comment) => { if (page !== null) ports.putOnAgent(page, comment); };
    },
    orphaned: () => list.focus({ preventScroll: true }),
  });

  const isShown = (): boolean => !dock.hidden;

  // Whether the keyboard is the panel's, a dialog over it aside: it moves only between these.
  let held = false;
  let last: HTMLElement = list;
  document.addEventListener('focusin', ({ target }) => {
    if (!(target instanceof HTMLElement) || !target.closest('.page, .drawer, #terminal-panel, .diff-panel')) return;
    held = panel.contains(target);
    if (held) last = target;
  });

  function rowElement(row: PanelRow, index: number): HTMLElement {
    const item = document.createElement('li');
    item.className = 'drawer-row';
    item.classList.toggle('highlighted', index === highlighted);
    const name = document.createElement('span');
    name.className = 'drawer-name';
    const detail = document.createElement('span');
    detail.className = 'drawer-detail';
    if (row.kind === 'file') {
      const file = baseName(row.file.name);
      name.textContent = file;
      detail.className = 'search-detail';
      detail.textContent = row.file.name.slice(0, -file.length - 1);
      item.title = row.file.name;
      item.append(fileIcon(file), name, detail);
      markChanged(item, fileChange(row.file));
    } else fillHeadRow(item, row, name, detail);
    // A click moves the highlight there, then does what Enter does there (conventions-rule-1).
    item.addEventListener('click', () => {
      highlight(index);
      act(row);
    });
    return item;
  }

  function highlight(index: number): void {
    chosen = panelRowKey(rows[index]);
    items[highlighted]?.classList.remove('highlighted');
    highlighted = index;
    items[highlighted]?.classList.add('highlighted');
    items[highlighted]?.scrollIntoView({ block: 'nearest' });
  }

  function draw(): void {
    const view = branch.view();
    if (view.root === '') return;
    if (view.root !== drawnRoot) {
      const place = stack.place();
      if (place !== null) left.set(drawnRoot, { ...place, chosen });
      drawnRoot = view.root;
      isRead = false;
      chosen = left.get(view.root)?.chosen ?? '';
      if (wanted?.root !== view.root) wanted = null;
      // Last: a comment half typed in one of the diffs that go is kept as it does, which draws again.
      stack.startIn(view.root);
    }
    // Come back to from another view: what was drawn stays until git answers again.
    if (view.changes === null && !stack.isEmpty()) return;
    rows = panelRows(view, diffLayout.isSplit());
    highlighted = panelHighlight(rows, chosen);
    items = rows.map(rowElement);
    const scrolled = list.scrollTop;
    list.replaceChildren(...items);
    list.scrollTop = scrolled;
    const nothing = panelEmpty(view.changes, isRead || view.changes !== null);
    empty.hidden = nothing === null;
    empty.textContent = nothing;
    keysLine.textContent = diffKeysLine(unsentIn(view.comments, view.root, view.changes?.branch ?? '').length, view.code);
    stack.arrange(panelFiles(view.changes));
    const place = view.changes === null ? undefined : left.get(view.root);
    if (place !== undefined) {
      left.delete(view.root);
      stack.returnTo(place);
    }
    goToWanted(false);
  }

  // The file asked for. Explorer may know of one before the panel does, so git is asked again before it is
  // said not to be there. `isAnswer` once it has.
  function goToWanted(isAnswer: boolean): void {
    if (wanted === null || branch.view().changes === null) return;
    const { name, comment } = wanted;
    const isThere = stack.has(name);
    if (!isThere && !isAnswer) {
      if (!wanted.isAsked) {
        wanted.isAsked = true;
        branch.again();
      }
      return;
    }
    wanted = null;
    if (!isThere) return ports.onNotice(`${name} is not changed on this branch any more`);
    highlight(rows.findIndex((row) => panelRowKey(row) === `file:${name}`));
    stack.arrive(name, { comment }, { toTop: true, focuses: false });
  }

  function edit(name: string): void {
    if (shownFor !== null) ports.edit(shownFor, `${drawnRoot}/${name}`);
  }

  function answer(action: PanelAsk, name: string, line: number | null): void {
    switch (action) {
      case 'back': return ports.focusPage();
      case 'list': return list.focus();
      case 'send': return send();
      case 'split': return turnLayout();
      case 'file': return shownFor === null ? undefined : ports.viewFile(shownFor, `${drawnRoot}/${name}`, line ?? undefined);
      case 'code': return ports.openCode(drawnRoot, name, line);
    }
  }

  const turnLayout = (): void => stack.keepPlace(diffLayout.toggle);

  function send(): void {
    if (shownFor !== null) ports.sendComments(shownFor, drawnRoot);
  }

  function act(row: PanelRow): void {
    switch (row.kind) {
      case 'file': return stack.arrive(row.file.name, {}, { toTop: true, focuses: true });
      case 'place': return void branch.pick().then(() => list.focus(), (error: unknown) => ports.onError(`Could not list the worktrees: ${failureText(error)}`));
      case 'pull': {
        const { pull } = branch.view();
        return pull === null ? undefined : ports.bridge.openExternal(pull.url);
      }
      case 'split': return turnLayout();
      case 'send': return send();
      case 'code': return ports.openCode(drawnRoot, null, null);
    }
  }

  list.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const action = panelListKey(event.key);
    if (action === 'ignore') return;
    event.preventDefault();
    const row = rows[highlighted];
    switch (action) {
      case 'next':
      case 'previous':
        return rows.length === 0 ? undefined : highlight((highlighted + (action === 'next' ? 1 : -1) + rows.length) % rows.length);
      case 'act': return row === undefined ? undefined : act(row);
      // Back to the diff being read, not to the top of the row's.
      case 'diff': return stack.focusRead();
      case 'split': return turnLayout();
      case 'send': return send();
      case 'leave': return ports.focusPage();
    }
  });
  // The list says which file the keys or the pointer are in.
  scroller.addEventListener('focusin', ({ target }) => {
    const name = target instanceof Node ? stack.holding(target)?.name : undefined;
    const index = rows.findIndex((row) => panelRowKey(row) === `file:${name}`);
    if (index !== -1 && index !== highlighted) highlight(index);
  });

  // The view beside it gives it its width on every project's page at once, so a tab switch measures nothing.
  function setOpen(next: boolean): void {
    isOpen = next;
    dock.parentElement?.classList.toggle('diff-open', next);
    render();
    ports.resized();
  }

  function open(): boolean {
    const page = ports.page();
    if (!isProjectPage(page) || page.project.missing) {
      ports.onNotice('Changes are shown beside a project\'s terminals: open a project first');
      return false;
    }
    if (!isViewOn('files', page.project.path)) {
      ports.onNotice('Changes are part of Files, which is off for this project');
      return false;
    }
    ports.showTerminals();
    setOpen(true);
    return true;
  }

  function close(): void {
    const isHeld = held;
    held = false;
    setOpen(false);
    if (isHeld) ports.focusPage();
  }

  function render(): void {
    const page = ports.page();
    // Files off for the project takes the panel, the room beside the panes and each worker's button.
    const isOff = isProjectPage(page) && !isViewOn('files', page.project.path);
    if (page.element.classList.contains('no-changes') !== isOff) {
      page.element.classList.toggle('no-changes', isOff);
      if (isOpen) ports.resized();
    }
    const shows = isOpen && !isOff && isProjectPage(page) && !page.project.missing && page.mode === 'terminals';
    const isBack = shows && dock.hidden;
    dock.hidden = !shows;
    // Back from a view that has the panel's room: a drag of the line there measured the workers with it.
    if (isBack) fitPanes(page.panes);
    if (!shows) {
      if (shownFor !== null) branch.close();
      shownFor = null;
      return;
    }
    const focused = terminalId(page.slot, page.focused);
    if (shownFor === page) return branch.focused(focused);
    shownFor = page;
    branch.open(page.project.path, focused);
    draw();
  }

  function openCodeHere(): void {
    const { name, line } = codeFile(stack.holding(document.activeElement), rows[highlighted]);
    ports.openCode(drawnRoot, name, line);
  }

  return {
    element: dock,
    run(command) {
      switch (command) {
        case 'toggle':
          if (isShown()) return close();
          if (open()) list.focus();
          return;
        case 'leave': return ports.focusPage();
        case 'code': return openCodeHere();
        case 'wider': return resize(1);
        case 'narrower': return resize(-1);
      }
    },
    show(page, root, name, comment) {
      if (page !== ports.page() || (!isShown() && !open())) return;
      wanted = { root, name, comment, isAsked: false };
      branch.choose(root);
      draw();
    },
    toggleBeside(page, index) {
      const pane = terminalId(page.slot, index);
      const folder = branch.folderOf(pane);
      if (isShown() && page.focused === index && (folder === undefined || folder === branch.root())) return close();
      ports.focusPane(index);
      if (isShown() || open()) branch.goTo(pane);
    },
    render,
    enter() {
      if (!isShown()) return false;
      list.focus();
      return true;
    },
    letGo() {
      held = false;
    },
    takeBack() {
      if (!held || !isShown()) return false;
      (last.isConnected ? last : list).focus({ preventScroll: true });
      return true;
    },
  };
}
