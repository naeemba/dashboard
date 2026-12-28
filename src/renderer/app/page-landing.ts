import type { Side } from '../../shared/panes/page-sides';
import { EDITOR_INDEX, startsWhenShown, terminalId } from '../../shared/panes/terminals';
import { fitPanes } from '../panes/pane';
import { showNotesPage, type Page } from './page';
import { canCollapseMain, hasCollapsibleMain, hasMainBeside, isTypedInMain, mainHasKeyboard, setMainCollapsed, showMain, takeSide } from './page-keyboard';

// Arriving on a page's view, and the keyboard going back to it: what is started, what is read again and
// what takes the keyboard.
export type PageLandingPorts = {
  // Going anywhere puts the terminal panel away: left up, it would cover what you asked for. The changes
  // panel no longer takes the keyboard back either.
  putAway(): void;
  // The launch is still opening the saved projects, one page in front after another.
  isRestoring(): boolean;
  restart(paneId: string): void;
  focusTerminal(index: number): void;
  renderStatus(): void;
  notice(message: string): void;
};

export type PageLanding = {
  focusMode(page: Page, entering: boolean): void;
  focusSide(page: Page, side: Side): void;
  toggleMain(page: Page): void;
  startEditor(page: Page): void;
  toggleNotesPage(page: Page): void;
};

export function createPageLanding(ports: PageLandingPorts): PageLanding {
  // nvim, running by the time this returns — started if it has never run, started again if it was quit.
  // The question and the answer together on purpose: with the condition left to the callers, the second
  // one wrote its own and got a different one, and the third would have copied whichever it read first.
  // What that looks like: quit nvim, press the scrollback key, and it waits fifteen seconds for a socket
  // nothing is going to create before telling you nvim did not start.
  function startEditor(page: Page): void {
    if (!page.editor) return;
    if (!startsWhenShown({ started: page.editorStarted, exited: page.editor.exited })) return;
    page.editorStarted = true;
    // The pane is cleared when main says the new nvim has started (page.ts's restartPane).
    ports.restart(terminalId(page.slot, EDITOR_INDEX));
  }

  // `entering` is true for a genuine arrival at the page's current mode — switching modes, or switching to
  // a different page — and false for merely reclaiming the keyboard, such as the picker closing on the
  // page you never left. Only a genuine arrival may start nvim or re-read the board: re-opening the board
  // on every refocus would throw away its undo step each time, since board.open() resets it.
  function focusMode(page: Page, entering: boolean): void {
    if (entering) ports.putAway();
    // Main's session starts the first time its Claude screen is shown, as nvim does below. Not while
    // a restore lands on each page in turn: only the page it ends on is shown.
    if (entering && !ports.isRestoring()) showMain(page);
    // The view is on screen beside main too, so arriving starts and reads it whoever has the keyboard.
    const inMain = mainHasKeyboard(page);
    if (page.mode === 'manager') page.views.manager?.focus();
    if (page.mode === 'log' && page.log) {
      if (entering) void page.log.open();
      else page.log.focus();
    }
    if (page.mode === 'queues' || page.mode === 'feedback' || page.mode === 'pages' || page.mode === 'more') page[page.mode]?.focus(entering);
    if (page.mode === 'terminals') return ports.focusTerminal(page.focused);
    if (page.mode === 'nvim' && page.editor) {
      // Started the first time you ask for it, through the same path a dead pane restarts by. Quit
      // nvim and the pane says so and waits for Enter, exactly like a shell that has exited.
      if (entering) {
        // Out of sight it was last measured at another width: before the saved split was drawn, or beside
        // the changes panel, which takes no room from this view.
        fitPanes([page.editor]);
        startEditor(page);
      }
      if (!inMain) page.editor.terminal.focus();
    }
    if (page.mode === 'notes') landOnNotes(page, entering, !inMain);
    if (page.mode === 'browser' && !inMain) page.browser?.focus();
    if (page.mode === 'files' && page.files) {
      if (entering) page.files.draw();
      if (!inMain) page.files.focus();
    }
    if (page.mode === 'board' && page.board) {
      // Before the read, not after: the view you came from is already hidden, so until the board has the
      // keyboard a key pressed straight after Ctrl+B would land nowhere. The notes the same, below.
      if (!inMain) page.board.element.focus();
      // open() never rejects — a failed read reports itself through onError and still renders — so no
      // report() wrapper is needed here.
      if (entering) void page.board.open();
    }
    if (inMain) page.chat?.focus();
    ports.renderStatus();
  }

  // The keyboard to one side of the page as it stands, by its key or by the key of the view already there.
  // No arrival, or the board would lose its undo step. An nvim that was quit starts again, as it does when
  // its key brings you from another view.
  function focusSide(page: Page, side: Side): void {
    if (!hasMainBeside(page)) return;
    ports.putAway();
    takeSide(page, side);
    if (side === 'view' && page.mode === 'nvim') startEditor(page);
    focusMode(page, false);
  }

  // Main's key and its button on the rail. Collapsing leaves the keyboard where it is unless main has it, in the
  // drawer or a panel too, which then goes back to the view and not to main.
  function toggleMain(page: Page): void {
    if (page.isMainCollapsed) return focusSide(page, 'main');
    if (!hasCollapsibleMain(page)) return;
    if (!canCollapseMain(page)) return ports.notice('Main stays: no worker is open to show in its place');
    const wasTypedInMain = mainHasKeyboard(page) && isTypedInMain(page);
    setMainCollapsed(page, true);
    ports.notice('');
    if (wasTypedInMain) return focusSide(page, 'view');
    ports.renderStatus();
  }

  // The page of the notes that is showing, whichever of the two that is. Re-read on arrival, like the board:
  // the file may have been edited in a pane, or by the agent working in a project's worktree, since you were
  // last here.
  function landOnNotes(page: Page, entering: boolean, takesKeyboard: boolean): void {
    const showing = page.inkShowing ? page.ink : page.notes;
    if (!showing) return;
    if (takesKeyboard) showing.element.focus();
    if (entering) void showing.open();
  }

  // The notes' toggle key: the other page, read as if you had just arrived at it, since that is what it is.
  function toggleNotesPage(page: Page): void {
    if (page.mode !== 'notes' || !page.ink) return;
    showNotesPage(page, !page.inkShowing);
    landOnNotes(page, true, true);
    ports.renderStatus();
  }

  return { focusMode, focusSide, toggleMain, startEditor, toggleNotesPage };
}
