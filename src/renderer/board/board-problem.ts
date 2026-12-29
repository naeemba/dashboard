import { ownProblem, type Board } from '../../shared/board/board';
import { part } from '../parts/part';

// A mistake in the board's files, where the person meets it: over the column it is in, or over every
// column when a whole file cannot be read. Nothing for none, so a caller spreads it.
export function problemLines(problem: string | null): HTMLElement[] {
  return problem === null ? [] : [part('p', 'board-problem', problem)];
}

export const columnProblemLines = (board: Board, column: number): HTMLElement[] => problemLines(ownProblem(board, column));
