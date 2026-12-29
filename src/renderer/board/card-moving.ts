import type { DashboardBridge } from '../../shared/app/bridge';
import { cardAt, returnFromShip, selectionOf, shipHome, type Board, type Card, type Change, type Selection, type ShipHome } from '../../shared/board/board';
import { screenMoveEntry, type ColumnEntry } from '../../shared/board/column-entry';
import type { RunProgress } from '../../shared/board/column-run';
import { failureText } from '../../shared/errors/failure';
import { searchOverlay } from '../app/overlay';
import { bringHome, shipsAway } from '../ship/ships-away';
import { moveOutcome, untouchedSince } from './after-move';
import { applyAutomaticChange, applyChange, undoChange, type BoardState } from './board-state';
import { movedSaid, moveNow, runAnswers, runQuestion, runToAskAbout, whyNotStopped, type RunAnswer } from './moved-run';

export type CardMovingPorts = {
  projectPath: string;
  bridge: Pick<DashboardBridge, 'moveCard' | 'stopRun'>;
  // The board view's element: which view of the project this is, to the others.
  view: HTMLElement;
  state(): BoardState;
  // Draws the state and writes it; true once the write landed.
  apply(next: BoardState): Promise<boolean>;
  readAgain(): Promise<boolean>;
  // The card whose box is open, or undefined.
  editingCardId(): string | undefined;
  redrawWindow(): void;
  // Each card's run that is on, by its id.
  underWay(): Record<string, RunProgress>;
  // Said on the card's open window too, as a notice unless `report` says otherwise.
  say(message: string, report?: (message: string) => void): void;
  onError(message: string): void;
  runAsked(card: Card, isUntouched: () => boolean): Promise<void>;
};

// A card moved to another column on this board: the move written, main asked what it starts, and a shipped
// card brought home.
export function createCardMoving(ports: CardMovingPorts) {
  type Asked = NonNullable<ReturnType<typeof runToAskAbout>>;
  // A move's write: whether it landed, and why the run that was to stop goes on, empty when none does.
  type Written = { isSaved: boolean; notStopped: string };

  // What becomes of a run at work whose card is being moved, or undefined for the card to stay.
  async function askAboutRun({ card, run }: Asked): Promise<RunAnswer | undefined> {
    const answer = await searchOverlay<RunAnswer>({
      name: 'moved-run', placeholder: runQuestion(run.column, card.title),
      rows: runAnswers, empty: 'Stop it, or let it finish; Escape leaves the card where it is.', glyph: () => 'claude',
    });
    ports.view.focus({ preventScroll: true });
    return answer;
  }

  const runToAskAboutIn = (after: Board): Asked | undefined => runToAskAbout(ports.state().board, after, ports.underWay());

  const applyOnly = async (next: BoardState): Promise<Written> => ({ isSaved: await ports.apply(next), notStopped: '' });

  // The answered move written, and only then its run stopped: a write that fails leaves the run at work.
  async function applyAnswered(next: BoardState, { card: { id }, run: { column } }: Asked, answer: RunAnswer): Promise<Written> {
    const written = await applyOnly(next);
    if (!written.isSaved || answer === 'finish') return written;
    const { why, isFailure } = await whyNotStopped(() => ports.bridge.stopRun({ projectPath: ports.projectPath, id, column }));
    if (why !== '') ports.say(why, isFailure ? ports.onError : undefined);
    return { ...written, notStopped: why };
  }

  // Every move the person makes, with its question first when a run is at work on the card.
  function move(from: Selection, next: Change): void {
    const asked = runToAskAboutIn(next.board);
    if (asked === undefined) return moveThenAsk(from, next);
    void askAboutRun(asked).then((answer) => {
      if (answer === undefined) return;
      const now = moveNow(ports.state().board, asked.card, next.selection.card);
      if (now === null) return ports.say(`The card left ${asked.card.from} meanwhile, so it was not moved`);
      moveThenAsk(now.from, now.change, (moved) => applyAnswered(moved, asked, answer));
      ports.redrawWindow();
    });
  }

  // Undo asks too: it takes a card out of the column it was just moved into, whose run may be at work by now.
  function undo(): void {
    const undone = undoChange(ports.state());
    const asked = runToAskAboutIn(undone.board);
    if (asked === undefined) return void ports.apply(undone);
    void askAboutRun(asked).then((answer) => {
      if (answer === undefined) return;
      const now = undoChange(ports.state());
      if (now === ports.state()) return ports.say('The board changed meanwhile, so nothing was undone');
      void applyAnswered(now, asked, answer);
    });
  }

  // A move, and what main makes of it. The board writes its own move, as it writes every change, and once
  // that has landed asks card.move for the rest: main's table says what entering the column starts
  // (column-entry.ts), never this view.
  //
  // `from` is where the card was a gesture ago, which is not always the selection — a drag is let go of
  // on a card the keyboard is not on.
  function moveThenAsk(from: Selection, next: Change, write = applyOnly): void {
    const moving = cardAt(ports.state().board, from);
    const home = shipHome(ports.state().board, from, shipsAway.away(ports.projectPath));
    // Before the change, which takes an unlisted column off with its last card.
    const fromColumn = ports.state().board.columns[from.column].name;
    const written = write(applyChange(ports.state(), next));
    const landed = cardAt(ports.state().board, ports.state().selection);
    if (!moving || !landed) return;
    const column = ports.state().board.columns[ports.state().selection.column];
    // Which moves ask main at all, and what the screen does while main works: the notice and the home
    // a shipped card walks back to. Main still says no for a worktree's board.
    const entry = screenMoveEntry(ports.projectPath, column, from.column, next.selection.column);
    if (entry === 'nothing') return;
    const isUntouched = untouchedSince(window);
    void written.then(({ isSaved, notStopped }) => {
      if (isSaved) askMove(moving, landed, home, column.name, fromColumn, entry, isUntouched, notStopped);
    });
  }

  // A card that has landed in Ship: `before` is the card as it was a keystroke ago, `landed` the card
  // the move made, and `home` where it came from.
  //
  // A ship that works puts the card back there, carrying its badge: this board is main's, and a
  // column on main says what has been merged. returnFromShip says why it goes back to its own row as it
  // was. That move goes through applyAutomaticChange because it is the app's move and not yours —
  // board-state.ts holds the reason.
  //
  // A ship that fails changes nothing. The card stays in Ship where you put it and the message says
  // why; the app never silently undoes a move you made.
  //
  // bringHome says why the file is read before the card goes home. A read in flight when the ship
  // finishes is waited for rather than raced, because readAgain hands an overtaken read the newer
  // one's answer. Landing after you have left this view is fine too — the write is to this board's
  // own file either way.
  //
  // The move-back itself. A change carries the selection with it, and normally that is right — the
  // highlight follows the card home. Not while a box is open: the selection is then the card you are
  // typing into, and taking the moved card's would commit what you typed onto the card that just
  // shipped and leave the one you were naming blank. Found by id rather than kept as a number, because
  // the move it is riding on has just shifted the rows below it.
  function movedBack(before: Card, landed: Card, home: ShipHome): Change | null {
    const moved = returnFromShip(ports.state().board, before, landed, home);
    const editingId = ports.editingCardId();
    if (moved === null || editingId === undefined) return moved;
    return { ...moved, selection: selectionOf(moved.board, editingId) ?? moved.selection };
  }

  function askMove(before: Card, landed: Card, home: ShipHome, column: string, from: string, entry: ColumnEntry, isUntouched: () => boolean, notStopped: string): void {
    if (entry === 'ship') ports.say(movedSaid(notStopped, `shipping "${before.title}"…`));
    const forgetHome = entry === 'ship' ? shipsAway.leave(ports.projectPath, home) : () => undefined;
    ports.bridge.moveCard({ projectPath: ports.projectPath, id: before.id, column, from }).then(
      async (answer) => {
        forgetHome();
        // A notice, not a failure, because main has already logged a failed ship as the `ship` entry:
        // through onError the log would hold every failed ship twice.
        const { said, ran } = moveOutcome(answer, entry);
        ports.say(movedSaid(notStopped, said));
        if (ran === 'run') await ports.runAsked(before, isUntouched);
        if (ran !== 'ship') return;
        await bringHome({
          read: () => ports.readAgain(),
          // Found again by returnFromShip rather than remembered: a ship takes as long as git does, and
          // anything you did to the board while it ran has moved the card off the row it landed on.
          putHome: async () => {
            const moved = movedBack(before, landed, home);
            if (!moved) return false;
            const written = ports.apply(applyAutomaticChange(ports.state(), moved));
            // The card's window may be what sent it to Ship, and is then still open on it.
            ports.redrawWindow();
            // Again, since a write that lands clears the line; one that failed has said why there.
            if (await written && notStopped !== '') ports.say(notStopped);
            return true;
          },
          announce: () => shipsAway.cameHome(ports.projectPath, ports.view),
        });
      },
      (error: unknown) => {
        forgetHome();
        ports.say(movedSaid(notStopped, `move failed: ${failureText(error)}`), ports.onError);
      },
    );
  }

  return { move, undo };
}
