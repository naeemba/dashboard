import { childrenOf, pullRequestLabel, workParts, type Board, type Card } from '../../shared/board/board';
import { isWorkOver } from '../../shared/board/pull-request-line';
import { runBoardCommand } from '../board/board-cli';
import type { BaseBranch } from '../app/base-branch';
import { cutAtLastLine } from '../workers/project-brief';

// What a shipped card's agent is handed besides the command: the card and each subtask as `board
// show` prints them, and every other card in flight with the files its branch changes. Read at
// dispatch, so the agent does not ask again: a sweep of 51 sessions found 47 `board show` of the card
// the pane was started for and 39 calls listing Doing and Review and reading branches' files
// (2026-12-02).

// How many of a branch's files are named before the rest are counted: a branch that rewrote the tree
// would otherwise bury the card under its list.
export const FILES_NAMED = 15;

// How long a brief may run. On Windows the prompt rides the command line handed to PowerShell,
// which refuses anything past 32,767 characters with the command and instructions on it too; a
// card with long comments, or a batch of thirty cards in flight, would otherwise fail every ship.
export const BRIEF_LIMIT = 12_000;

export type InFlight = { column: string; card: Card; branch: string };

// The other cards with a branch whose work is not over: the ones whose files can conflict with the one
// being shipped. Whatever their column's type: a started card can stay in Todo, and a merged one in
// Review. Not an unlisted column's: that can be a whole Done taken off the board.
export function inFlightBranches(board: Board, cardId: string): InFlight[] {
  return board.columns.flatMap(({ name, cards, unlisted }, index) => (unlisted === true ? [] : cards.flatMap((card) =>
    (card.id === cardId || card.branch === undefined || isWorkOver(board, index, card) ? [] : [{ column: name, card, branch: card.branch }]))));
}

// The text after the command. Each in-flight card carries its files off the base, or null for a branch
// not fetched here. A card no longer on the board gets no brief: the agent's own `board
// show` says it is gone.
export function cardBrief(board: Board, cardId: string, base: BaseBranch, inFlight: readonly (InFlight & { files: readonly string[] | null })[]): string {
  const card = shownCard(board, cardId);
  if (card === '') return '';
  const others = inFlight.flatMap(({ column, card, files }) => [
    '',
    [column, card.priority, card.id, `${card.title}  (${workParts(card).join(' · ')})`].join('  '),
    ...filesOf(card, files, base),
  ]);
  return cut(cardId, [
    card,
    '',
    others.length === 0
      ? 'In flight beside it: no other card being worked has a branch.'
      : `In flight beside it, with the files each branch changes off ${base.remote}/${base.branch}:`,
    ...others,
  ].join('\n'));
}

// The card alone, for an agent that builds nothing beside the others (columns/run-prompt.ts).
export const cardAlone = (board: Board, cardId: string): string => cut(cardId, shownCard(board, cardId));

// The card with its trail, and each subtask, or '' for a card not on the board.
function shownCard(board: Board, cardId: string): string {
  const shown = show(board, cardId);
  if (shown === '') return '';
  return [
    'The card, as `board show` printed it at dispatch:',
    '',
    shown,
    ...childrenOf(board, cardId).flatMap((child) => ['', 'Subtask:', '', show(board, child.id)]),
  ].join('\n');
}

// A brief past the limit ends at the last whole line that fits, saying where the rest is.
function cut(cardId: string, brief: string): string {
  return cutAtLastLine(brief, BRIEF_LIMIT, `\n\n(cut at ${BRIEF_LIMIT} characters: \`board show ${cardId}\`, then \`board show\` each card under Subtasks, and \`board list\` print the rest)`);
}

// The `board show` command itself, not its formatter, so the brief cannot drift from what it prints.
function show(board: Board, cardId: string): string {
  const shown = runBoardCommand(board, ['show', cardId]);
  return shown.ok ? shown.output : '';
}

// A branch not fetched here may still have a pull request open on the forge: its files are there.
function filesOf(card: Card, files: readonly string[] | null, base: BaseBranch): string[] {
  if (files === null) return [card.pullRequest === undefined ? '  (its branch is not fetched here)' : `  (not fetched here; read ${pullRequestLabel(card.pullRequest)}'s files)`];
  if (files.length === 0) return [`  (no commits off ${base.remote}/${base.branch} yet)`];
  const more = files.length - FILES_NAMED;
  return [...files.slice(0, FILES_NAMED).map((file) => `  ${file}`), ...(more > 0 ? [`  and ${more} more`] : [])];
}
