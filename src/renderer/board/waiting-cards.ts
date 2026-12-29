import type { BoardShown, WorktreeEntry } from '../../shared/app/bridge';
import type { Waiting } from '../../shared/board/milestones';

export type CardMarks = Pick<BoardShown, 'pullRequests' | 'runs' | 'underWay'>;

// The cards that needingYou counts, or leaves out, for more than their column: `askingPanes` are the
// numbers of the panes whose agent asks you something.
export function waitingCards(entries: readonly WorktreeEntry[], askingPanes: ReadonlySet<number>, { pullRequests, runs }: Omit<CardMarks, 'underWay'>): Waiting {
  return {
    reviewing: new Set(entries.filter((entry) => entry.reviewing).map((entry) => entry.cardId)),
    asking: new Set(entries.filter((entry) => !entry.reviewing && entry.pane !== null && askingPanes.has(entry.pane)).map((entry) => entry.cardId)),
    failing: new Set(Object.keys(pullRequests).filter((id) => pullRequests[id].status === 'failed')),
    ended: new Set(Object.keys(runs)),
  };
}
