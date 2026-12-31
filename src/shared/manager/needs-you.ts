import { timeOf } from '../app/age';
import {
  cardById, cardsInReview, isFinishedColumn, pullRequestLabel, type Board, type Card,
} from '../board/board';
import { isAlerting, takesAnswer, type ManagerRow, type PaneAnswers, type PaneSummary } from './manager';
import type { WorktreeEntry } from '../app/bridge';
import { isRunWait, type RunMarks } from '../board/column-run';
import { isWorkOver } from '../board/pull-request-line';
import type { PullRequestShown, PullRequestStatus } from '../board/pull-request-status';
import { FAILED_JOB_MS, failedEnding } from '../jobs/job-result';
import { shownCommand, type ListedJob } from '../jobs/listed-job';
import { MAIN_INDEX, paneFromId, paneLabel } from '../panes/terminals';
import { nearCap } from '../processes/scope-memory';

// Everything across the open projects that is waiting on you, as one list. The manager's rows say what
// every project is doing; this says what to do next, so it is the first thing on the page and the
// thing the next-item key walks.

export type NeedKind = 'asking' | 'exited' | 'stalled' | 'review' | 'leftover' | 'failed' | 'job' | 'memory' | 'run' | 'run-waits' | 'question';

// Where Enter on the item takes you: a pane, a card on its project's board, a card's pull request (the
// pane working the card when one does, else the pull request's page), or a failed job (the pane that
// ran it while it is open, else the job's log).
export type NeedTarget =
  | { kind: 'pane'; index: number }
  | { kind: 'card'; cardId: string }
  | { kind: 'pull-request'; cardId: string; url: string; pane: number | null }
  | { kind: 'job'; id: string; log: string; pane: number | null };

export type Need = {
  kind: NeedKind;
  slot: number;
  project: string;
  projectPath: string;
  // What the item is about: a pane's name, a card's title.
  subject: string;
  // The whole of what it says, for the preview, where the subject is cut short.
  said?: string;
  // When it started waiting on you, in milliseconds. The list is oldest first, so this is its order.
  since: number;
  target: NeedTarget;
  // The worktree a `leftover` item is about, which the remove key acts on. Enter goes to its card
  // instead: the worktree has usually lost its pane, and the card says why it was kept.
  worktree?: WorktreeEntry;
  // How a `review` card's pull request stands, which main's strip says and the manager's row does not.
  pullRequest?: PullRequestStatus;
  // Whether main is among the panes that registered a `job` item's job: its strip lists no other.
  isMains?: boolean;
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
  review: 'in Review',
  leftover: 'work over, uncommitted files left',
  failed: 'checks failed',
  job: 'job failed',
  memory: 'near its memory cap',
  run: 'its run ended here',
  'run-waits': 'its run waits for you',
  question: 'its agent asks you',
};

// What the manager knows of the machine rather than of a project's board: the job queue as the window
// last read it, and the time now.
export type MachineReads = { jobs: readonly ListedJob[]; now: number };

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
  // own board, and the project's board still has it wherever it was started. A card in review is
  // listed as one already, and the pane of a card whose work is over is not stalled.
  const review = new Set(cardsInReview(board).map((card) => card.id));
  const over = new Map(board?.columns.flatMap((column, index) => (
    column.cards.filter((card) => isWorkOver(board, index, card)).map((card) => [card.id, card] as const)
  )));
  return row.worktrees.flatMap((entry): Need[] => {
    const pane = entry.pane === null ? undefined : row.panes.find((candidate) => candidate.index === entry.pane);
    const working = !review.has(entry.cardId) && !over.has(entry.cardId);
    if (working && isStalled(pane)) {
      return [{ ...base, subject: entry.title, kind: 'stalled', since: pane.silentSince, target: { kind: 'pane', index: pane.index } }];
    }
    // The app removes a finished or merged card's worktree on its own once no shell stands in it.
    // One still here and dirty is one git refused to remove, and it stays until you commit or throw
    // the change away.
    const card = over.get(entry.cardId);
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

function reviewNeeds(base: Base, board: Board | undefined, pulls: Readonly<Record<string, PullRequestShown>>): Need[] {
  return cardsInReview(board).map((card) => ({
    ...base,
    kind: 'review',
    subject: cardSubject(card),
    since: timeOf(card.updatedAt) ?? 0,
    target: { kind: 'card', cardId: card.id },
    pullRequest: pulls[card.id]?.status ?? undefined,
  }));
}

// A card left in its column by a run that ended (board-decision-23): passed or failed with no column to go
// to, or ended without a result; or one that waits there for you to start (board-decision-24). A question
// lands on the agent that asks it, where the answer is typed (board-decision-25).
function runNeeds(row: ManagerRow, base: Base, board: Board | undefined, runs: RunMarks): Need[] {
  return Object.entries(runs).flatMap(([cardId, { column, ended, reason, since }]): Need[] => {
    const card = board === undefined ? undefined : cardById(board, cardId);
    if (card === undefined) return [];
    const isQuestion = ended === 'question';
    const pane = isQuestion ? workingPane(row, cardId) : null;
    return [{
      ...base,
      kind: isQuestion ? 'question' : isRunWait(ended) ? 'run-waits' : 'run',
      subject: `${cardSubject(card)} · ${column}: ${isQuestion ? reason : ended}`,
      said: reason,
      since,
      target: pane === null ? { kind: 'card', cardId } : { kind: 'pane', index: pane },
    }];
  });
}

const workingPane = (row: ManagerRow, cardId: string): number | null => row.worktrees.find((entry) => entry.cardId === cardId && entry.pane !== null)?.pane ?? null;

// Where Enter on a red pull request goes: the pane working its card when one does, else its page.
// The away line's CI failed events ask this too, so the two rows for one pull request land alike.
export function failedTarget(row: ManagerRow, cardId: string, url: string): NeedTarget {
  return { kind: 'pull-request', cardId, url, pane: workingPane(row, cardId) };
}

// A card's pull request whose checks failed, by what the pull request sweep last heard of it,
// so it leaves once they pass, run again, or the pull request closes. A ready one is no need: main
// lands those. A finished or cancelled card is left off: the sweep stops asking about it, and its
// red would never clear.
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

// A job of this project's that failed in the last hour: anything but an exit 0, a cancel excepted, which
// was somebody's choice. The project is the one of the pane that registered it, so a project not open
// has no row and its jobs are left off with it. Named with the pane that ran it, which Enter goes to
// while this page still has it.
function failedJobNeeds(row: ManagerRow, base: Base, { jobs, now }: MachineReads): Need[] {
  return jobs.flatMap((job): Need[] => {
    if (job.project !== row.path || job.ended === null || !failedEnding(job.ended)) return [];
    const ended = job.endedAt === null ? undefined : timeOf(job.endedAt);
    if (ended === undefined || now - ended >= FAILED_JOB_MS) return [];
    const panes = job.panes.map(paneFromId);
    const open = panes.flatMap((pane) => (pane.slot === row.slot ? row.panes.filter((candidate) => candidate.index === pane.index) : []))[0];
    const name = open?.name ?? (panes[0] === undefined ? undefined : paneLabel(panes[0].index));
    return [{
      ...base,
      kind: 'job',
      subject: name === undefined ? shownCommand(job.command) : `${shownCommand(job.command)} · ${name}`,
      since: ended,
      target: { kind: 'job', id: job.id, log: job.log, pane: open?.index ?? null },
      // Not by its slot, which another project can have since a restart.
      isMains: panes.some((pane) => pane.index === MAIN_INDEX),
    }];
  });
}

// A pane near its memory cap: the row's yellow Memory figure, aged from when main's sweep first found it
// so, and gone once it drops below.
function memoryNeeds(row: ManagerRow, base: Base, { now }: MachineReads): Need[] {
  return row.panes.flatMap((pane): Need[] => (nearCap(pane.memory)
    ? [{ ...base, kind: 'memory', subject: pane.name, since: pane.memory.nearSince ?? now, target: { kind: 'pane', index: pane.index } }]
    : []));
}

// Oldest first: the thing that has waited longest is the one to do next. A stable sort, so two items
// from the same moment keep the order the projects are in.
export function needsYou(
  rows: readonly ManagerRow[],
  boardOf: (projectPath: string) => Board | undefined,
  dirty: ReadonlySet<string>,
  pullRequestsOf: (projectPath: string) => Readonly<Record<string, PullRequestShown>>,
  machine: MachineReads,
  runsOf: (projectPath: string) => RunMarks = () => ({}),
): Need[] {
  return rows.flatMap((row) => {
    const board = boardOf(row.path);
    const base = { slot: row.slot, project: row.name, projectPath: row.path };
    return [
      ...paneNeeds(row, base), ...worktreeNeeds(row, base, board, dirty), ...reviewNeeds(base, board, pullRequestsOf(row.path)),
      ...failedChecksNeeds(row, base, board, pullRequestsOf(row.path)), ...failedJobNeeds(row, base, machine),
      ...memoryNeeds(row, base, machine), ...runNeeds(row, base, board, runsOf(row.path)),
    ];
  }).sort((first, second) => first.since - second.since);
}

// One string per item, the way the manager's lines are named, so the highlight stays on an item while
// the list around it moves.
export function needKey(need: Need): string {
  const { target } = need;
  const id = target.kind === 'pane' ? `${target.index}` : target.kind === 'job' ? target.id : target.cardId;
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
