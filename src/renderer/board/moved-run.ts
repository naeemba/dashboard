import { columnNamed, dropCard, selectionOf, type Board, type Change, type Selection } from '../../shared/board/board';
import type { RunProgress } from '../../shared/board/column-run';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';

// A card moved to another column while its run works: the person is asked what becomes of the run
// (board-decision-27).

export type RunAnswer = 'finish' | 'stop';

const ANSWERS: Record<RunAnswer, { name: string; detail: string }> = {
  finish: { name: 'Let it finish', detail: 'It no longer moves the card, and the next column\'s run waits for it' },
  stop: { name: 'Stop it', detail: 'Its agent closes now. Files it has not committed stay in the card\'s worktree' },
};

// The harmless one first, where the highlight starts.
export const runAnswers = (query: string): SearchRow<RunAnswer>[] =>
  markedRows<RunAnswer>(['finish', 'stop'], undefined, (answer) => ANSWERS[answer].name, query, (answer) => ANSWERS[answer].detail);

export type MovedCard = { id: string; from: string; to: string };

const columnOf = (board: Board, id: string): string | undefined => {
  const at = selectionOf(board, id);
  return at === null ? undefined : board.columns[at.column].name;
};

// The run to ask about before `before` becomes `after`: one at work on a card that changes column, or undefined.
// One only starting has done nothing yet: it finds its card gone and does not start.
export function runToAskAbout(before: Board, after: Board, underWay: Record<string, RunProgress>): { card: MovedCard; run: RunProgress } | undefined {
  for (const [id, run] of Object.entries(underWay)) {
    if (run.stage !== 'working') continue;
    const from = columnOf(before, id);
    const to = columnOf(after, id);
    if (from !== undefined && to !== undefined && from !== to) return { card: { id, from, to }, run };
  }
  return undefined;
}

// The move as the person made it, on the board as it is once they answered: it can be written meanwhile. Null
// when the card is no longer where they took it from.
export function moveNow(board: Board, { id, from, to }: MovedCard, row: number): { from: Selection; change: Change } | null {
  const at = selectionOf(board, id);
  const target = columnNamed(board, to);
  if (at === null || target === -1 || columnOf(board, id) !== from) return null;
  return { from: at, change: dropCard(board, at, target, row) };
}
