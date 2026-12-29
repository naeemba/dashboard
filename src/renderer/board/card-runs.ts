import type { DashboardBridge } from '../../shared/app/bridge';
import type { Board, Card } from '../../shared/board/board';
import type { RunMark } from '../../shared/board/column-run';
import { failureText } from '../../shared/errors/failure';
import { opensByItself, startSaid, untouchedSince } from './after-move';
import { askToRead, waitsToBeRead } from './instruction-dialog';

export type CardRunsPorts = {
  projectPath: string;
  bridge: Pick<DashboardBridge, 'agreeToInstruction' | 'runCard'>;
  board(): Board;
  markOf(card: Card): RunMark | undefined;
  isEditing(): boolean;
  hasKeyboard(): boolean;
  focus(): void;
  redraw(): void;
  readAgain(): Promise<boolean>;
  onNotice(message: string): void;
  onError(message: string): void;
};

// What the board's keys and clicks do about a card's run: the instruction it waits on read, and its column
// run on it again.
export function createCardRuns(ports: CardRunsPorts) {
  const asking = new Set<string>();

  function read(card: Card | undefined): void {
    ports.redraw();
    void askToRead(ports, ports.board(), card && ports.markOf(card), ports.focus);
  }

  // A run was asked for: its instruction opens by itself when that is what the card waits on.
  async function asked(card: Card, isUntouched: () => boolean): Promise<void> {
    if (await ports.readAgain() && opensByItself({
      isWaiting: waitsToBeRead(ports.markOf(card)), isUntouched: isUntouched(), isEditing: ports.isEditing(), hasKeyboard: ports.hasKeyboard(),
    })) read(card);
  }

  async function again(card: Card | undefined): Promise<void> {
    // A key held down asks once.
    if (card === undefined || asking.has(card.id)) return;
    asking.add(card.id);
    ports.redraw();
    const isUntouched = untouchedSince(window);
    try {
      const answer = await ports.bridge.runCard({ projectPath: ports.projectPath, id: card.id });
      if ('refused' in answer) return ports.onNotice(answer.refused);
      ports.onNotice(startSaid(answer.output));
      await asked(card, isUntouched);
    } catch (error: unknown) {
      ports.onError(`Run not started: ${failureText(error)}`);
    } finally {
      asking.delete(card.id);
    }
  }

  return { read, asked, again: (card: Card | undefined): void => { void again(card); } };
}
