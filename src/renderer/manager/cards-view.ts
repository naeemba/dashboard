import type { Action } from '../../shared/keys/actions';
import { bringIntoView } from '../board/bring-into-view';
import { isActionOf } from '../keys/action-of';
import { SELECTED_CARD, createBoardView, type BoardView } from '../board/board-view';
import type { DashboardBridge, WorktreeEntry } from '../../shared/app/bridge';
import { cardsProjects, type CardsPage } from './cards';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { MANAGER_PROJECT } from '../../shared/manager/manager';

export type CardsOptions = {
  bridge: DashboardBridge;
  // Every open project, asked for again on every arrival. Which boards are stacked — the manager's own
  // and which of these — is cardsProjects' answer, not this one's.
  projects(): readonly CardsPage[];
  // The status bar names the project the keys are aimed at and what its selection is on, so it is
  // redrawn whenever either can change.
  onChanged(): void;
  // Which project's board is complaining, so the renderer can give each one an owner of its own. Two
  // screens read the same file — this page and that project's own tab — and neither may clear a
  // message the other put on the bar.
  onError(slot: number, message: string): void;
  onNotice(slot: number, message: string): void;
  // Handed straight to every stacked board, so all of them draw their badges from the renderer's one
  // copy of the record.
  worktrees(): readonly WorktreeEntry[];
  // The panes of an open project asking you something.
  askingPanes(projectPath: string): ReadonlySet<number>;
  binding(actionName: string): string;
};

type ProjectBoard = { page: CardsPage; view: BoardView; section: HTMLElement };

// The manager's own board and every open project's, one under the other, on the manager page.
//
// Not a second board: it is the real board view, once per project, so every key that edits a card
// already works here and each project keeps its own undo step and writes its own file. What this adds
// is the stacking, and which of them the keys are aimed at.
//
// It hands back a BoardView because that is what it is to everything outside: the renderer holds it in
// the same field, shows it in the same mode and calls it through the same four functions a project's
// board is called through.
export function createCardsView(options: CardsOptions): BoardView {
  const element = document.createElement('div');
  element.className = 'view view-board cards';
  // Focusable so the page takes the keyboard before the first arrival has made a board to hand it to,
  // rather than typing going on reaching the manager's list behind this view.
  element.tabIndex = -1;

  // One board per page, kept between visits so a project's undo step survives leaving the page,
  // the way a project's own board keeps its. Keyed by path, which is the thing that decides which
  // file a board reads.
  const boards = new Map<string, ProjectBoard>();
  let paths: string[] = [];
  let activeIndex = 0;
  // Which board the keys reach, held as its path rather than its position: a project opening in front
  // would otherwise slide them onto somebody else's board between you reading the screen and pressing
  // a key. It starts on the manager's own, which is always stacked first.
  let activePath = MANAGER_PROJECT.path;

  function boardFor(page: CardsPage): ProjectBoard {
    const existing = boards.get(page.project.path);
    if (existing) return existing;
    const view = createBoardView({
      projectPath: page.project.path,
      slot: page.slot,
      bridge: options.bridge,
      // Only the board the keys reach can change what the status bar says. Without this every board
      // redrawing on arrival would rebuild the bar, and the tab strip with it, once per project.
      onChanged: () => {
        if (page.project.path === activePath) options.onChanged();
      },
      onError: (message) => options.onError(page.slot, message),
      onNotice: (message) => options.onNotice(page.slot, message),
      worktrees: options.worktrees,
      askingPanes: () => options.askingPanes(page.project.path),
      binding: options.binding,
    });
    const section = document.createElement('section');
    section.className = 'cards-project';
    // A mouse gesture that reaches a stacked board makes that board the active one first. mousedown,
    // because it comes before both halves of a click and before dragstart, so one listener covers the
    // click and the drag. Without it the pointer and the keyboard end up on two different projects:
    // click a card on `api`, then press Shift+Right, and a card in `web` moves — into Ship if it was
    // in Todo, which makes a worktree and starts an agent on the project you were not looking at.
    // `api`'s own highlight moved, but an inactive board's outline is turned off in the CSS, so
    // nothing on screen says where the keyboard is.
    section.addEventListener('mousedown', () => {
      if (page.project.path === activePath) return;
      setActive(paths.indexOf(page.project.path));
      options.onChanged();
    });
    const heading = document.createElement('h2');
    heading.textContent = page.project.name;
    section.append(heading, view.element);
    const board = { page, view, section };
    boards.set(page.project.path, board);
    return board;
  }

  // The CSS turns off an inactive project's selection outline; see the .cards-project rule in
  // board.css for why only one of the stacked boards may draw one. This says which is which.
  function markActive(): void {
    for (const board of boards.values()) {
      board.section.classList.toggle('active', board.page.project.path === activePath);
    }
  }

  function setActive(index: number): void {
    activeIndex = index;
    activePath = paths[index] ?? MANAGER_PROJECT.path;
    markActive();
  }

  // The keyboard goes to the active board itself, so its own inline editors open with focus already in
  // them.
  // Both scrolls, in that order: the project first, so its heading comes on screen, and then the card,
  // which wins where the two disagree. The card alone would leave you looking at a column with nothing
  // above it saying whose it is; the project alone would leave the selection off the bottom.
  function focusActive(): void {
    const board = boards.get(activePath);
    (board?.view.element ?? element).focus();
    if (board) bringIntoView(board.section, ...board.section.querySelectorAll(SELECTED_CARD));
  }

  return {
    element,
    // The queue only lands on a project's own board, never on this stack of them.
    aimAt(): void {},
    async open(): Promise<void> {
      const pages = cardsProjects(options.projects());
      paths = pages.map((page) => page.project.path);
      // A project that has been closed takes its board with it, or the file would go on being read and
      // drawn under a heading for a project that is no longer open.
      for (const [path, board] of boards) {
        if (paths.includes(path)) continue;
        board.view.close();
        boards.delete(path);
      }
      const projectBoards = pages.map(boardFor);
      element.replaceChildren(...projectBoards.map((board) => board.section));
      // Every board reads its own file, and a read that fails reports itself through its own onError
      // and still renders — so there is nothing to catch here.
      const reads = projectBoards.map((board) => board.view.open());
      setActive(heldIndex(paths, activePath, activeIndex));
      focusActive();
      // Again once the reads have landed: each board scrolls its own selected card into view as it
      // renders, and they share this scroller, so without this you arrive looking at the last project.
      await Promise.all(reads);
      focusActive();
    },
    // Straight through to the one board whose file changed. It refuses a path that is not its own, so
    // handing it to every stacked board would do the same thing and read the file once per project.
    reload(projectPath: string): void {
      boards.get(projectPath)?.view.reload(projectPath);
    },
    // Nothing calls this today: the manager page is never closed, and open() closes the boards of
    // projects that went away one at a time. It is here because the view type asks for it.
    close(): void {
      for (const board of boards.values()) board.view.close();
    },
    statusLabel(): string {
      const board = boards.get(activePath);
      return board ? `${board.page.project.name} · ${board.view.statusLabel()}` : '';
    },
    // Every stacked board, not only the one the keys are aimed at: they are all on screen, and a
    // worktree removed while this page is up changes badges on any of them.
    redraw(): void {
      for (const board of boards.values()) board.view.redraw();
    },
    runAction(action: Action): void {
      // Which board the rest of the keys go to. The list does not wrap: holding it down stops at the
      // last project rather than carrying you back to the first.
      if (isActionOf(action, 'cards')) {
        switch (action.kind) {
          case 'cards-project': {
            const step = action.direction === 'next' ? 1 : -1;
            setActive(clampIndex(activeIndex + step, paths.length - 1));
            focusActive();
            return options.onChanged();
          }
          default: return action satisfies never;
        }
      }
      // Everything else is an ordinary board key, and the board it belongs to answers it exactly as it
      // would on that project's own tab.
      boards.get(activePath)?.view.runAction(action);
    },
  };
}
