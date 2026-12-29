import { assigneeLabel, cardAt, columnNamed, isFinishedColumn, samePerson, selectionOf, type Board } from '../../../shared/board/board';
import type { Refused } from '../../../shared/app/bridge';
import { notOpenRefusal } from '../../ship/ship';
import { findCard } from '../../board/board-cli';
import { action, isRefused } from '../action';
import { isFilledTextOrNull } from '../input';
import { columnsBack, type ReturnTo } from '../../workers/pane-pool';
import { askedFromInput, cardInput, type CardInput } from './card-input';
import { otherBrowserWarning } from '../../workers/browser-brief';
import { typedChoice, type WorkerChoice } from '../../../shared/workers/worker-choice';

type CardShipInput = CardInput & { first: boolean; after: string | null; returnTo: ReturnTo | null; askedFrom: string | null; choice: WorkerChoice };

export type CardShipPorts = {
  // The project's board, which the card is found on and a short id made whole against.
  board(projectPath: string): Board;
  // The project's git user.name: who this Dashboard is on the board, or undefined.
  person(projectPath: string): Promise<string | undefined>;
  // The page the project is open on, or -1: an agent's pane belongs to an open project.
  slotOf(projectPath: string): number;
  // pane.start: the ship now when a worker slot is free (ship-flow.ts's: the worktree, the branch, the
  // pane and the agent), or queued until one frees.
  ship(input: CardShipInput & { title: string }): Promise<{ output: string } | Refused>;
};

// Why a ship of this card is someone else's to make, or null: another person's name is on it and it
// had not finished. The board is shared through the repository, so the other person's Dashboard may be
// working it right now; a second agent on it would be work thrown away. A card with no person on it, or
// with this Dashboard's own (a re-ship for a fix), ships; so does a finished one, whose name only says
// who did it (board-decision-12). `from` is the column a move into Ship took the card out of, the one
// judged: by then the card is in Ship, and a reopened card was in Done. Unknown here (no user.name),
// nothing is refused. card.move asks it before it writes the move, and the ship asks it again for
// `board ship`, which moves nothing.
export function workedByOtherRefusal(board: Board, id: string, from: string | null, person: string | undefined): string | null {
  const at = selectionOf(board, id);
  if (at === null) return null;
  const card = cardAt(board, at)!;
  const column = from === null ? at.column : columnNamed(board, from);
  if (card.assignee === undefined || person === undefined || samePerson(card.assignee, person) || isFinishedColumn(board, column)) return null;
  return `"${card.title}" is worked by ${assigneeLabel(card)}: ask them, or clear its assignee (a on the board, \`board set ${card.id} --assignee ""\`) and ship it again`;
}

// A card handed to an agent in a worktree of its own. card.move runs it for a card entering Ship, and
// `dashboard board ship <id> [--first] [--after <card id>]` runs it directly: --first puts it at the
// head of the pane pool's queue, --after holds it there until that card is finished or cancelled, and
// --model, --effort and --mode are what its agent runs on, as with pane start (worker-choice.ts).
export const cardShip = action<CardShipPorts, CardShipInput, { output: string }>('card.ship', {
  words: ['id'],
  flags: { first: 'switch', after: 'value', model: 'value', effort: 'value', mode: 'value' },
  cardIds: ['id', 'after'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    const { first = false, after = null, model = null, effort = null, mode = null } = raw;
    if (typeof first !== 'boolean' || !isFilledTextOrNull(after)) {
      return { refused: 'ship takes --first, and --after with a card id' };
    }
    const choice = typedChoice(model, effort, mode);
    if (typeof choice === 'string') return { refused: choice };
    const returnTo = columnsBack(raw.returnTo ?? null);
    if (returnTo === undefined) return { refused: 'the ship was not one the app could read' };
    return { ...card, first, after, returnTo, askedFrom: askedFromInput(raw), choice };
  },
  async run(ports, input) {
    const board = ports.board(input.projectPath);
    const at = findCard(board, input.id);
    if ('message' in at) return { refused: at.message };
    const card = cardAt(board, at)!;
    const other = workedByOtherRefusal(board, card.id, input.returnTo?.from ?? null, await ports.person(input.projectPath));
    if (other !== null) return { refused: other };
    if (ports.slotOf(input.projectPath) === -1) return { refused: notOpenRefusal(card.title) };
    const shipped = await ports.ship({ ...input, id: card.id, title: card.title });
    // The card, its comments included, is the shipped agent's brief: main is warned when it names another browser.
    return isRefused(shipped) ? shipped : { output: shipped.output + otherBrowserWarning([card.title, card.notes, ...(card.comments ?? []).map(({ body }) => body)].join('\n'), input.projectPath) };
  },
});
