import type { Board } from '../../shared/board/board';
import {
  milestoneStatus, nextView, shownView, statusText, switcherRows, viewFromStored, viewLabel, type MilestoneView, type Waiting,
} from '../../shared/board/milestones';
import { nameChoice, nameList, nameOf, switcherList, switcherOutcome, type SwitcherChoice } from './milestone-lists';
import { icon } from '../app/icons';
import { searchOverlay } from '../app/overlay';

// The board's top row, its left side the milestone switcher and the shown milestone's status line; its
// right side is kept for search, sort and filter. The view and the closed milestones are this
// machine's, kept in the window's storage by project: nothing is written into the project
// (board-decision-13).

export type MilestoneRow = {
  // What the columns show, the remembered view while the switcher still offers it.
  view(board: Board): MilestoneView;
  closed(): readonly string[];
  show(view: MilestoneView): void;
  cycle(board: Board): void;
  // The switcher as a list the arrows walk; settles once it closes.
  pick(board: Board): Promise<void>;
  element(board: Board, waiting: Waiting): HTMLElement;
};

const VIEW_KEY = 'board-milestone:';
const CLOSED_KEY = 'board-milestones-closed:';

function storedClosed(text: string | null): string[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : [];
  } catch {
    return [];
  }
}

export function createMilestoneRow(projectPath: string, onPicked: () => void): MilestoneRow {
  let remembered = viewFromStored(localStorage.getItem(VIEW_KEY + projectPath));
  let closed = storedClosed(localStorage.getItem(CLOSED_KEY + projectPath));

  function show(view: MilestoneView): void {
    remembered = view;
    localStorage.setItem(VIEW_KEY + projectPath, JSON.stringify(view));
  }

  function keepClosed(next: string[]): void {
    closed = next;
    localStorage.setItem(CLOSED_KEY + projectPath, JSON.stringify(next));
  }

  const view = (board: Board) => shownView(switcherRows(board, closed), remembered);

  async function pick(board: Board): Promise<void> {
    const shown = view(board);
    const choice = await searchOverlay<SwitcherChoice>({
      name: 'milestone-switcher',
      placeholder: 'Show a milestone',
      rows: (query) => switcherList(board, shown, closed, query),
      empty: 'No milestone matches.',
      glyph: () => 'milestone',
      opensOn: `show:${JSON.stringify(shown)}`,
    });
    if (choice !== undefined) {
      const outcome = switcherOutcome(choice, closed);
      keepClosed(outcome.closed);
      show(outcome.view);
    }
    onPicked();
  }

  function element(board: Board, waiting: Waiting): HTMLElement {
    const shown = view(board);
    const row = document.createElement('div');
    row.className = 'board-top';
    const left = document.createElement('div');
    left.className = 'board-top-left';
    const switcher = document.createElement('button');
    switcher.type = 'button';
    switcher.className = 'board-milestone';
    switcher.title = 'Milestone: M shows the next, Shift+M picks';
    switcher.append(icon('milestone'), viewLabel(shown), icon('collapse'));
    switcher.addEventListener('click', () => void pick(board));
    const status = document.createElement('span');
    status.className = 'board-milestone-status';
    status.textContent = statusText(milestoneStatus(board, shown, waiting));
    left.append(switcher, status);
    // The right side's container, empty until search, sort and filter move into it.
    const right = document.createElement('div');
    right.className = 'board-top-right';
    row.append(left, right);
    return row;
  }

  return {
    view,
    closed: () => closed,
    show,
    cycle: (board) => show(nextView(switcherRows(board, closed), view(board))),
    pick,
    element,
  };
}

// What G and the card window's Milestone row set: a name already on the board, one typed, or none.
// Undefined when the list is put away without a choice.
export async function pickMilestoneName(board: Board, current: string | undefined): Promise<{ milestone: string | undefined } | undefined> {
  const choice = await searchOverlay<string>({
    name: 'milestone-picker',
    placeholder: 'Milestone: pick one or type a new name, v3/beta under v3',
    rows: (query) => nameList(board, current, query),
    empty: 'Not a milestone: a name, or a parent and a child as v3/beta',
    glyph: () => 'milestone',
    opensOn: current === undefined ? undefined : nameChoice(current),
  });
  return choice === undefined ? undefined : { milestone: nameOf(choice) };
}
