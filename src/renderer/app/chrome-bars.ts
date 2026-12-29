import type { NewPane } from '../../shared/panes/pane-kind';
import { MODE_NAMES } from '../keys/help';
import { isViewOn } from '../../shared/features/features';
import { iconButton, iconOnlyButton, MODE_GLYPHS, titleWithKey } from './icons';
import { PROJECT_MODES, type ProjectMode } from '../../shared/keys/modes';
import { projectPosition } from '../../shared/manager/manager';
import { dropRow } from './drop-row';
import { part } from '../parts/part';
import { chooseOption, type SelectOption } from '../parts/select';
import type { NeedOfYou } from '../../shared/panes/waiting';
import type { Page } from './page';

// The title row over the pages: the open projects as tabs, what opens a new pane, and a project's views
// as icons at its right end. Like the manager's section strip they hold no state — which tab is open
// and which view is showing are the renderer's, handed over on every redraw — and a click does what
// the key does, so the pointer and the keyboard always land in the same place.

// need: the most pressing thing any pane or main on the project needs of you (mostPressing).
export type Tab = { name: string; active: boolean; need: NeedOfYou | null; manager: boolean };

// What the buttons are built from. Every click handler is bound to an index, so this has to change
// whenever a tab's name moves to another index — or a click on the tab that says `web` lands on `api`.
// The marks are left out: they change on every redraw and move without a rebuild.
export function tabShape(tabs: Tab[]): string {
  return JSON.stringify(tabs.map((tab) => [tab.name, tab.manager]));
}

// Where a tab dragged from `from` lands if let go with the pointer at `pointerX`, given the middle of
// every tab along the strip as it is now. `gap` is the tab the drop line is drawn in front of (the
// strip's length for its end), `target` the index the tab ends at once it has moved. The gap is
// taken through projectPosition, so a drop in front of the manager draws its line, and lands, in
// tab 2. Null when letting go would leave the tab where it is: no line, no move.
export function tabDrop(midpoints: readonly number[], pointerX: number, from: number): { gap: number; target: number } | null {
  const gap = projectPosition(dropRow(midpoints, pointerX));
  const target = gap > from ? gap - 1 : gap;
  return target === from ? null : { gap, target };
}

export function createTabStrip(
  onPick: (index: number) => void,
  onMove: (from: number, to: number) => void,
): { element: HTMLElement; render(tabs: Tab[]): void } {
  const element = document.createElement('nav');
  element.className = 'projects';
  // renderStatus redraws on every keystroke, so the buttons are built again only when the tabs
  // themselves change, and every other redraw only moves the marks.
  let built = '';
  let buttons: HTMLButtonElement[] = [];
  // The tab being dragged, or null while no drag started here (a file dragged in from outside).
  let dragging: number | null = null;
  let marked: HTMLButtonElement | null = null;
  const clearLine = (): void => {
    marked?.classList.remove('drop-before', 'drop-after');
    marked = null;
  };
  const dropAt = (pointerX: number): ReturnType<typeof tabDrop> => {
    if (dragging === null) return null;
    const midpoints = buttons.map((button) => {
      const box = button.getBoundingClientRect();
      return box.left + box.width / 2;
    });
    return tabDrop(midpoints, pointerX, dragging);
  };
  element.addEventListener('dragover', (event) => {
    if (dragging === null) return;
    event.preventDefault();
    const drop = dropAt(event.clientX);
    clearLine();
    if (!drop) return;
    // The end of the strip has no tab after it to draw on, so the last tab carries the line instead.
    const before = drop.gap < buttons.length;
    marked = buttons[before ? drop.gap : buttons.length - 1];
    marked.classList.add(before ? 'drop-before' : 'drop-after');
  });
  element.addEventListener('drop', (event) => {
    event.preventDefault();
    const drop = dropAt(event.clientX);
    const from = dragging;
    clearLine();
    dragging = null;
    if (drop && from !== null) onMove(from, drop.target);
  });
  // A drop off the strip never reaches it, so the line goes when the pointer does, or it promises a
  // move that will not happen. relatedTarget still inside the strip means it only crossed a tab.
  element.addEventListener('dragleave', (event) => {
    if (!(event.relatedTarget instanceof Node) || !element.contains(event.relatedTarget)) clearLine();
  });
  return {
    element,
    render(tabs) {
      const shape = tabShape(tabs);
      if (shape !== built) {
        built = shape;
        // The dragged index may now name another project, and the marked button is gone: drop the drag.
        clearLine();
        dragging = null;
        buttons = tabs.map((tab, index) => {
          const button = iconButton('project', tab.manager ? MODE_GLYPHS.manager : 'folder', tab.name, () => onPick(index));
          // The manager stays tab 1, so it is the one tab that does not drag. A drag is no click, so a
          // tab let go of where it started switches nothing.
          button.draggable = !tab.manager;
          button.addEventListener('dragstart', (event) => {
            dragging = index;
            if (!event.dataTransfer) return;
            // Chromium cancels a drag that carries nothing; a private type keeps the name out of text fields.
            event.dataTransfer.setData('application/x-dashboard-tab', String(index));
            event.dataTransfer.effectAllowed = 'move';
          });
          button.addEventListener('dragend', () => {
            clearLine();
            dragging = null;
          });
          return button;
        });
        element.replaceChildren(...buttons);
      }
      tabs.forEach((tab, index) => {
        buttons[index].classList.toggle('active', tab.active);
        // A pane on this project is asking, or a worker finished, and nobody has been to look. The words
        // ride along for whoever cannot tell the dot's red from its green.
        buttons[index].classList.toggle('waiting', tab.need === 'asking');
        buttons[index].classList.toggle('finished', tab.need === 'done');
        buttons[index].title = TAB_NEED_TITLES[tab.need ?? 'none'];
      });
    },
  };
}

const TAB_NEED_TITLES: Record<NeedOfYou | 'none', string> = {
  asking: 'A pane here is asking for you', done: 'A worker here has finished', none: '',
};

// Shown on a project's page only: the manager's own screens are named by its section strip. Last in the
// row, so an icon stays where it is when the notice or the + button comes and goes.
export function createModeSwitch(onPick: (mode: ProjectMode) => void, binding: (mode: ProjectMode) => string | null): {
  element: HTMLElement; render(mode: string, shown: boolean, project: string): void;
} {
  const element = document.createElement('nav');
  element.className = 'mode-switch';
  const buttons = PROJECT_MODES.map((mode) =>
    iconOnlyButton('mode-option', MODE_GLYPHS[mode], MODE_NAMES[mode], () => onPick(mode)));
  element.append(...buttons);
  return {
    element,
    render(mode, shown, project) {
      element.hidden = !shown;
      if (!shown) return;
      buttons.forEach((button, index) => {
        const view = PROJECT_MODES[index];
        button.classList.toggle('current', view === mode);
        button.setAttribute('aria-pressed', String(view === mode));
        button.hidden = !isViewOn(view, project);
        // On every redraw: a rebind in the settings changes the key.
        button.title = titleWithKey(MODE_NAMES[view], binding(view));
        button.setAttribute('aria-label', button.title);
      });
    },
  };
}

// What opens a new pane from the title row. It acts on the project in front, so it is there only while that
// project's workers are: on the terminals, and never for a project whose folder has gone, which has no
// worker list. The manager keeps its three buttons: its page stays as it was
// (docs/app/main-on-the-left-spec.md, 27).
export function newPaneControl(mode: string, hasWorkers: boolean, isManager: boolean): 'menu' | 'buttons' | null {
  if (mode !== 'terminals' || !hasWorkers) return null;
  return isManager ? 'buttons' : 'menu';
}

// The new-pane keys' twins.
const NEW_PANE_NAMES: readonly SelectOption<NewPane>[] = [
  { name: 'New Terminal', value: 'terminal' }, { name: 'New Claude', value: 'claude' }, { name: 'New Agent', value: 'agent' },
];

export type NewPaneControlPorts = {
  page(): Page;
  pick(page: Page, kind: NewPane): void;
  // The + button's list is put away: the keyboard goes back to the page.
  closed(): void;
};

// In the title row, before the views: in the worker list it would cost the list a row of its own. No part
// takes the keyboard, so a click leaves it where it was until the menu or the new pane takes it.
export function createNewPaneControl({ page, pick, closed }: NewPaneControlPorts): {
  element: HTMLElement; render(control: ReturnType<typeof newPaneControl>): void;
} {
  const menu = iconOnlyButton('new-pane-menu', 'add', 'New terminal, Claude or agent', () => void openMenu());
  const buttons = part('div', 'add-pane', ...NEW_PANE_NAMES.map(({ name, value }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => pick(page(), value));
    return button;
  }));
  const element = part('div', 'new-pane', menu, buttons);
  element.addEventListener('mousedown', (event) => event.preventDefault());

  async function openMenu(): Promise<void> {
    // The page it was opened on: a notification clicked meanwhile puts another in front.
    const openedOn = page();
    const chosen = await chooseOption(menu, { heading: 'Open in a new pane', options: NEW_PANE_NAMES });
    closed();
    if (chosen) pick(openedOn, chosen.value);
  }

  return {
    element,
    render(control) {
      element.hidden = control === null;
      menu.hidden = control !== 'menu';
      buttons.hidden = control !== 'buttons';
    },
  };
}
