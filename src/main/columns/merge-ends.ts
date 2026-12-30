import { allCards, type Board, type Card } from '../../shared/board/board';
import { merged, mergedAt } from '../../shared/board/pull-request-line';

export type MergeEndPorts = {
  // The card's run begun before the merge ended, its agent closed; whether there was one (column-runs.ts).
  endRun(cardId: string, at: number): Promise<boolean>;
  // The pane the card's worktree is worked in, or undefined.
  workerPane(projectPath: string, cardId: string): string | undefined;
  // A worker whose card merged closed, or kept as `pane landed` keeps one (session-worktrees.ts).
  closeMerged(pane: string, title: string): Promise<void>;
  // The queue looked at again, for the cards that start after one that merged.
  drain(): void;
};

// What a merge ends on this computer (board-decision-28): the card's run and its worker, wherever the card
// goes. This app writes the merge on the card itself, or finds it there from another one on the board.
export function mergeEnds(ports: MergeEndPorts) {
  // The cards seen before their merge. A worker is closed only at a merge this app saw come: one found merged
  // at launch can have been given more work since.
  const unmerged = new Set<string>();

  async function end(projectPath: string, card: Card): Promise<void> {
    const isNews = unmerged.delete(card.id);
    if (await ports.endRun(card.id, mergedAt(card))) return;
    const pane = isNews ? ports.workerPane(projectPath, card.id) : undefined;
    if (pane !== undefined) await ports.closeMerged(pane, card.title);
  }

  return {
    async look(projectPath: string, board: Board): Promise<void> {
      const news: Card[] = [];
      for (const card of allCards(board)) {
        if (merged(card)) news.push(card);
        else unmerged.add(card.id);
      }
      await Promise.all(news.map((card) => end(projectPath, card)));
      ports.drain();
    },
  };
}
