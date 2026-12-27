import { baseName } from '../../shared/app/base-name';
import type { DashboardBridge } from '../../shared/app/bridge';
import type { ChangedFile } from '../../shared/drawer/changes';
import { failureText } from '../../shared/errors/failure';
import { isModified } from '../keys/shortcuts';
import { neighborFile, scrollToKeep } from './diff-panel-rows';
import { diffKey } from './diff-rows';
import { diffOverlay, type DiffPlace, type DiffTarget, type DiffViewer, type PanelAsk } from './diff-viewer';
import { fileChange } from './explorer-changes';
import { fileIcon, markChanged } from './explorer-rows-view';
import type { LineComment } from './line-comments';
import { sheetHost, type SheetHost } from './sheet-host';

// The diffs of the changes panel, one after another in its scroller: when each is read from git, where the
// keys and the scroll land as one is asked for by name, and on from one into the next (drawer-decision-15).
// A diff itself is diff-viewer.ts's.
export type DiffStackPorts = {
  bridge: Pick<DashboardBridge, 'readChangeDiff' | 'readForViewer'>;
  // What the diffs are put in, after the one element it has already: the line said when there is none.
  scroller: HTMLElement;
  // The file in the project's nvim, or in its Files view with nvim turned off.
  edit(name: string): void;
  hasNvim(): boolean;
  // A key pressed in a file's diff that asks for more than the diffs, on this line when it is on one.
  ask(action: PanelAsk, name: string, line: number | null): void;
  // What takes the comments written on a diff, asked for as it is read: one half typed is kept as the panel
  // leaves for another page, and is still this one's.
  keeper(): (comment: LineComment) => void;
  // The diff with the keyboard went.
  orphaned(): void;
};

// One changed file's place among the diffs. `drawn` is what git last answered, so the same answer redraws
// nothing; `isNear` while it is in sight or a screen from it, which is when it is read; `isOld` once the
// list says it changed.
type Section = {
  file: ChangedFile; element: HTMLElement; sheet: SheetHost; viewer: DiffViewer | null;
  drawn: string | null; isReading: boolean; isNear: boolean; isOld: boolean;
};

// Where the view is: the first file in sight, the line at the top of it, and how far into the file for one
// with no line there.
export type StackPlace = { name: string; into: number; at: DiffPlace | null };

// Loaded before it is drawn: until then it is 0 high, and a place kept in it would be in the file after it.
async function loadedImage(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode().catch(() => undefined);
  return image;
}

export function createDiffStack(ports: DiffStackPorts) {
  const { scroller } = ports;
  // The folder the diffs are of, and its changed files in the list's order.
  let root = '';
  let files: readonly ChangedFile[] = [];
  let sections = new Map<string, Section>();
  // Where the keys land once a file come into is drawn. One for them all: the last file asked for wins.
  let landing: { section: Section; target: DiffTarget } | null = null;
  // The file last asked for by name, put back at the top as one near it is first drawn, taller or shorter
  // than the room kept for it. Until the person scrolls or presses a key there.
  // `place` is where in it, for one come back to, which has no target.
  let asked: { section: Section; place: StackPlace | null; target: DiffTarget | null } | null = null;

  // A diff for each changed file, in the list's order; one already drawn stays as it is, scroll, keys and
  // half-typed comment.
  function arrange(next: readonly ChangedFile[]): void {
    files = next;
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
      if (action !== 'range' && action !== 'comment' && action !== 'delete') ask(section, action);
    });
    near.observe(element);
    return section;
  }

  function drop(section: Section): void {
    near.unobserve(section.element);
    section.sheet.close();
    const isHeld = section.element.contains(document.activeElement);
    section.element.remove();
    if (isHeld) ports.orphaned();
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

  // The file's row, stuck over its lines while they scroll under it: Enter or a click opens it, in nvim while that is on.
  function fileTop({ file }: Section): HTMLElement {
    const top = document.createElement('div');
    top.className = 'drawer-row doc-viewer-edit';
    // Read as the pointer comes: nvim may be turned off with the diff drawn.
    top.addEventListener('mouseenter', () => { top.title = ports.hasNvim() ? 'Edit in nvim (Enter)' : 'Open in Files (Enter)'; });
    const name = document.createElement('span');
    name.className = 'drawer-name';
    name.textContent = file.name;
    top.append(fileIcon(baseName(file.name)), name);
    markChanged(top, fileChange(file));
    top.addEventListener('click', () => ports.edit(file.name));
    return top;
  }

  function read(section: Section): void {
    if (section.isReading || section.viewer?.typing()) return;
    section.isReading = true;
    section.isOld = false;
    const { name } = section.file;
    const readIn = root;
    const kept = ports.keeper();
    const settled = (put: () => void): void => {
      section.isReading = false;
      if (sections.get(name) !== section || section.viewer?.typing()) return;
      const before = section.viewer;
      const line = before?.line() ?? null;
      const isFirst = section.drawn === null;
      const isHeld = section.element.contains(document.activeElement);
      const place = before?.place() ?? null;
      put();
      if (place !== null && section.viewer !== before) section.viewer?.returnTo(place);
      if (isHeld) section.element.focus({ preventScroll: true });
      if (landing?.section === section) land();
      if (isFirst && asked !== null) return toAsked(asked);
      // The same answer drew nothing, and the keys stay on the very row they were on.
      if (!isFirst && isHeld && section.viewer !== before) section.viewer?.keysInSight(line);
    };
    const say = (message: string, image: HTMLImageElement | null = null): void => {
      const drawn = `${message}\n${image?.src ?? ''}`;
      if (section.drawn === drawn) return;
      section.drawn = drawn;
      section.viewer = null;
      const shown = image ?? document.createElement('p');
      shown.className = image === null ? 'drawer-empty' : 'doc-viewer-image';
      if (shown instanceof HTMLImageElement) shown.alt = name;
      else shown.textContent = message;
      section.element.style.minHeight = '';
      section.sheet.host.show('doc-viewer', shown, { head: fileTop(section), enter: () => ports.edit(name) });
    };
    ports.bridge.readChangeDiff(readIn, name).then(async (reply) => {
      if ('unshown' in reply) {
        // No lines to compare, but maybe a picture to look at.
        const file = await ports.bridge.readForViewer(`${readIn}/${name}`).catch(() => reply);
        const image = 'image' in file ? await loadedImage(file.image) : null;
        return settled(() => say(reply.unshown, image));
      }
      const { patch, branch: on } = reply;
      settled(() => {
        const drawn = `${on}\n${patch}`;
        if (section.drawn === drawn) return;
        section.drawn = drawn;
        section.element.style.minHeight = '';
        section.viewer = diffOverlay({ name, root: readIn, branch: on, patch, top: fileTop(section), scroller }, {
          edit: () => ports.edit(name),
          kept,
          run: (action) => ask(section, action),
          cross: (step, byChange) => cross(section, step, byChange),
        }, section.sheet.host);
      });
    }).catch((error: unknown) => settled(() => say(`Could not read the changes to ${name}: ${failureText(error)}`)));
  }

  // The keys into a file: at its top for one asked for by name, or only as far as it takes to see where they land.
  function arrive(section: Section, target: DiffTarget, { toTop, focuses }: { toTop: boolean; focuses: boolean }): void {
    landing = { section, target };
    asked = toTop ? { section, place: null, target } : null;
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

  function toAsked({ section, place, target }: NonNullable<typeof asked>): void {
    section.element.scrollIntoView({ block: 'start' });
    // Left at its top until its lines are drawn: that far into the room kept for it can be past its end, where
    // it would never be read.
    if (place?.at) section.viewer?.returnTo(place.at);
    else if (section.drawn !== null) scroller.scrollTop += place?.into ?? 0;
    if (target !== null && landing === null) section.viewer?.land(target);
  }
  for (const type of ['wheel', 'pointerdown', 'keydown']) scroller.addEventListener(type, () => { asked = null; }, { passive: true });

  function cross(section: Section, step: 1 | -1, byChange: boolean): void {
    const next = sections.get(neighborFile(files, section.file.name, step) ?? '');
    if (next !== undefined) arrive(next, { step, byChange }, { toTop: false, focuses: true });
  }

  const ask = ({ file, viewer }: Section, action: PanelAsk): void => ports.ask(action, file.name, viewer?.line() ?? null);

  // The file being read: the one with the keyboard, else the first in sight.
  function sectionRead(): Section | undefined {
    const inSight = [...sections.values()].filter(isInSight);
    return inSight.find(({ element }) => element.contains(document.activeElement)) ?? inSight[0];
  }

  return {
    arrange,
    // Another folder's diffs from here on, none until `arrange` names them. The old ones go last: one with a
    // comment half typed keeps it as it goes, which can draw the new ones.
    startIn(next: string): void {
      const old = sections;
      sections = new Map();
      root = next;
      files = [];
      for (const section of old.values()) drop(section);
    },
    isEmpty: (): boolean => sections.size === 0,
    has: (name: string): boolean => sections.has(name),
    // For `returnTo`, or null with no file in sight.
    place(): StackPlace | null {
      // Its lines not drawn yet, the view is only at the top of the file.
      if (asked?.place && asked.section.drawn === null) return asked.place;
      const reading = [...sections.values()].find(isInSight);
      return reading === undefined ? null : { name: reading.file.name, into: intoSight(reading), at: reading.viewer?.place() ?? null };
    },
    returnTo(place: StackPlace): void {
      const section = sections.get(place.name);
      if (section === undefined) return;
      asked = { section, place, target: null };
      toAsked(asked);
    },
    arrive(name: string, target: DiffTarget, how: { toTop: boolean; focuses: boolean }): void {
      const section = sections.get(name);
      if (section !== undefined) arrive(section, target, how);
    },
    // Git has answered again: those in sight, and those near it that the list says changed.
    readAgain(): void {
      for (const section of sections.values()) if (section.isNear && (section.isOld || isInSight(section))) read(section);
    },
    // The file being read left where it was by a change that gives every diff another height.
    keepPlace(change: () => void): void {
      const reading = sectionRead();
      const before = reading?.element.getBoundingClientRect();
      const at = reading?.viewer?.place() ?? null;
      change();
      if (at !== null) return reading?.viewer?.returnTo(at);
      if (reading === undefined || before === undefined) return;
      scroller.scrollTop += scrollToKeep(scroller.getBoundingClientRect().top, before, reading.element.getBoundingClientRect());
    },
    // The keyboard back in the file being read.
    focusRead(): void {
      const section = sectionRead();
      section?.element.focus({ preventScroll: true });
      section?.viewer?.keysInSight(section.viewer.line());
    },
    // The file whose diff an element of the page is in, and the line the keys are on there.
    holding(node: Node | null): { name: string; line: number | null } | undefined {
      const section = [...sections.values()].find(({ element }) => element.contains(node));
      return section && { name: section.file.name, line: section.viewer?.line() ?? null };
    },
  };
}
