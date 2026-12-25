import type { DashboardBridge } from '../../shared/app/bridge';
import type { ChangedFile } from '../../shared/drawer/changes';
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
import type { HandoverVoices } from '../nvim/handover';
import { diffLayout } from './diff-layout';
import {
  neighborFile, panelEmpty, panelFiles, panelHighlight, panelListKey, panelRowKey, panelRows, type PanelRow,
} from './diff-panel-rows';
import { diffKey, diffKeysLine } from './diff-rows';
import { diffOverlay, type DiffTarget, type DiffViewer, type PanelAsk } from './diff-viewer';
import { explorerBranch } from './explorer-branch';
import { fileChange } from './explorer-changes';
import { fileIcon, fillHeadRow, markChanged } from './explorer-rows-view';
import type { FileDoors } from './file-doors';
import { unsentIn, type LineComment } from './line-comments';
import { sheetHost, type SheetHost } from './sheet-host';

// The changes of a worker's branch, to the right of a project's terminals (drawer-decision-15): the branch and its
// changed files in a list, and under it every file's diff, one after another. Which folder it stands in
// follows the focused worker as Explorer's does, by the same code (explorer-branch.ts). Open or closed is one
// value for the app, as the drawer's is; it shows on the terminals view alone. What a row or a key does
// is diff-panel-rows.ts's, a diff is diff-viewer.ts's; this is the DOM.
export type DiffPanelPorts = Pick<FileDoors, 'viewFile' | 'openCode'> & HandoverVoices & {
  bridge: DashboardBridge;
  page(): Page;
  // The page in front on its terminals view.
  showTerminals(): void;
  // The keyboard back on the pane beside the panel, or on one of them by its number.
  focusPage(): void;
  focusPane(index: number): void;
  // A file in the project's nvim.
  edit(page: Page, path: string): void;
  sendComments(page: Page, root: string): void;
  // A comment written on the page's branch, to go with its agent's next message.
  copyComment(page: Page, comment: LineComment): void;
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

// One changed file's place among the diffs. `drawn` is what git last answered, so the same answer redraws
// nothing; `isNear` while it is in sight or a screen from it, which is when it is read; `isOld` once the
// list says it changed.
type Section = {
  file: ChangedFile; element: HTMLElement; sheet: SheetHost; viewer: DiffViewer | null;
  drawn: string | null; isReading: boolean; isNear: boolean; isOld: boolean;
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
  let sections = new Map<string, Section>();
  // The folder `sections` are of, and whether git has answered about it.
  let drawnRoot = '';
  let isRead = false;
  // The file asked for before the changes are read.
  let wanted: { root: string; name: string; comment?: LineComment; isAsked: boolean } | null = null;
  // Where each folder was scrolled to and its row chosen, for coming back from another's.
  const left = new Map<string, { name: string; into: number; chosen: string }>();
  // Where the keys land once a file come into is drawn. One for the panel: the last file asked for wins.
  let landing: { section: Section; target: DiffTarget } | null = null;
  // The file last asked for by name, put back at the top as one near it is first drawn, taller or shorter
  // than the room kept for it. Until the person scrolls or presses a key there.
  // `into` is how far into it, for one come back to, which has no target.
  let asked: { section: Section; into: number; target: DiffTarget | null } | null = null;

  const branch = explorerBranch({
    bridge: ports.bridge,
    report: ports.onError,
    changed: () => draw(),
    moved: () => draw(),
    read: () => {
      isRead = true;
      draw();
      goToWanted(true);
      for (const section of sections.values()) if (section.isNear && (section.isOld || isInSight(section))) read(section);
    },
  });
  diffLayout.onChange(() => draw());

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
      const reading = [...sections.values()].find(isInSight);
      if (reading !== undefined) left.set(drawnRoot, { name: reading.file.name, into: intoSight(reading), chosen });
      const old = sections;
      // Set before the old ones go: a comment half typed in one is kept as it does, which draws again.
      sections = new Map();
      drawnRoot = view.root;
      isRead = false;
      chosen = left.get(view.root)?.chosen ?? '';
      if (wanted?.root !== view.root) wanted = null;
      for (const section of old.values()) drop(section);
    }
    // Come back to from another view: what was drawn stays until git answers again.
    if (view.changes === null && sections.size > 0) return;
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
    arrange(panelFiles(view.changes));
    const place = view.changes === null ? undefined : left.get(view.root);
    if (place !== undefined) {
      left.delete(view.root);
      const section = sections.get(place.name);
      if (section !== undefined) {
        asked = { section, into: place.into, target: null };
        toAsked(asked);
      }
    }
    goToWanted(false);
  }

  // The file asked for. Explorer may know of one before the panel does, so git is asked again before it is
  // said not to be there. `isAnswer` once it has.
  function goToWanted(isAnswer: boolean): void {
    if (wanted === null || branch.view().changes === null) return;
    const { name, comment } = wanted;
    const section = sections.get(name);
    if (section === undefined && !isAnswer) {
      if (!wanted.isAsked) {
        wanted.isAsked = true;
        branch.again();
      }
      return;
    }
    wanted = null;
    if (section === undefined) return ports.onNotice(`${name} is not changed on this branch any more`);
    highlight(rows.findIndex((row) => panelRowKey(row) === `file:${name}`));
    arrive(section, { comment }, { toTop: true, focuses: false });
  }

  // A diff for each changed file, in the list's order; one already drawn stays as it is, scroll, keys and
  // half-typed comment.
  function arrange(files: readonly ChangedFile[]): void {
    for (const [name, section] of sections) {
      if (files.some((file) => file.name === name)) continue;
      sections.delete(name);
      drop(section);
    }
    files.forEach((file, index) => {
      const section = sections.get(file.name) ?? addSection(file);
      if (JSON.stringify(section.file) !== JSON.stringify(file)) section.isOld = true;
      section.file = file;
      // Moved only out of its place: an element taken off the page loses the keyboard.
      const place = scroller.children[index + 1] ?? null;
      if (place !== section.element) scroller.insertBefore(section.element, place);
    });
  }

  const near = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const section = [...sections.values()].find((each) => each.element === target);
      if (section === undefined) continue;
      section.isNear = isIntersecting;
      if (isIntersecting) read(section);
    }
  }, { root: scroller, rootMargin: '100% 0px' });

  function addSection(file: ChangedFile): Section {
    const element = document.createElement('div');
    element.className = 'diff-file';
    element.tabIndex = -1;
    const section: Section = {
      file, element, sheet: sheetHost(element), viewer: null, drawn: null, isReading: false, isNear: false, isOld: false,
    };
    sections.set(file.name, section);
    element.append(fileTop(section));
    // The height it will about have, so the scrollbar and a jump past it are near right before it is read.
    element.style.minHeight = `${Math.min(file.added + file.removed + 8, 400) * 19}px`;
    // One with no lines to walk, or not read yet: the keys that lead out of it still do.
    element.addEventListener('keydown', (event) => {
      if (section.viewer !== null || isModified(event)) return;
      const action = diffKey(event.key);
      if (action === 'ignore') return;
      event.preventDefault();
      if (action === 'next' || action === 'next-hunk') return cross(section, 1, action === 'next-hunk');
      if (action === 'previous' || action === 'previous-hunk') return cross(section, -1, action === 'previous-hunk');
      if (action !== 'range' && action !== 'comment' && action !== 'delete') answer(section, action);
    });
    near.observe(element);
    return section;
  }

  function drop(section: Section): void {
    near.unobserve(section.element);
    section.sheet.close();
    const isHeld = section.element.contains(document.activeElement);
    section.element.remove();
    if (isHeld) list.focus({ preventScroll: true });
    if (landing?.section === section) landing = null;
    if (asked?.section === section) asked = null;
  }

  function isInSight({ element }: Section): boolean {
    const box = element.getBoundingClientRect();
    const sight = scroller.getBoundingClientRect();
    return box.bottom > sight.top && box.top < sight.bottom;
  }

  // How far the scroller is into a file, past its top; less than none for one that starts lower down.
  const intoSight = ({ element }: Section): number => scroller.getBoundingClientRect().top - element.getBoundingClientRect().top;

  // The file's row, stuck over its lines while they scroll under it: Enter or a click opens it in nvim.
  function fileTop({ file }: Section): HTMLElement {
    const top = document.createElement('div');
    top.className = 'drawer-row doc-viewer-edit';
    top.title = 'Edit in nvim (Enter)';
    const name = document.createElement('span');
    name.className = 'drawer-name';
    name.textContent = file.name;
    top.append(fileIcon(baseName(file.name)), name);
    markChanged(top, fileChange(file));
    top.addEventListener('click', () => edit(file.name));
    return top;
  }

  function edit(name: string): void {
    if (shownFor !== null) ports.edit(shownFor, `${drawnRoot}/${name}`);
  }

  function read(section: Section): void {
    if (section.isReading || section.viewer?.typing()) return;
    section.isReading = true;
    section.isOld = false;
    const { name } = section.file;
    const root = drawnRoot;
    const settled = (put: () => void): void => {
      section.isReading = false;
      if (sections.get(name) !== section || section.viewer?.typing()) return;
      const before = section.viewer;
      const line = before?.line() ?? null;
      const isFirst = section.drawn === null;
      const isHeld = section.element.contains(document.activeElement);
      put();
      if (isHeld) section.element.focus({ preventScroll: true });
      if (landing?.section === section) land();
      if (isFirst && asked !== null) return toAsked(asked);
      // The same answer drew nothing, and the keys stay on the very row they were on.
      if (!isFirst && isHeld && section.viewer !== before) section.viewer?.keysInSight(line);
    };
    const say = (message: string, image: string | null = null): void => {
      const drawn = `${message}\n${image ?? ''}`;
      if (section.drawn === drawn) return;
      section.drawn = drawn;
      section.viewer = null;
      const shown = document.createElement(image === null ? 'p' : 'img');
      shown.className = image === null ? 'drawer-empty' : 'doc-viewer-image';
      if (shown instanceof HTMLImageElement) Object.assign(shown, { src: image, alt: name });
      else shown.textContent = message;
      section.element.style.minHeight = '';
      section.sheet.host.show('doc-viewer', shown, { head: fileTop(section), enter: () => edit(name) });
    };
    const page = shownFor;
    ports.bridge.readChangeDiff(root, name).then(async (reply) => {
      if ('unshown' in reply) {
        // No lines to compare, but maybe a picture to look at.
        const file = await ports.bridge.readForViewer(`${root}/${name}`).catch(() => reply);
        return settled(() => say(reply.unshown, 'image' in file ? file.image : null));
      }
      const { patch, branch: on } = reply;
      settled(() => {
        const drawn = `${on}\n${patch}`;
        if (section.drawn === drawn) return;
        section.drawn = drawn;
        section.element.style.minHeight = '';
        section.viewer = diffOverlay({ name, root, branch: on, patch, top: fileTop(section), scroller }, {
          edit: () => edit(name),
          // The page it was written on: one half typed is kept as the panel leaves for another.
          kept: (comment) => { if (page !== null) ports.copyComment(page, comment); },
          run: (action) => answer(section, action),
          cross: (step, byChange) => cross(section, step, byChange),
        }, section.sheet.host);
      });
    }).catch((error: unknown) => settled(() => say(`Could not read the changes to ${name}: ${failureText(error)}`)));
  }

  // The keys into a file: at its top for one asked for by name, or only as far as it takes to see where they land.
  function arrive(section: Section, target: DiffTarget, { toTop, focuses }: { toTop: boolean; focuses: boolean }): void {
    landing = { section, target };
    asked = toTop ? { section, into: 0, target } : null;
    if (toTop || section.drawn === null) section.element.scrollIntoView({ block: toTop ? 'start' : 'nearest' });
    if (focuses) section.element.focus({ preventScroll: true });
    if (section.drawn === null) read(section);
    else land();
  }

  function land(): void {
    if (landing === null) return;
    const { section, target } = landing;
    landing = null;
    if (section.viewer !== null) section.viewer.land(target);
    else section.element.scrollIntoView({ block: 'nearest' });
  }

  function toAsked({ section, into, target }: NonNullable<typeof asked>): void {
    section.element.scrollIntoView({ block: 'start' });
    scroller.scrollTop += into;
    if (target !== null && landing === null) section.viewer?.land(target);
  }
  for (const type of ['wheel', 'pointerdown', 'keydown']) scroller.addEventListener(type, () => { asked = null; }, { passive: true });

  function cross(section: Section, step: 1 | -1, byChange: boolean): void {
    const next = sections.get(neighborFile(panelFiles(branch.view().changes), section.file.name, step) ?? '');
    if (next !== undefined) arrive(next, { step, byChange }, { toTop: false, focuses: true });
  }

  function answer({ file, viewer }: Section, action: PanelAsk): void {
    const line = viewer?.line() ?? null;
    switch (action) {
      case 'back': return ports.focusPage();
      case 'list': return list.focus();
      case 'send': return send();
      case 'split': return turnLayout();
      case 'file': return shownFor === null ? undefined : ports.viewFile(shownFor, `${drawnRoot}/${file.name}`, line ?? undefined);
      case 'code': return ports.openCode(drawnRoot, file.name, line);
    }
  }

  function send(): void {
    if (shownFor !== null) ports.sendComments(shownFor, drawnRoot);
  }

  // The file being read: the one with the keyboard, else the first in sight.
  function sectionRead(): Section | undefined {
    const inSight = [...sections.values()].filter(isInSight);
    return inSight.find(({ element }) => element.contains(document.activeElement)) ?? inSight[0];
  }

  // The other layout, the file being read where it was: every diff has another height in it. One scrolled
  // into is as far into it as before.
  function turnLayout(): void {
    const reading = sectionRead();
    const top = scroller.getBoundingClientRect().top;
    const before = reading?.element.getBoundingClientRect();
    diffLayout.toggle();
    if (reading === undefined || before === undefined) return;
    const after = reading.element.getBoundingClientRect();
    const into = top - before.top;
    scroller.scrollTop += after.top - top + (into > 0 ? (into / before.height) * after.height : into);
  }

  function act(row: PanelRow): void {
    switch (row.kind) {
      case 'file': {
        const section = sections.get(row.file.name);
        return section === undefined ? undefined : arrive(section, {}, { toTop: true, focuses: true });
      }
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
      case 'diff': {
        // Back to the diff being read, not to the top of the row's.
        const section = sectionRead();
        section?.element.focus({ preventScroll: true });
        return section?.viewer?.keysInSight(section.viewer.line());
      }
      case 'split': return turnLayout();
      case 'send': return send();
      case 'leave': return ports.focusPage();
    }
  });
  // The list says which file the keys or the pointer are in.
  scroller.addEventListener('focusin', ({ target }) => {
    const name = [...sections.values()].find(({ element }) => target instanceof Node && element.contains(target))?.file.name;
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
    dock.hidden = !shows;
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

  // The file the keys are in, at their line, or the row's; the folder on any other row.
  function openCodeHere(): void {
    const section = [...sections.values()].find(({ element }) => element.contains(document.activeElement));
    const row = rows[highlighted];
    if (section !== undefined) return answer(section, 'code');
    ports.openCode(drawnRoot, row?.kind === 'file' ? row.file.name : null, null);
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
