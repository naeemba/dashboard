import { DOING_COLUMN, isBefore, listedColumn, moveCardById, selectionOf, setAgent, setAssignee, setBranch, type Board, type Card } from '../../../shared/board/board';
import { brokenFilesRefusal } from '../../board/board-cli';
import { action, isRefused, type CardIdPorts } from '../action';
import { isFilledTextOrNull } from '../input';
import { cardInput, type CardInput } from './card-input';

type CardStartInput = CardInput & { branch: string; agent: string | null };

// Who works a card: this Dashboard's person (none when git has no user.name) and the agent's pane.
export type Worker = { person: string | undefined; agent: string };

type CardStartPorts = CardIdPorts & {
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  // Written and sent to origin behind it, as the app's own move.
  write(projectPath: string, board: Board): void;
  // The project's `git config user.name`, or undefined when it has none.
  person(projectPath: string): Promise<string | undefined>;
  // Whether the card is on a run of the column it is in, which it stays in until the run's result.
  stays(id: string): boolean;
};

// The project's board with the card handed to an agent: its branch written when it has none, and the
// card in Doing unless it is already there or past it (a card in Review re-shipped for a fix stays in
// Review) or `stays`, and the worker on it when one is named. Null when nothing changes.
export function startedBoard(board: Board, id: string, branch: string, worker: Worker | null = null, stays = false): Board | null {
  const at = selectionOf(board, id);
  if (at === null) return null;
  const card = board.columns[at.column].cards[at.card];
  let next = card.branch === undefined ? setBranch(board, at, branch).board : board;
  if (worker !== null) next = withWorker(next, card, at, worker);
  const doing = listedColumn(next, DOING_COLUMN);
  if (!stays && doing !== -1 && isBefore(next, at.column, doing)) next = moveCardById(next, id, doing) ?? next;
  return next === board ? null : next;
}

// The agent a started card names: the pane, or nobody on a review, since a reviewer is not who the
// card belongs to.
export function startAgent(reviewing: boolean, pane: string): string | null {
  return reviewing ? null : pane;
}

// The person and the agent written over whoever was there: the pane just given is who works it now.
// An unknown person clears the one written, which named whoever worked it before this pane, not who
// works it now. Another person's card is taken over without asking: only a ship refuses it.
function withWorker(board: Board, card: Card, at: { column: number; card: number }, { person, agent }: Worker): Board {
  let next = board;
  if (person !== card.assignee) next = setAssignee(next, at, person).board;
  if (agent !== card.agent) next = setAgent(next, at, agent).board;
  return next;
}

// A card whose agent the app has just started, from every door that gives it a pane (`giveCardPane`
// in core.ts: a ship, the review, `pane run --card`, a restore): into Doing with its
// branch on it, so main's board says it is being worked without the agent being told to move it.
// `agent` is the pane's name, and with it the card's assignee is this Dashboard's person; a review's
// start leaves it out, since a reviewer is not who the card belongs to.
export const cardStart = action<CardStartPorts, CardStartInput, { output: string }>('card.start', {
  words: ['id', 'branch', 'agent'],
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    if (typeof raw.branch !== 'string' || raw.branch.trim() === '') return { refused: 'a started card needs its branch' };
    const agent = raw.agent ?? null;
    if (!isFilledTextOrNull(agent)) return { refused: 'a started card\'s agent is a pane name' };
    return { ...card, branch: raw.branch.trim(), agent };
  },
  async run(ports, { projectPath, id, branch, agent }) {
    const worker = agent === null ? null : { person: await ports.person(projectPath), agent };
    const { board, brokenFiles } = ports.read(projectPath);
    if (brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
    const started = startedBoard(board, id, branch, worker, ports.stays(id));
    if (started !== null) ports.write(projectPath, started);
    if (started === null) return { output: `card ${id} is already under way` };
    const at = selectionOf(started, id)!;
    return { output: `card ${id} is in ${started.columns[at.column].name} on ${branch}` };
  },
});
