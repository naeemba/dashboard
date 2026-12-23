import { emptyFilter, filterFromStored, filterParts, type BoardFilter } from './board-filter';
import { sortFromStored, SORT_WORDS, SORTS, type BoardSort } from './board-sort';
import { openFilterDialog } from './filter-dialog';
import { icon, iconOnlyButton, type IconName } from '../app/icons';
import { searchOverlay } from '../app/overlay';
import { markedRows } from '../../shared/app/fuzzy';

// The right side of the board's top row: the search box, the sort menu and the filter button, and the
// filter and sort they set, kept per project until reset. Every control is drawn, its key on its
// tooltip, so none is a key you have to know about.
export type BoardToolbar = {
  filter(): BoardFilter;
  sort(): BoardSort;
  setFilter(filter: BoardFilter): void;
  resetFilter(): void;
  openFilter(): void;
  pickSort(): Promise<void>;
  // `shown` and `total` count the cards drawn and the cards on the board, for the filter's tooltip.
  element(shown: number, total: number): HTMLElement;
};

export type ToolbarPorts = {
  // The filter or sort changed: the board redraws behind whatever is open.
  changed(): void;
  // A dialog closed or a control was clicked: the board takes the keyboard back and redraws.
  settled(): void;
  search(): void;
};

const FILTER_KEY = 'board-filter:';
const SORT_KEY = 'board-sort:';

function control(className: string, glyph: IconName, label: string, title: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `board-control ${className}`;
  button.title = title;
  const words = document.createElement('span');
  words.className = 'board-control-label';
  words.textContent = label;
  button.append(icon(glyph), words);
  button.addEventListener('click', onClick);
  return button;
}

export function createBoardToolbar(projectPath: string, ports: ToolbarPorts): BoardToolbar {
  // Read on every call, never copied, for the reason milestone-row.ts gives: the project page and the
  // manager each draw a board for the same project.
  const filter = () => filterFromStored(localStorage.getItem(FILTER_KEY + projectPath));
  const sort = () => sortFromStored(localStorage.getItem(SORT_KEY + projectPath));

  function setFilter(next: BoardFilter): void {
    localStorage.setItem(FILTER_KEY + projectPath, JSON.stringify(next));
  }

  function resetFilter(): void {
    setFilter(emptyFilter());
    ports.changed();
    ports.settled();
  }

  // Each edit redraws the board behind the dialog, so you see what a choice keeps as you make it.
  function openFilter(): void {
    void openFilterDialog(filter(), (next) => {
      setFilter(next);
      ports.changed();
    }).then((next) => {
      setFilter(next);
      ports.settled();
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
    if (choice !== undefined) localStorage.setItem(SORT_KEY + projectPath, choice);
    ports.changed();
    ports.settled();
  }

  function element(shown: number, total: number): HTMLElement {
    const right = document.createElement('div');
    right.className = 'board-top-right';
    const search = control('board-search-box', 'search', 'Search cards', 'Search cards (/)', ports.search);
    const key = document.createElement('kbd');
    key.textContent = '/';
    search.append(key);
    const sorted = sort();
    const sortButton = control('board-sort-menu-button', 'sort', SORT_WORDS[sorted], 'Sort the board (S)', () => void pickSort());
    sortButton.classList.toggle('active', sorted !== 'own');
    const parts = filterParts(filter());
    const filterButton = control('board-filter-button', 'filter', parts.length === 0 ? 'Filter' : parts.join(' · '),
      parts.length === 0 ? 'Filter the board (F)' : `${parts.join(' · ')} — ${shown} of ${total} cards (F changes, Shift+F resets)`, openFilter);
    right.append(search, sortButton, filterButton);
    if (parts.length > 0) {
      filterButton.classList.add('active');
      const count = document.createElement('span');
      count.className = 'board-control-count';
      count.textContent = String(parts.length);
      filterButton.append(count);
      const reset = iconOnlyButton('board-filter-reset', 'reset', 'Reset the filter (Shift+F)', resetFilter);
      reset.title = 'Reset the filter (Shift+F)';
      right.append(reset);
    }
    return right;
  }

  return { filter, sort, setFilter, resetFilter, openFilter, pickSort, element };
}
