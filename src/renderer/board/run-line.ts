import { columnNamed, isColumnNamed, type Board } from '../../shared/board/board';
import { runAgainRefusal } from '../../shared/board/column-entry';
import { runMarkText, runProgressText, type RunMark, type RunProgress } from '../../shared/board/column-run';
import { waitsToBeRead } from './instruction-dialog';

// The one line of a card on its column's run (board-decision-26): what it waits for you with, else what it
// does, else only the offer to run the column. `offer` is what a click on its words does, as its key does.
export type RunLine = { look: 'waits' | 'passed' | 'on' | 'none'; text: string; offer: { does: 'read' | 'again'; text: string } | null };

// `isAsking`: the card's agent waits for the person to answer in its pane, a permission say. `isProjectBoard`:
// not the manager's own board, whose cards run nothing.
type CardRun = { mark: RunMark | undefined; progress: RunProgress | undefined; isAsking: boolean; isProjectBoard: boolean };

// Null in a column that runs nothing, for a card with nothing left to say of a run.
export function runLine(board: Board, columnIndex: number, { mark, progress, isAsking, isProjectBoard }: CardRun, keys: Record<'read' | 'again', string>): RunLine | null {
  const { name } = board.columns[columnIndex];
  // A mark hides a run of this column that is on or queued, which main would refuse to start twice.
  const canRun = runAgainRefusal(board, columnIndex, isProjectBoard) === null && !(progress !== undefined && isColumnNamed(progress.column, name));
  // Whether a card with no line has run here before is not kept.
  const again = (words: string): RunLine['offer'] => (canRun ? { does: 'again', text: `Run ${name}${words} (${keys.again})` } : null);
  if (mark !== undefined) {
    const line = { look: mark.ended === 'passed' ? 'passed' as const : 'waits' as const, text: runMarkText(mark) };
    // A question keeps its agent: the answer is typed in its pane. Its card can sit in another column than its own.
    const working = board.columns[columnNamed(board, mark.column)]?.working;
    if (mark.ended === 'question' && [mark.column, working].some((column) => column !== undefined && isColumnNamed(column, name))) return { ...line, offer: null };
    return { ...line, offer: waitsToBeRead(mark) ? { does: 'read', text: `Read it (${keys.read})` } : again(' again') };
  }
  if (progress !== undefined) {
    if (isAsking && progress.stage === 'working') return { look: 'waits', text: `${progress.column} waits for you: its agent asks something in its pane`, offer: null };
    return { look: 'on', text: runProgressText(progress), offer: null };
  }
  return canRun ? { look: 'none', text: '', offer: again('') } : null;
}
