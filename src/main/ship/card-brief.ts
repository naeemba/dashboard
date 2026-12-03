import { childrenOf, DOING_COLUMN, flightParts, isColumnNamed, REVIEW_COLUMN, type Board, type Card } from '../../shared/board/board';
import { runBoardCommand } from '../board/board-cli';
import type { BaseBranch } from '../app/base-branch';

// What a shipped card's agent is handed besides the command: the card and each subtask as `board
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
  return board.columns
    .filter(({ name }) => isColumnNamed(name, DOING_COLUMN) || isColumnNamed(name, REVIEW_COLUMN))
    .flatMap(({ name, cards }) => cards.flatMap((card) => (card.id === cardId || card.branch === undefined ? [] : [{ column: name, card, branch: card.branch }])));
}

// The text after the command. Each in-flight card carries its files off the base, or null for a branch
// this repository does not have. A card no longer on the board gets no brief: the agent's own `board
// show` says it is gone.
export function cardBrief(board: Board, cardId: string, base: BaseBranch, inFlight: readonly (InFlight & { files: readonly string[] | null })[]): string {
  const shown = show(board, cardId);
  if (shown === '') return '';
  const subtasks = childrenOf(board, cardId).map((child) => show(board, child.id));
  const others = inFlight.flatMap(({ column, card, files }) => [
    '',
    [column, card.priority, card.id, `${card.title}  (${flightParts(card).join(' · ')})`].join('  '),
    ...filesOf(files, base),
  ]);
  return [
    'The card, as `board show` printed it at dispatch:',
    '',
    shown,
    ...subtasks.flatMap((text) => ['', 'Subtask:', '', text]),
    '',
    others.length === 0
      ? 'In flight beside it: no other card in Doing or Review has a branch.'
      : `In flight beside it, with the files each branch changes off ${base.remote}/${base.branch}:`,
    ...others,
  ].join('\n');
}

// The `board show` command itself, not its formatter, so the brief cannot drift from what it prints.
function show(board: Board, cardId: string): string {
  const shown = runBoardCommand(board, ['show', cardId]);
  return shown.ok ? shown.output : '';
}

function filesOf(files: readonly string[] | null, base: BaseBranch): string[] {
  if (files === null) return ['  (its branch is not in this repository)'];
  if (files.length === 0) return [`  (no commits off ${base.remote}/${base.branch} yet)`];
  const more = files.length - FILES_NAMED;
  return [...files.slice(0, FILES_NAMED).map((file) => `  ${file}`), ...(more > 0 ? [`  and ${more} more`] : [])];
}
