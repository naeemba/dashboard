import { timeOf } from '../app/age';
import {
  REVIEW_COLUMN, isFinishedColumn, columnNamed, pullRequestLabel, type Board, type Card,
} from '../board/board';
import { isAlerting, takesAnswer, type ManagerRow, type PaneAnswers, type PaneSummary } from './manager';
import type { WorktreeEntry } from '../app/bridge';
import type { PullRequestShown } from '../board/pull-request-status';

// Everything across the open projects that is waiting on you, as one list. The manager's rows say what
// every project is doing; this says what to do next, so it is the first thing on the page and the
// thing the next-item key walks.

export type NeedKind = 'asking' | 'exited' | 'stalled' | 'review' | 'leftover' | 'failed';

// Where Enter on the item takes you: a pane, a card on its project's board, or a card's pull request:
// the pane working the card when one does, else the pull request's page.
export type NeedTarget =
  | { kind: 'pane'; index: number }
  | { kind: 'card'; cardId: string }
  | { kind: 'pull-request'; cardId: string; url: string; pane: number | null };

export type Need = {
  kind: NeedKind;
  slot: number;
  project: string;
  projectPath: string;
  // What the item is about: a pane's name, a card's title.
  subject: string;
  // When it started waiting on you, in milliseconds. The list is oldest first, so this is its order.
  since: number;
  target: NeedTarget;
  // The worktree a `leftover` item is about, which the remove key acts on. Enter goes to its card
  // instead: the worktree has usually lost its pane, and the card says why it was kept.
  worktree?: WorktreeEntry;
  // What a key on an `asking` item answers, the same as on the pane's own row.
  answers?: PaneAnswers;
};

// What Enter needs to land somewhere: a Needs you row has it, and so does an away line's event.
export type NeedLanding = Pick<Need, 'slot' | 'projectPath' | 'target'>;

// What each kind says it wants, in words.
export const NEED_LABELS: Record<NeedKind, string> = {
  asking: 'asking',
  exited: 'died',
  stalled: 'agent gone quiet',
  review: 'in Review, no review running',
  leftover: 'Done or Cancelled, uncommitted work left',
  failed: 'checks failed',
};

export function columnCards(board: Board | undefined, name: string): Card[] {
  return board?.columns[columnNamed(board, name)]?.cards ?? [];
}

// What every item from one project shares.
type Base = Pick<Need, 'slot' | 'project' | 'projectPath'>;

function paneNeeds(row: ManagerRow, base: Base): Need[] {
  return row.panes.filter(isAlerting).map((pane) => ({
    ...base,
    kind: takesAnswer(pane) ? 'asking' : 'exited',
    subject: pane.name,
    since: pane.lastPrintedAt,
    target: { kind: 'pane', index: pane.index },
    answers: pane.answers,
  }));
}

// A pane main calls stalled (PaneSummary's silentSince). An alerting pane is already on the list as
// asking or died.
function isStalled(pane: PaneSummary | undefined): pane is PaneSummary & { silentSince: number } {
  return pane !== undefined && !isAlerting(pane) && pane.silentSince !== null;
}

function worktreeNeeds(
  row: ManagerRow, base: Base, board: Board | undefined, dirty: ReadonlySet<string>,
): Need[] {
  // Asked of the worktree record, not the card's column: the agent moves its card on the worktree's
  // own board, and the project's board still has it wherever the ship put it back. A Review card is
  // listed as one already, and a Done or Cancelled card's pane is finished, not stalled.
  const review = new Set(columnCards(board, REVIEW_COLUMN).map((card) => card.id));
  const finished = new Map(board?.columns.flatMap((column, index) => (
    isFinishedColumn(board, index) ? column.cards.map((card) => [card.id, card] as const) : []
  )));
  return row.worktrees.flatMap((entry): Need[] => {
    const pane = entry.pane === null ? undefined : row.panes.find((candidate) => candidate.index === entry.pane);
    const working = !entry.reviewing && !review.has(entry.cardId) && !finished.has(entry.cardId);
    if (working && isStalled(pane)) {
      return [{ ...base, subject: entry.title, kind: 'stalled', since: pane.silentSince, target: { kind: 'pane', index: pane.index } }];
    }
    // The app removes a Done or Cancelled card's worktree on its own once no shell stands in it. One
    // still here and dirty is one git refused to remove, and it stays until you commit or throw the
    // change away.
    const card = finished.get(entry.cardId);
    if (card && dirty.has(entry.worktreePath)) {
      const since = timeOf(card.updatedAt) ?? timeOf(entry.startedAt) ?? 0;
      return [{
        ...base, subject: entry.title, kind: 'leftover', since, target: { kind: 'card', cardId: card.id }, worktree: entry,
      }];
    }
    return [];
  });
}

export const cardSubject = (card: Card) => (card.pullRequest === undefined ? card.title : `${pullRequestLabel(card.pullRequest)} ${card.title}`);

// A card sits in Review while an agent reviews its pull request and merges it. This lists the ones in
// Review that no pane on this machine is reviewing.
function reviewNeeds(row: ManagerRow, base: Base, board: Board | undefined): Need[] {
  const reviewing = new Set(row.worktrees.filter((entry) => entry.reviewing).map((entry) => entry.cardId));
  return columnCards(board, REVIEW_COLUMN).filter((card) => !reviewing.has(card.id)).map((card) => ({
    ...base,
    kind: 'review',
    subject: cardSubject(card),
    since: timeOf(card.updatedAt) ?? 0,
    target: { kind: 'card', cardId: card.id },
  }));
}

// Where Enter on a red pull request goes: the pane working its card when one does, else its page.
// The away line's CI failed events ask this too, so the two rows for one pull request land alike.
export function failedTarget(row: ManagerRow, cardId: string, url: string): NeedTarget {
  const working = row.worktrees.find((entry) => entry.cardId === cardId && entry.pane !== null);
  return { kind: 'pull-request', cardId, url, pane: working?.pane ?? null };
}

// A card's pull request whose checks failed, by what the pull request sweep last heard of it,
// so it leaves once they pass, run again, or the pull request closes. A ready one is no need: main
// lands those. A Done or Cancelled card is left off: the sweep stops asking about it, and its red
// would never clear.
function failedChecksNeeds(
  row: ManagerRow, base: Base, board: Board | undefined, pulls: Readonly<Record<string, PullRequestShown>>,
): Need[] {
  const open = board?.columns.flatMap((column, index) => (isFinishedColumn(board, index) ? [] : column.cards)) ?? [];
  return open.flatMap((card): Need[] => {
    const pull = pulls[card.id];
    if (pull?.status !== 'failed' || pull.url === null) return [];
    return [{
      ...base,
      kind: 'failed',
      subject: cardSubject(card),
      since: pull.since ?? 0,
      target: failedTarget(row, card.id, pull.url),
    }];
  });
}

// Oldest first: the thing that has waited longest is the one to do next. A stable sort, so two items
// from the same moment keep the order the projects are in.
export function needsYou(
  rows: readonly ManagerRow[],
  boardOf: (projectPath: string) => Board | undefined,
  dirty: ReadonlySet<string>,
  pullRequestsOf: (projectPath: string) => Readonly<Record<string, PullRequestShown>>,
): Need[] {
  return rows.flatMap((row) => {
    const board = boardOf(row.path);
    const base = { slot: row.slot, project: row.name, projectPath: row.path };
    return [
      ...paneNeeds(row, base), ...worktreeNeeds(row, base, board, dirty), ...reviewNeeds(row, base, board),
      ...failedChecksNeeds(row, base, board, pullRequestsOf(row.path)),
    ];
  }).sort((first, second) => first.since - second.since);
}

// One string per item, the way the manager's lines are named, so the highlight stays on an item while
// the list around it moves.
export function needKey(need: Need): string {
  const { target } = need;
  const id = target.kind === 'pane' ? `${target.index}` : target.cardId;
  return `need:${need.kind}:${need.projectPath}:${id}`;
}

// The order the next-thing key tries the items in: oldest first, starting after the one it last landed
// on, so pressing it again reaches the second item rather than the first one again.
export function needsInTurn(needs: readonly Need[], lastKey: string | null): Need[] {
  const after = needs.findIndex((need) => needKey(need) === lastKey) + 1;
  return [...needs.slice(after), ...needs.slice(0, after)];
}

// Where one press of the next-thing key lands. `jump` tries an item and answers '' when it landed, or
// why it could not. An item it cannot land on is passed over, so one stuck item does not hold the key
// on itself, and is not remembered, so the next press does not start after it. When none can be
// landed on, the first one's reason is the one said.
export function nextLanding(
  needs: readonly Need[], lastKey: string | null, jump: (need: Need) => string,
): { landedOn: string | null; reason: string } {
  const turn = needsInTurn(needs, lastKey);
  if (turn.length === 0) return { landedOn: null, reason: 'Nothing needs you' };
  let firstReason = '';
  for (const need of turn) {
    const reason = jump(need);
    if (reason === '') return { landedOn: needKey(need), reason: '' };
    firstReason ||= reason;
  }
  return { landedOn: null, reason: firstReason };
}
