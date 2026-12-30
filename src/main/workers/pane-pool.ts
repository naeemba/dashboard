import type { WorkerState } from '../../shared/app/bridge';
import { relativeAge } from '../../shared/app/age';
import { baseName } from '../../shared/app/base-name';
import { cardById, isColumnNamed, listedColumn, selectionOf, type Board } from '../../shared/board/board';
import { isWorkOver, mergedAt } from '../../shared/board/pull-request-line';
import { renamedTo, type ColumnRename } from '../../shared/board/column-changes';
import { columnEntry } from '../../shared/board/column-entry';
import { isPaused, pausedOnlyOnCi, type HoldKind, type StopWaiting } from '../../shared/workers/worker-roster';
import { paneTaskLabel, workerAbout } from '../../shared/panes/terminals';
import { isRecord } from '../../shared/app/is-record';
import { isWorkerKindOrNull } from '../../shared/panes/pane-kind';
import { workerChoiceOf, type WorkerChoice } from '../../shared/workers/worker-choice';
import type { Settings, WorkerCaps } from '../../shared/settings/settings';
import { isFilledText, isFilledTextOrNull } from '../actions/input';
import type { BudgetVerdict } from '../command/budget-cli';
import { finishedColumnOf } from './auto-release';
import { isLimitHold } from './usage-limit';
import type { RunWords } from './session-cli';
import { readAskingAgent } from './asking-agent';

// The app-held pane pool's decisions (workers-decision-11): which workers hold one of the cap's
// slots, which queued entry starts next or why each waits, and what a pool answers. The pool
// itself, its file and its doors are pane.start, pane.queue and pane.unqueue (actions/pane/queue.ts).

// What a queued entry starts, chosen then and not before: a run claims its pane at the start, a ship
// makes its worktree at the start, a review swaps its worktree at the start.
export type QueuedWork =
  // `pane start`'s words: --project, then run's. `folder` is --in's, already resolved.
  | { kind: 'run'; project: string | null } & RunWords
  // `choice` is board ship's --model, --effort and --mode, kept until the agent starts.
  | { kind: 'ship'; title: string; choice: WorkerChoice }
  // `byHand` when a person or a session with their rights asked for it, not the app itself.
  | { kind: 'review'; byHand?: true }
  // A column's instruction on a card in it (columns/column-runs.ts).
  // `byHand` when a person, or a session with their rights, moved it there or ran it again, on a branch an agent
  // in the sandbox had worked on.
  | { kind: 'column'; title: string; column: string; byHand?: true };

export type ReturnTo = { from: string; into: string };

export type RunWork = Extract<QueuedWork, { kind: 'run' }>;
export type CardWork = Exclude<QueuedWork, RunWork>;

export type QueueEntry = {
  // q7: the counter's, never reused, so a main's stale id never withdraws somebody else's entry.
  id: string;
  // The page whose main is told when it starts, and who may withdraw it.
  dispatcherPath: string;
  // The project the work is in, whose board its card and --after card are on.
  projectPath: string;
  cardId: string | null;
  // A card that must be finished, cancelled or merged first (`--after`).
  after: string | null;
  // The move into Ship, Review or a column with an instruction that queued it, for a withdrawal to
  // undo, or null: a start no move made (`board ship`, `pane start`), or one made on the board screen,
  // which has saved its move already when the app hears of it.
  returnTo: ReturnTo | null;
  queuedAt: string;
  work: QueuedWork;
};

// The move a withdrawal undoes, as the queue's file and every door that starts work read it: null, or
// undefined for one that does not read.
export function columnsBack(stored: unknown): ReturnTo | null | undefined {
  if (stored === null) return null;
  return isRecord(stored) && isFilledText(stored.from) && isFilledText(stored.into) ? { from: stored.from, into: stored.into } : undefined;
}

// What an entry starts, as the queue's file and pane.start's door both read it, or undefined.
export function queuedWork(stored: unknown): QueuedWork | undefined {
  if (!isRecord(stored)) return undefined;
  if (stored.kind === 'review') return { kind: 'review', ...(stored.byHand === true && { byHand: true }) };
  if (stored.kind === 'column') return isFilledText(stored.title) && isFilledText(stored.column) ? { kind: 'column', title: stored.title, column: stored.column, ...(stored.byHand === true && { byHand: true }) } : undefined;
  const choice = workerChoiceOf(stored.choice);
  if (choice === undefined) return undefined;
  if (stored.kind === 'ship') return isFilledText(stored.title) ? { kind: 'ship', title: stored.title, choice } : undefined;
  const { project, prompt, card, worktree, from, folder, as, name } = stored;
  if (stored.kind !== 'run' || !isFilledText(prompt) || !isFilledTextOrNull(project) || !isFilledTextOrNull(card) || typeof worktree !== 'boolean' || !isFilledTextOrNull(folder) || !isWorkerKindOrNull(as)) return undefined;
  if ((from !== undefined && !isFilledText(from)) || (name !== undefined && !isFilledText(name))) return undefined;
  const asker = readAskingAgent(stored.asker);
  if (asker === null) return undefined;
  return { kind: 'run', project, prompt, card, worktree, ...(from === undefined ? {} : { from }), folder, as, choice, ...(name === undefined ? {} : { name }), ...(asker && { asker }) };
}

export type SlotLook = {
  // A main's worker with its agent in the pane: one a main ran, a card's agent, a review's.
  mainsWorker: boolean;
  // What its hooks last said, undefined until they say anything.
  state: WorkerState | undefined;
  // What its last Stop hook said it waits on, undefined until one says.
  waiting: StopWaiting | undefined;
  // Its card is finished or `pane landed` kept it: only `pane finish` is left for it.
  workIn: boolean;
  // How many `pr wait` and `pr land` runs of its own are waiting on CI now (pane.ci-wait).
  ciWaits: number;
  // How long ago its hooks last said anything, in milliseconds.
  quietFor: number;
};

// How long a turn's end holds its slot before it frees it. A background task that finishes just
// before a Stop is not in that Stop's count, and its notification starts the next turn a few
// milliseconds later: kamandsystem's 1:1 stopped at 16:05:56.117 and was at work again by .189, and
// the drain its Stop ran had already started a fifth pane under a cap of 4.
export const STOP_SETTLE_MS = 5_000;

// Running, blocked on a question and paused on its own background work each hold a slot: the first is
// working, the other two carry on by themselves (an answer, a wake-up). Done frees it, and so does a
// pause whose work is in, or one whose only background work is waiting on CI: `pr wait` and `pr land`
// say when they are, and ask for the slot back before they return (pane.ci-resume). A scheduled
// wake-up is no running work. A Claude opened by hand and main itself are no main's worker. Any of
// those ends holds the slot for STOP_SETTLE_MS first.
// ponytail: a wake-up that fires while its slot is given back runs over the cap until its turn ends;
// count wake-ups as holding if that shows.
export function holdsSlot(look: SlotLook): boolean {
  if (!look.mainsWorker) return false;
  if (look.state !== 'done' || look.quietFor < STOP_SETTLE_MS) return true;
  if (!isPaused(look.waiting) || look.workIn) return false;
  return !pausedOnlyOnCi(look.waiting, look.ciWaits);
}

// A CI wait is the `pr wait` or `pr land` process that asked for it (pane.ci-wait), by process id,
// and lasts only while that process does: one killed by any signal, SIGKILL included, never asks for
// its slot back, so a wait whose process is gone is over, read at every count the drain makes, and
// its worker's other background work holds the slot again, over the cap if the pool gave the slot
// away meanwhile, since a dead process cannot wait for room.
// ponytail: a pid reused by another process reads as the wait still live; the next Stop's background
// count (settle) lowers it.
export function liveWaits(pids: readonly number[], alive: (pid: number) => boolean): number[] {
  return pids.filter((pid) => alive(pid));
}

// No limit configured never holds the queue: limit none, or a cap with no weekly cap set, which is what
// a fresh install has. Otherwise anything but under the limit holds it, a stale reading included.
export function budgetHold(budget: Settings['budget'], verdict: () => BudgetVerdict): string | null {
  if (budget.limit === 'none' || (budget.limit === 'cap' && budget.weeklyCap === null)) return null;
  const read = verdict();
  return read.exitCode === 0 ? null : read.line;
}

// `why` is empty for ready.
export type Readiness = { state: 'ready' | 'wait' | 'drop'; why: string };

// What an entry's start waits on, given the facts about it now. A card already finished or
// cancelled is dropped, unless the start is that column's own run, so one cancelled while queued never
// starts an hour later, and so is a card deleted, or moved out of the column whose move queued it:
// dragged back out of Ship, it is not shipped twenty minutes later. A board that cannot be read drops
// nothing, and holds a ship or a review, which only starts for a card it can find: a card file caught
// mid-write comes back once it parses. A closed project waits, unless the start opens it (--project,
// as `pane claim --project` does), and so does a closed page of the main that queued it, which is the
// one told how the start went. An --after card holds the entry until it is finished or its pull request
// merged, whichever is first (board-decision-28), and again once it is moved back to work. A waiting entry never
// holds up the ones behind it. The board is read only for an entry with a card or an --after card.
export function readiness(entry: QueueEntry, open: (path: string) => boolean, boardOf: () => Board | null): Readiness {
  const board = entry.cardId === null && entry.after === null ? null : boardOf();
  const gone = board === null ? null : cardGone(board, entry);
  if (gone !== null) return { state: 'drop', why: gone };
  const opensItself = entry.work.kind === 'run' && entry.work.project !== null;
  if (!open(entry.projectPath) && !opensItself) return { state: 'wait', why: `${baseName(entry.projectPath)} is not open` };
  if (!open(entry.dispatcherPath)) return { state: 'wait', why: `${baseName(entry.dispatcherPath)} is not open` };
  if (entry.work.kind !== 'run' && entry.cardId !== null && board === null) return { state: 'wait', why: `the board of ${baseName(entry.projectPath)} cannot be read` };
  if (entry.after !== null && !isWorkIn(board, entry.after)) return { state: 'wait', why: `after ${cardNamed(board, entry.after)}` };
  return { state: 'ready', why: '' };
}

function isWorkIn(board: Board | null, cardId: string): boolean {
  const at = board === null ? null : selectionOf(board, cardId);
  return board !== null && at !== null && isWorkOver(board, at.column, board.columns[at.column].cards[at.card]);
}

// A card as a reason names it, by its title in quotes, or by its id when the board does not have it.
function cardNamed(board: Board | null, cardId: string): string {
  const title = board === null ? undefined : cardById(board, cardId)?.title;
  return title === undefined ? `card ${cardId}` : `"${title}"`;
}

// Why a queued card's start is over before it began, or null. A finished column can have an instruction of
// its own, which a column's run is on: that card is where it should be.
export function cardGone(board: Board, { cardId, returnTo, work, queuedAt }: QueueEntry): string | null {
  if (cardId === null) return null;
  const finished = work.kind === 'column' ? null : finishedColumnOf(board, cardId);
  if (finished !== null) return `card ${cardId} is ${finished}`;
  const at = selectionOf(board, cardId);
  if (at === null) return `card ${cardId} is not on the board`;
  // Queued before the merge, for work that is in since. What the merge itself starts is queued after it.
  if (mergedAt(board.columns[at.column].cards[at.card]) > Date.parse(queuedAt)) return `card ${cardId}'s pull request merged`;
  // A column's run asked for again was started by no move, and is still of that column alone.
  const into = work.kind === 'column' ? work.column : returnTo?.into;
  if (into !== undefined && !isColumnNamed(board.columns[at.column].name, into)) return `card ${cardId} left ${into}`;
  return null;
}

// The entry's column, and the ones its card came from and went to, under their new name.
export function renameColumnOf(entry: QueueEntry, rename: ColumnRename): void {
  const named = (name: string): string => renamedTo(name, rename);
  if (entry.work.kind === 'column') entry.work.column = named(entry.work.column);
  if (entry.returnTo !== null) entry.returnTo = { from: named(entry.returnTo.from), into: named(entry.returnTo.into) };
}

// The slots held in each project, keyed by its path: a pane by the page it is on, a start under way by
// its entry's project.
export type Running = ReadonlyMap<string, number>;

// Why nothing more may start anywhere, the total cap reached, or null.
export function totalReached(running: Running, caps: WorkerCaps): string | null {
  const total = [...running.values()].reduce((sum, count) => sum + count, 0);
  return caps.total !== null && total >= caps.total ? `${total} running, the total cap is ${caps.total}` : null;
}

// Why nothing more may start in this project by its own cap, or null.
function projectReached(running: Running, caps: WorkerCaps, projectPath: string): string | null {
  const here = running.get(projectPath) ?? 0;
  return caps.project !== null && here >= caps.project ? `${here} running in ${baseName(projectPath)}, the cap per project is ${caps.project}` : null;
}

// Why nothing more may start in this project, either cap reached, or null.
export function capReached(running: Running, caps: WorkerCaps, projectPath: string): string | null {
  return totalReached(running, caps) ?? projectReached(running, caps, projectPath);
}

// Why the queue has not started what it holds (one reading for every door that says so: `pane queue`,
// the `queued q7, 2nd: …` answer of a start, the workers popup). `all` holds every entry: the total
// cap, the budget, a restart. `each` is an entry's own reason by id: a card it waits on, its project
// at its cap, a project closed. An entry in neither starts at the next drain. Kept apart because a
// queue that printed only its first entry's reason read as the whole queue stuck behind it.
// `full` is the cap an entry's project is at, by the entry's id, for one whose own reason is that.
// `gate` is which gate `all` came from, absent while it is null: the usage limit answers through the
// budget's gate (session-requests.ts), told apart by its words (isLimitHold).
export type QueueWaits = { all: string | null; gate?: Exclude<HoldKind, 'limit'>; each: ReadonlyMap<string, string>; full?: ReadonlyMap<string, string> };

export const NO_WAITS: QueueWaits = { all: null, each: new Map() };

type ReadEntry = { entry: QueueEntry } & Readiness;

// The budget is read only when some entry has no reason of its own, as nextToStart reads it only when
// something would start.
function waitsOf(read: readonly ReadEntry[], running: Running, caps: WorkerCaps, budget: () => string | null): QueueWaits {
  const full = new Map<string, string>();
  const each = new Map(read.flatMap(({ entry, state, why }): [string, string][] => {
    if (state !== 'ready') return [[entry.id, why]];
    const slot = projectReached(running, caps, entry.projectPath);
    if (slot === null) return [];
    full.set(entry.id, slot);
    return [[entry.id, `waits for a slot: ${slot}`]];
  }));
  const waits = { each, ...(full.size > 0 && { full }) };
  const total = totalReached(running, caps);
  if (total !== null) return { all: total, gate: 'cap', ...waits };
  const held = each.size < read.length ? budget() : null;
  return held === null ? { all: null, ...waits } : { all: held, gate: 'budget', ...waits };
}

export function queueWaits(
  entries: readonly QueueEntry[], running: Running, caps: WorkerCaps, budget: () => string | null, readinessOf: (entry: QueueEntry) => Readiness,
): QueueWaits {
  return waitsOf(entries.map((entry) => ({ entry, ...readinessOf(entry) })), running, caps, budget);
}

// Why this entry has not started: its own reason, else what holds them all, else null.
export function waitOf(waits: QueueWaits, id: string): string | null {
  return waits.each.get(id) ?? waits.all;
}

// The usage limit answers through the budget's gate (session-requests.ts), told apart by its words.
export function gateOf({ all, gate }: QueueWaits): HoldKind | null {
  return gate === 'budget' && all !== null && isLimitHold(all) ? 'limit' : gate ?? null;
}

// The same for a card, which says apart whether only a place is missing. `why` is empty when nothing is known.
export type StartWait = { isForPlace: boolean; why: string };
export function startWait(waits: QueueWaits, id: string): StartWait {
  const cap = waits.full?.get(id);
  if (cap !== undefined) return { isForPlace: true, why: cap };
  const own = waits.each.get(id);
  if (own !== undefined) return { isForPlace: false, why: own };
  const gate = gateOf(waits);
  // The budget's own words are a paragraph on a card, which the queue and the status bar say in full.
  if (gate === 'budget') return { isForPlace: false, why: 'the usage cap holds the queue' };
  return { isForPlace: gate === null || gate === 'cap', why: waits.all ?? '' };
}

export type NextStart = { start: QueueEntry } | { drop: QueueEntry; why: string } | { held: QueueWaits };

// The entry to start next, the first in the queue's order (inStartOrder), or one to drop, or why
// each waits. The total cap holds every entry; a project at its own cap waits as a closed one does,
// letting later entries for other projects go ahead. The budget is read last, and only when
// something would start.
export function nextToStart(
  entries: readonly QueueEntry[], running: Running, caps: WorkerCaps, budget: () => string | null, readinessOf: (entry: QueueEntry) => Readiness,
): NextStart {
  if (entries.length === 0) return { held: NO_WAITS };
  const read = entries.map((entry) => ({ entry, ...readinessOf(entry) }));
  const dropped = read.find(({ state }) => state === 'drop');
  if (dropped !== undefined) return { drop: dropped.entry, why: dropped.why };
  const waits = waitsOf(read, running, caps, budget);
  const first = read.find(({ entry }) => !waits.each.has(entry.id));
  return waits.all === null && first !== undefined ? { start: first.entry } : { held: waits };
}

// A worker asking for its slot back once CI is done (pane.ci-resume), as the drain reads it: the
// project of the page it is on, null once it is no main's worker, and whether it holds a slot anyway.
export type Resumer = { projectPath: string | null; holds: boolean };

// The first resumer that may go on now, ahead of every queued entry, or -1. One that is no longer a
// worker, or holds a slot already (running again, or other background work), takes none; any other
// needs room under both caps.
// Each resumer is looked up only when it is reached.
export function nextResume<T>(resumers: readonly T[], look: (resumer: T) => Resumer, running: Running, caps: WorkerCaps): number {
  return resumers.findIndex((resumer) => {
    const { projectPath, holds } = look(resumer);
    return projectPath === null || holds || capReached(running, caps, projectPath) === null;
  });
}

// The column a withdrawn entry's card goes back to, or why it stays. Only a card still where the move
// put it goes back, never into a column whose entry starts something: back into Review would start the
// review being withdrawn from Ship. Nor into one off the board, which `board move` refuses.
export function withdrawnColumn(entry: QueueEntry, board: Board | null): { back: string } | { stays: string } | null {
  if (entry.cardId === null || entry.returnTo === null || board === null) return null;
  const at = selectionOf(board, entry.cardId);
  if (at === null || !isColumnNamed(board.columns[at.column].name, entry.returnTo.into)) return null;
  const { from, into } = entry.returnTo;
  const back = listedColumn(board, from);
  if (back === -1) return { stays: `card ${entry.cardId} stays in ${into}: ${from} is not on the board any more` };
  if (columnEntry({ column: board.columns[back], source: 'command', autoLoop: false, projectBoard: true }) !== 'nothing') {
    return { stays: `card ${entry.cardId} stays in ${into}: back in ${from} would start it again` };
  }
  return { back: from };
}

// Why the entry may not be queued, or null. A card queued twice would start two agents in one
// worktree; an --after card the board does not have would hold the entry for good.
export function queueRefusal(queued: readonly QueueEntry[], entry: QueueEntry, board: Board | null): string | null {
  const twin = entry.cardId === null ? undefined : queued.find((each) => each.cardId === entry.cardId);
  if (twin !== undefined) return `card ${entry.cardId} is already queued as ${twin.id}`;
  if (entry.after !== null && (board === null || selectionOf(board, entry.after) === null)) return `no card ${entry.after} on the board to wait on`;
  return null;
}

// Reviews ahead of ships and runs, each kind in the order it came (workers-decision-11): a review
// carries an open pull request to its merge, which is what an --after chain waits on. Stable, so the
// queue's order stays the order it starts in, the one every place it prints reads.
export function inStartOrder(entries: readonly QueueEntry[]): QueueEntry[] {
  return entries.toSorted((one, other) => startRank(one) - startRank(other));
}

const startRank = (entry: QueueEntry): number => (entry.work.kind === 'review' ? 0 : 1);

// At the head of its kind with --first, else at the back of it.
export function placed(entries: readonly QueueEntry[], entry: QueueEntry, first: boolean): QueueEntry[] {
  return inStartOrder(first ? [entry, ...entries] : [...entries, entry]);
}

export function ordinal(position: number): string {
  const tens = position % 100;
  if (tens >= 11 && tens <= 13) return `${position}th`;
  return `${position}${['th', 'st', 'nd', 'rd'][position % 10] ?? 'th'}`;
}

// What an entry starts in a few words, for the manager's queues screen: a card's title, or the head
// of the prompt. A review's card is named by id: the queue keeps no title for it.
export function entryTitle(entry: QueueEntry): string {
  if (entry.work.kind === 'ship') return entry.work.title;
  if (entry.work.kind === 'column') return `${entry.work.column}: ${entry.work.title}`;
  if (entry.work.kind === 'review') return `review of card ${entry.cardId}`;
  return paneTaskLabel(entry.work.name) ?? workerAbout(entry.work.prompt);
}

// What the entry is, as `pane queue` and the workers popup list it.
export function entryAbout(entry: QueueEntry): string {
  if (entry.work.kind === 'ship') return `ship ${entry.cardId} "${entry.work.title}"`;
  if (entry.work.kind === 'review') return `review ${entry.cardId}`;
  if (entry.work.kind === 'column') return `${entry.work.column} ${entry.cardId} "${entry.work.title}"`;
  return `run ${entryTitle(entry)}`;
}

// `pane queue`: a line per entry in the order they start, each ending in its own reason, then a held
// line only for what holds every entry.
export function queueText(entries: readonly QueueEntry[], waits: QueueWaits, now: number): string {
  if (entries.length === 0) return 'nothing queued';
  const lines = entries.map((entry, at) => [
    entry.id, ordinal(at + 1), baseName(entry.projectPath), entryAbout(entry), `queued ${relativeAge(entry.queuedAt, now) ?? ''}`,
    ...(waits.each.has(entry.id) ? [waits.each.get(entry.id)] : []),
  ].join('\t'));
  return waits.all === null ? lines.join('\n') : [...lines, `held: ${waits.all}`].join('\n');
}
