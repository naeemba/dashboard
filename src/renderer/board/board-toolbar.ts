import { emptyFilter, filterFromStored, filterParts, filterSummary, type BoardFilter } from './board-filter';
import { sortFromStored, SORT_WORDS, SORTS, type BoardSort } from './board-sort';
import { DISPLAY_FIELDS, DISPLAY_WORDS, displayFromStored, toggledDisplay, type DisplayField } from './card-display';
import { openFilterDialog } from './filter-dialog';
import { icon, iconButton, iconOnlyButton, type IconName } from '../app/icons';
import { searchOverlay } from '../app/overlay';
import { drawGlyph, priorityGlyph } from '../parts/glyphs';
import { tickOptions } from '../parts/select';
import { markedRows } from '../../shared/app/fuzzy';

// The right side of the board's top row: the search box, the sort menu, the filter button and the
// Display menu, and what they set, kept per project in the window's storage. Every control is drawn, its key on its
// tooltip, so none is a key you have to know about.
export type BoardToolbar = {
  filter(): BoardFilter;
  sort(): BoardSort;
  // The fields every card draws.
  display(): readonly DisplayField[];
  setFilter(filter: BoardFilter): void;
  resetFilter(): void;
  openFilter(): void;
  pickSort(): Promise<void>;
  pickDisplay(): Promise<void>;
  // Drawn from the filter and sort the render already read. `shown` and `total` count the cards
  // drawn and the cards on the board, for the filter's tooltip.
  element(currentFilter: BoardFilter, currentSort: BoardSort, shown: number, total: number): HTMLElement;
};

export type ToolbarPorts = {
  // The filter or sort changed: the board redraws behind whatever is open.
  changed(): void;
  // A dialog closed or a control was clicked: the board takes the keyboard back and redraws.
  // `filterReset` also lets go of the card the last change kept drawn, as `changed` does.
  settled(filterReset: boolean): void;
  search(): void;
};

const FILTER_KEY = 'board-filter:';
const SORT_KEY = 'board-sort:';
const DISPLAY_KEY = 'board-display:';

const DISPLAY_GLYPHS: Record<Exclude<DisplayField, 'priority'>, IconName> = {
  milestone: 'milestone', branch: 'branch', pullRequest: 'pullRequest', assignee: 'assignee', age: 'calendar',
  comments: 'comments', subtasks: 'parent',
};

function control(className: string, glyph: IconName, label: string, title: string, onClick: () => void): HTMLButtonElement {
  const button = iconButton(`board-control ${className}`, glyph, label, onClick);
  button.title = title;
  button.lastElementChild?.classList.add('board-control-label');
  return button;
}

export function createBoardToolbar(projectPath: string, ports: ToolbarPorts): BoardToolbar {
  // Read on every call, never copied, for the reason milestone-row.ts gives: the project page and the
  // manager each draw a board for the same project.
  const filter = () => filterFromStored(localStorage.getItem(FILTER_KEY + projectPath));
  const sort = () => sortFromStored(localStorage.getItem(SORT_KEY + projectPath));

  const display = () => displayFromStored(localStorage.getItem(DISPLAY_KEY + projectPath));
  const displayButton = control('board-display-button', 'display', 'Display', 'Choose the fields every card shows (V)', () => void pickDisplay());

  function setFilter(next: BoardFilter): void {
    localStorage.setItem(FILTER_KEY + projectPath, JSON.stringify(next));
  }

  function resetFilter(): void {
    setFilter(emptyFilter());
    ports.settled(true);
  }

  // Each edit redraws the board behind the dialog, so you see what a choice keeps as you make it.
  function openFilter(): void {
    void openFilterDialog(filter(), (next) => {
      setFilter(next);
      ports.changed();
    }).then((next) => {
      setFilter(next);
      ports.settled(false);
    });
  }

  async function pickSort(): Promise<void> {
    const current = sort();
    const choice = await searchOverlay<BoardSort>({
      name: 'board-sort-menu',
      placeholder: 'Sort the board',
      rows: (query) => markedRows([...SORTS], current, (each) => SORT_WORDS[each], query,
        (each) => (each === 'own' ? 'drag or Shift with an arrow · Done newest first' : 'Done newest first')),
      glyph: () => 'sort',
      opensOn: current,
    });
    // A sort hides no card, so the one the search put on screen stays.
    if (choice !== undefined) localStorage.setItem(SORT_KEY + projectPath, choice);
    ports.settled(false);
  }

  // Each tick redraws the cards behind the menu, so you see what a field adds as you choose it.
  async function pickDisplay(): Promise<void> {
    // On the manager's page the board's top row can be scrolled off, and the menu opens beside it.
    displayButton.scrollIntoView({ block: 'nearest' });
    await tickOptions<DisplayField>(displayButton, {
      heading: 'Show on every card',
      options: DISPLAY_FIELDS.map((field) => ({
        name: DISPLAY_WORDS[field], value: field, glyph: field === 'priority' ? drawGlyph(priorityGlyph('high')) : icon(DISPLAY_GLYPHS[field]),
      })),
      isOn: (field) => display().includes(field),
      toggle: (field) => {
        localStorage.setItem(DISPLAY_KEY + projectPath, JSON.stringify(toggledDisplay(display(), field)));
        ports.changed();
      },
    });
    ports.settled(false);
  }

  function element(currentFilter: BoardFilter, currentSort: BoardSort, shown: number, total: number): HTMLElement {
    const right = document.createElement('div');
    right.className = 'board-top-right';
    const search = control('board-search-box', 'search', 'Search cards', 'Search cards (/)', ports.search);
    const key = document.createElement('kbd');
    key.textContent = '/';
    search.append(key);
    const sortButton = control('board-sort-menu-button', 'sort', SORT_WORDS[currentSort], 'Sort the board (S)', () => void pickSort());
    sortButton.classList.toggle('active', currentSort !== 'own');
    const parts = filterParts(currentFilter);
    if (parts.length === 0) {
      right.append(search, sortButton, control('board-filter-button', 'filter', 'Filter', 'Filter the board (F)', openFilter), displayButton);
      return right;
    }
    const summary = filterSummary(currentFilter);
    const filterButton = control('board-filter-button active', 'filter', summary,
      `${summary} — ${shown} of ${total} cards (F changes, Shift+F resets)`, openFilter);
    const count = document.createElement('span');
    count.className = 'board-control-count';
    count.textContent = String(parts.length);
    filterButton.append(count);
    right.append(search, sortButton, filterButton, iconOnlyButton('board-filter-reset', 'reset', 'Reset the filter (Shift+F)', resetFilter), displayButton);
    return right;
  }

  return { filter, sort, display, setFilter, resetFilter, openFilter, pickSort, pickDisplay, element };
}
