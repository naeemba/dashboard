import type { DashboardBridge } from '../../shared/app/bridge';
import { cardAt, type Board, type Card, type Change, type Selection } from '../../shared/board/board';
import { screenMoveEntry } from '../../shared/board/column-entry';
import type { RunProgress } from '../../shared/board/column-run';
import { failureText } from '../../shared/errors/failure';
import { searchOverlay } from '../app/overlay';
import { moveOutcome, untouchedSince } from './after-move';
import { applyChange, undoChange, type BoardState } from './board-state';
import { movedSaid, moveNow, runAnswers, runQuestion, runToAskAbout, whyNotStopped, type RunAnswer } from './moved-run';

export type CardMovingPorts = {
  projectPath: string;
  bridge: Pick<DashboardBridge, 'moveCard' | 'stopRun'>;
  view: HTMLElement;
  state(): BoardState;
  // Draws the state and writes it; true once the write landed.
  apply(next: BoardState): Promise<boolean>;
  redrawWindow(): void;
  // Each card's run that is on, by its id.
  underWay(): Record<string, RunProgress>;
  // Said on the card's open window too, as a notice unless `report` says otherwise.
  say(message: string, report?: (message: string) => void): void;
  onError(message: string): void;
  runAsked(card: Card, isUntouched: () => boolean): Promise<void>;
};

// A card moved to another column on this board: the move written, and main asked what it starts.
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
    // Before the change, which takes an unlisted column off with its last card.
    const fromColumn = ports.state().board.columns[from.column].name;
    const written = write(applyChange(ports.state(), next));
    if (!moving || !cardAt(ports.state().board, ports.state().selection)) return;
    const column = ports.state().board.columns[ports.state().selection.column];
    // Main still says no for a worktree's board.
    if (screenMoveEntry(ports.projectPath, column, from.column, next.selection.column) === 'nothing') return;
    const isUntouched = untouchedSince(window);
    void written.then(({ isSaved, notStopped }) => {
      if (isSaved) askMove(moving, column.name, fromColumn, isUntouched, notStopped);
    });
  }

  function askMove(before: Card, column: string, from: string, isUntouched: () => boolean, notStopped: string): void {
    ports.bridge.moveCard({ projectPath: ports.projectPath, id: before.id, column, from }).then(
      async (answer) => {
        const { said, ran } = moveOutcome(answer);
        ports.say(movedSaid(notStopped, said));
        if (ran === 'run') await ports.runAsked(before, isUntouched);
      },
      (error: unknown) => ports.say(movedSaid(notStopped, `move failed: ${failureText(error)}`), ports.onError),
    );
  }

  return { move, undo };
}
