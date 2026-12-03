import { columnNamed, DOING_COLUMN, REVIEW_COLUMN, type Board, type Card } from '../../shared/board/board';
import { findCard, formatCard } from '../board/board-cli';
import type { BaseBranch } from '../app/base-branch';

// What a shipped card's agent is handed besides the command: the card and its subtasks as `board
// show` prints them, and every other card in flight with the files its branch changes. Read at
// dispatch, so the agent does not ask again: a sweep of 51 sessions found 47 `board show` of the card
// the pane was started for and 39 calls listing Doing and Review and reading branches' files
// (2026-12-02).

// How many of a branch's files are named before the rest are counted: a branch that rewrote the tree
// would otherwise bury the card under its list.
export const FILES_NAMED = 15;

export type InFlight = { column: string; card: Card; branch: string };

// The cards in Doing or Review with a branch, other than the one being shipped: the ones whose files
// can conflict with it. A card with no branch has no files yet.
export function inFlightBranches(board: Board, cardId: string): InFlight[] {
  return [DOING_COLUMN, REVIEW_COLUMN].flatMap((name) => {
    const column = board.columns[columnNamed(board, name)];
    if (column === undefined) return [];
    return column.cards.flatMap((card) => (card.id === cardId || card.branch === undefined ? [] : [{ column: column.name, card, branch: card.branch }]));
  });
}

// The text after the command. `changed` holds each in-flight card's files off the base, or null for
// a branch this repository does not have. A card no longer on the board gets no brief: the agent's
// own `board show` says it is gone.
export function cardBrief(board: Board, cardId: string, base: BaseBranch, inFlight: readonly InFlight[], changed: ReadonlyMap<string, readonly string[] | null>): string {
  const at = findCard(board, cardId);
  if ('message' in at) return '';
  const column = board.columns[at.column];
  const card = column.cards[at.card];
  const subtasks = board.columns.flatMap(({ name, cards }) => cards.filter((child) => child.parent === card.id).map((child) => formatCard(board, name, child)));
  const others = inFlight.flatMap(({ column: name, card: other, branch }) => [
    '',
    `${name}  ${other.id}  ${other.title}  (${branch})`,
    ...filesOf(changed.get(other.id) ?? null, base),
  ]);
  return [
    'The card, as `board show` printed it at dispatch:',
    '',
    formatCard(board, column.name, card),
    ...subtasks.flatMap((text) => ['', 'Subtask:', '', text]),
    '',
    others.length === 0
      ? 'In flight beside it: no other card in Doing or Review has a branch.'
      : `In flight beside it, with the files each branch changes off ${base.remote}/${base.branch}:`,
    ...others,
  ].join('\n');
}

function filesOf(files: readonly string[] | null, base: BaseBranch): string[] {
  if (files === null) return ['  (its branch is not in this repository)'];
  if (files.length === 0) return [`  (no commits off ${base.remote}/${base.branch} yet)`];
  const more = files.length - FILES_NAMED;
  return [...files.slice(0, FILES_NAMED).map((file) => `  ${file}`), ...(more > 0 ? [`  and ${more} more`] : [])];
}
