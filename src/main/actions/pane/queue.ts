import type { Refused } from '../../../shared/app/bridge';
import type { Board } from '../../../shared/board/board';
import type { ColumnRename } from '../../../shared/board/column-changes';
import { failureText } from '../../../shared/errors/failure';
import type { WorkerCaps } from '../../../shared/settings/settings';
import { capReached, cardGone, columnsBack, gateOf, inStartOrder, liveWaits, nextResume, nextToStart, NO_WAITS, ordinal, placed, queuedWork, queueRefusal, queueText, queueWaits, readiness, renameColumnOf, startWait, waitOf, withdrawnColumn, type NextStart, type QueueEntry, type QueueWaits, type Running, type StartWait } from '../../workers/pane-pool';
import type { AskingAgent } from '../../workers/asking-agent';
import type { SavedQueue } from '../../workers/pane-queue-store';
import { action, bind, isNeedless, isRefused, needless, type BoundAction } from '../action';
import { paneCiResume, paneCiWait } from './ci-wait';
import { isFilledText, isFilledTextOrNull } from '../input';
import type { FrictionDraft } from '../../../shared/friction/friction-entry';
import { budgetNotices, type BudgetHeld } from '../../workers/budget-hold';
import type { HoldKind } from '../../../shared/workers/worker-roster';
import { commandRefusal, whileOn } from '../../../shared/features/features';
import { informationOnly, noticeText, type MainNotice } from '../../messages/notice';

// The app-held pane pool (workers-decision-11): every start of new work, from `pane start`, a ship
// and a review, goes through pane.start, which starts it now when a slot is free and nothing is queued
// ahead of it, or queues it. pane.queue lists the queue and pane.unqueue withdraws an entry. drainQueue
// starts what the slots freed allow; the state changes that free one call it (session-requests.ts),
// and so does a timer, for what frees no slot: an --after card finishing, a project opening, the budget
// reading. `pane run` into a pane main holds never queues, but holds its slot the same way (`hold`).
// Restore, `pane send` and New Claude never come here: they carry on work already begun.

type PanePool = SavedQueue & {
  // The entries a start is under way for, each holding its slot until the start settles: a ship's
  // worktree takes minutes before its agent is in a pane to count.
  starting: Map<string, QueueEntry>;
  // The project of each `pane run` under way into a pane main holds (hold), its slot held the same way.
  held: string[];
  // False until the panes a restart brings back are back and counted.
  ready: boolean;
  // Each worker's `pr wait` and `pr land` runs waiting on CI now (pane.ci-wait), by pane id: the
  // process id of each, counted only while that process runs (liveWaits).
  ciWaits: Map<string, number[]>;
  // The workers whose CI is done, waiting for their slot back, served ahead of every entry
  // (pane.ci-resume). Never saved: the run waiting on the answer does not outlive the app.
  resuming: { id: string; pid: number; resolve(): void }[];
  // Why each entry waited at the last drain: a reason changing (reasonsKey) saves the queue, whose
  // `save` tells the workers popup and the cards to read it again, though no entry came or went.
  waits: QueueWaits;
  // How each entry that left the queue this run came out, by queue id: the line its main is told, for
  // `pane queue <id>`. Main polled `pane queue | grep q12` after a start and met an exit 1 once the
  // entry had started, with nothing saying where it went.
  // ponytail: never trimmed, a line per start for the run (KBs); drop the oldest past a few hundred if it shows.
  settled: Map<string, string>;
  // The mains told the usage cap holds the queue (budget-hold.ts), and the budget's last answer in the
  // drain under way, undefined until it asks.
  budgetHeld: BudgetHeld;
  // The entries it held at that drain, by id: one waiting on a reason of its own is not among them.
  budgetHolds: ReadonlySet<string>;
  budgetRead: string | null | undefined;
};

export type PaneQueuePorts = {
  pool: PanePool;
  save(saved: SavedQueue): void;
  // The panes holding a slot now (holdsSlot), counted by the project of the page each is on.
  running(): Running;
  // settings.workers.cap and totalCap, read at each drain.
  cap(): WorkerCaps;
  // The project of the page a main's worker is on, null for a pane that is no main's worker: main
  // itself, a Claude opened by hand, a pane gone.
  worker(id: string): string | null;
  // Whether the pane holds a slot now (holdsSlot).
  holds(id: string): boolean;
  // Whether a CI wait's process still runs (processAlive).
  alive(pid: number): boolean;
  // Why the budget holds the queue, or null (budgetHold).
  budget(): string | null;
  open(projectPath: string): boolean;
  board(projectPath: string): Board | null;
  // The board the drain reads, null also while a card file does not parse (mid-write in a board
  // sync), so the card it skips is not taken as deleted and its entry dropped.
  drainBoard(projectPath: string): Board | null;
  // The start itself: the run's claim and run, the ship, the review. A refusal is the start's.
  begin(entry: QueueEntry): Promise<{ output: string } | Refused>;
  // card.move, for a withdrawn card going back to the column it came from.
  move(projectPath: string, cardId: string, column: string): Promise<{ output: string } | Refused>;
  // An entry taken out without starting, dropped or withdrawn, for what waited on its start.
  gone(entry: QueueEntry): void;
  // Why a column's run, or a ship, waits though its card is ready, or null (column-runs.ts).
  runHeld(entry: QueueEntry, board?: Board): string | null;
  // The columns' runs looked at, at each drain asked for from outside: one may be over, or its agent have
  // stopped without a result.
  look(): void;
  // A notice to the main of that page, or to the agent that asked, behind whatever it is doing.
  tell(dispatcherPath: string, notice: MainNotice, asker?: AskingAgent): void;
  // A line on the status bar, kept there while `stays`; an empty one clears it.
  status(text: string, stays: boolean): void;
  // A start that failed, in the friction log (docs/friction).
  friction(draft: FrictionDraft): void;
  now(): number;
};

export type PaneStartInput = Omit<QueueEntry, 'id' | 'queuedAt'> & { first: boolean };

function startInput(raw: Record<string, unknown>): PaneStartInput | Refused {
  const { dispatcherPath, projectPath, cardId, after, first, work, returnTo = null } = raw;
  if (!isFilledText(dispatcherPath) || !isFilledText(projectPath)) return { refused: 'no project was given' };
  if (!isFilledTextOrNull(cardId) || !isFilledTextOrNull(after) || typeof first !== 'boolean') return { refused: 'the start was not one the app could read' };
  const read = queuedWork(work);
  const back = columnsBack(returnTo);
  if (read === undefined || back === undefined) return { refused: 'the start was not one the app could read' };
  return { dispatcherPath, projectPath, cardId, after, first, work: read, returnTo: back };
}

// The slots held: the panes', and each start under way's in its project. Every cap check reads this.
function taken(ports: PaneQueuePorts): Running {
  const running = new Map(ports.running());
  const add = (projectPath: string) => running.set(projectPath, (running.get(projectPath) ?? 0) + 1);
  for (const { projectPath } of ports.pool.starting.values()) add(projectPath);
  for (const projectPath of ports.pool.held) add(projectPath);
  return running;
}
// A column's run still starting is kept as queued, so a restart starts it again: its worktree can take minutes,
// and the card would sit in its column with nothing on it.
function save(ports: PaneQueuePorts): void {
  const starting = [...ports.pool.starting.values()].filter((entry) => entry.work.kind === 'column');
  ports.save({ next: ports.pool.next, entries: [...starting, ...ports.pool.entries] });
}

// The queue as it stands, for nextToStart and queueWaits. Each project's board is read once.
function standing(ports: PaneQueuePorts): Parameters<typeof nextToStart> {
  const boards = new Map<string, Board | null>();
  const boardOf = (projectPath: string): Board | null => {
    if (!boards.has(projectPath)) boards.set(projectPath, ports.drainBoard(projectPath));
    return boards.get(projectPath) ?? null;
  };
  const budget = () => (ports.pool.budgetRead = ports.budget());
  const running = taken(ports);
  const caps = ports.cap();
  // Asked only once a slot is free for it: the answer runs git, and a full pool drains every few seconds.
  const runHeld = (entry: QueueEntry): string | null => (capReached(running, caps, entry.projectPath) === null ? ports.runHeld(entry, boardOf(entry.projectPath) ?? undefined) : null);
  return [
    ports.pool.entries, running, caps, budget,
    (entry) => {
      const off = commandRefusal('pane', entry.projectPath);
      if (off !== null) return { state: 'wait', why: off };
      const read = readiness(entry, ports.open, () => boardOf(entry.projectPath));
      if (read.state !== 'ready') return read;
      const held = startingOn(ports, entry) ?? (entry.work.kind === 'column' || entry.work.kind === 'ship' ? runHeld(entry) : null);
      return held === null ? read : { state: 'wait', why: held };
    },
  ];
}

// Another start still under way on an entry's card, as a reason to wait: a card moved on while its
// worktree was being made for the column it left would otherwise be refused here as queued twice, and
// never run.
function startingOn(ports: PaneQueuePorts, { cardId }: QueueEntry): string | null {
  if (cardId === null) return null;
  const other = [...ports.pool.starting.values()].find((each) => each.cardId === cardId);
  return other === undefined ? null : `${other.id} is still starting on the card`;
}

// Why no start may go ahead until a restart is done, or null: until the panes it brings back are
// back, `taken` does not count them.
function restarting(ports: PaneQueuePorts): string | null {
  return ports.pool.ready ? null : 'the panes a restart brings back are not all back yet';
}

// Why a start into this project must wait, the first of the gates the drain reads, in its order: a
// restart not done (unlooked), the caps over `taken`, the budget last (nextToStart). `hold` reads it
// for the starts that never queue, so a gate added here holds `pane run` too.
function startHeld(ports: PaneQueuePorts, projectPath: string): string | null {
  return restarting(ports) ?? capReached(taken(ports), ports.cap(), projectPath) ?? ports.budget();
}

// What the queue says without being looked at, or null. An empty queue asks nothing: a drain runs on
// every hook's notify, and counting the slots walks every open pane.
function unlooked(ports: PaneQueuePorts): QueueWaits | null {
  if (ports.pool.entries.length === 0) return NO_WAITS;
  const all = restarting(ports);
  return all === null ? null : { ...NO_WAITS, all, gate: 'restart' };
}

// What would start next, as it stands.
function next(ports: PaneQueuePorts): NextStart {
  const held = unlooked(ports);
  return held === null ? nextToStart(...standing(ports)) : { held };
}

// Why each entry waits, for the doors that only say so (`pane queue`, the workers popup).
function waitsNow(ports: PaneQueuePorts): QueueWaits {
  return unlooked(ports) ?? queueWaits(...standing(ports));
}

// The start of one entry, its slot taken before the first await, so two drains in one tick never both
// see a free slot. Its main is told how it went unless it is the caller waiting on the answer.
function begin(ports: PaneQueuePorts, entry: QueueEntry, quiet: boolean): Promise<{ output: string } | Refused> {
  ports.pool.starting.set(entry.id, entry);
  const started = ports.begin(entry).catch((error: unknown): Refused => ({ refused: failureText(error) }));
  void started.then((result) => {
    ports.pool.starting.delete(entry.id);
    // A review that started says so to its project's main itself, whichever door started it
    // (review-flow.ts), so it is not said twice here when that main is the one that asked. Another
    // page's main, the manager's included, still hears it here.
    const toldElsewhere = entry.work.kind === 'review' && !isRefused(result) && entry.dispatcherPath === entry.projectPath;
    // A start that started asks main for nothing: it rides with the next notice that wakes main.
    const line = isRefused(result) ? `${entry.id} did not start: ${result.refused}` : informationOnly(`${entry.id} started: ${result.output}`);
    if (isRefused(result) && !isNeedless(result)) recordFailedStart(ports, entry, result.refused);
    settle(ports, entry, line, !quiet && !toldElsewhere);
    // Saved as starting until now.
    drainQueue(ports, null, entry.work.kind === 'column');
  });
  return started;
}

// Every start that fails comes through begin: a ship, a review, a `pane start`, now or from the queue.
function recordFailedStart(ports: PaneQueuePorts, entry: QueueEntry, refused: string): void {
  ports.friction({
    kind: 'start-failed', text: refused, command: `${entry.work.kind} ${entry.id}`, project: entry.projectPath,
    ...(entry.cardId === null ? {} : { card: entry.cardId }), ...('title' in entry.work ? { cardTitle: entry.work.title } : {}),
  });
}

// How an entry left the queue, kept for `pane queue <id>` and told to its main when `tell`.
function settle(ports: PaneQueuePorts, entry: QueueEntry, line: MainNotice, tell: boolean): void {
  ports.pool.settled.set(entry.id, noticeText(line));
  if (tell) ports.tell(entry.dispatcherPath, line, entry.work.kind === 'run' ? entry.work.asker : undefined);
}

// An entry's place in the queue and why it waits, as a start's answer and `pane queue <id>` say it.
const place = (at: number, why: string | null) => `${ordinal(at + 1)}${why === null ? '' : `: ${why}`}`;

const reasonsKey = ({ all, each }: QueueWaits) => JSON.stringify([all, [...each]]);

type Drained = { own?: Promise<{ output: string } | Refused>; waits: QueueWaits };

// Every entry the free slots allow started, and every dropped one taken out with its main told, then
// the queue saved once if anything changed, `changed` saying the caller changed it first. `own` is the
// start or drop of the entry the caller is answering for, which is told nothing.
export function drainQueue(ports: PaneQueuePorts, answering: string | null = null, changed = false): Drained {
  let own: Drained['own'];
  ports.pool.budgetRead = undefined;
  for (;;) {
    if (resumeOne(ports)) continue;
    const step = next(ports);
    if ('held' in step) {
      const isNews = changed || reasonsKey(step.held) !== reasonsKey(ports.pool.waits);
      // Before the save, which has the cards read it.
      ports.pool.waits = step.held;
      if (isNews) save(ports);
      tellBudget(ports, step.held);
      return { own, waits: step.held };
    }
    const entry = 'drop' in step ? step.drop : step.start;
    ports.pool.entries = ports.pool.entries.filter((each) => each !== entry);
    changed = true;
    const quiet = entry.id === answering;
    if ('drop' in step) {
      ports.gone(entry);
      const line = `${entry.id} dropped: ${step.why}`;
      settle(ports, entry, line, !quiet);
      if (quiet) own = Promise.resolve({ refused: step.why });
    } else {
      const started = begin(ports, entry, quiet);
      if (quiet) own = started;
    }
  }
}

// The usage cap starting or stopping to hold the queue, said to the mains it holds and on the status bar.
function tellBudget(ports: PaneQueuePorts, waits: QueueWaits): void {
  const said = budgetNotices(ports.pool.budgetHeld, ports.pool.budgetRead, ports.pool.entries, waits);
  ports.pool.budgetHeld = said.held;
  ports.pool.budgetHolds = said.holds;
  // A closed project's main would be given it when it opens, about a queue that has moved on since.
  for (const { path, text } of said.tell) if (ports.open(path)) ports.tell(path, text);
  if (said.status !== null) ports.status(said.status.text, said.status.stays);
}

// The first worker whose slot may come back given it back, its CI wait over, or false for none.
function resumeOne(ports: PaneQueuePorts): boolean {
  const { resuming, ciWaits } = ports.pool;
  if (resuming.length === 0) return false;
  const at = nextResume(resuming, ({ id }) => ({ projectPath: ports.worker(id), holds: ports.holds(id) }), taken(ports), ports.cap());
  if (at === -1) return false;
  const [{ id, pid, resolve }] = resuming.splice(at, 1);
  keepWaits(ports, id, liveWaits(ciWaits.get(id) ?? [], ports.alive).filter((each) => each !== pid));
  resolve();
  return true;
}

// A worker's CI waits set to these, none left forgetting it.
function keepWaits(ports: PaneQueuePorts, id: string, pids: number[]): void {
  if (pids.length > 0) ports.pool.ciWaits.set(id, pids);
  else ports.pool.ciWaits.delete(id);
}

// Queued, then drained: a start with a free slot and nothing ahead of it starts at once, and answers
// what its start answers. Anything else answers where it waits.
const paneStart = action<PaneQueuePorts, PaneStartInput, { output: string }>('pane.start', {
  words: [],
  cardIds: ['cardId', 'after'],
  input: startInput,
  async run(ports, { first, ...input }) {
    // A ship and a review come here by no command, which would have refused them.
    const off = commandRefusal('pane', input.projectPath);
    if (off !== null) return { refused: off };
    const board = ports.board(input.projectPath);
    const entry: QueueEntry = { id: `q${ports.pool.next}`, ...input, queuedAt: new Date(ports.now()).toISOString() };
    if (nestedReview(ports, entry)) {
      ports.pool.next += 1;
      return begin(ports, entry, true);
    }
    // A start queued for a column the card has left is no twin: a drain drops it, and none does while a
    // restart is not done. Nor is a column's run still starting there, which ends without its agent. A
    // ship under way stays one: its own start moves the card out of Ship.
    const isStillOn = (each: QueueEntry) => board === null || cardGone(board, each) === null;
    const queued = ports.pool.entries.filter(isStillOn);
    const starting = entry.work.kind === 'column' ? [] : [...ports.pool.starting.values()].filter((each) => each.work.kind !== 'column' || isStillOn(each));
    const refusal = queueRefusal([...queued, ...starting], entry, board);
    if (refusal !== null) {
      // Moved out of its column and back while its run waits: that run is still the one to come.
      const isQueuedRun = entry.work.kind === 'column' && queued.some((each) => each.cardId === entry.cardId && each.work.kind === 'column');
      return isQueuedRun ? needless(refusal) : { refused: refusal };
    }
    ports.pool.next += 1;
    ports.pool.entries = placed(ports.pool.entries, entry, first);
    const { own, waits } = drainQueue(ports, entry.id, true);
    if (own !== undefined) return own;
    const at = ports.pool.entries.indexOf(entry);
    const why = waitOf(waits, entry.id);
    return { output: `queued ${entry.id}, ${place(at, why)}\n${QUEUED_NEXT}` };
  },
});

// A review's own start asking for it again: a review by hand on a card still in Doing runs card.follow,
// whose move into Review starts the review through card.review, inside the start already holding the
// slot. That start goes on in place rather than queueing behind itself, holding a slot of its own as
// every start does: one taken for a nested start that was a second, separate one would leave its
// review's swap counted nowhere once the first start settled. A nested one counts its review twice
// while it runs, which only holds the queue back. A real second start of the review is
// reviews.review's to refuse (review-flow.ts).
function nestedReview(ports: PaneQueuePorts, entry: QueueEntry): boolean {
  if (entry.work.kind !== 'review') return false;
  return [...ports.pool.starting.values()].some((each) => each.cardId === entry.cardId && each.work.kind === 'review');
}

// Said under every queued answer, so nothing polls for the start.
export const QUEUED_NEXT = 'its main is told when it starts, and in which pane; pane queue <queue id> says where it went';
// The next command for a `pane run` the gates refuse, on a line of its own: tacked onto a stale budget
// reading's long line, main read past it and spent four calls finding pane start.
export const HELD_NEXT = 'next: pane start, with the same words less the pane id, queues the work until it can start in a pane of its own; pane release lets go of one claimed for it';

// The whole queue, or where one entry is: waiting, starting, or how it left (`settled`). An id this
// run never queued is answered too, never refused: a `pane queue q12 && ...` goes on either way.
const paneQueue = action<PaneQueuePorts, { queueId: string | null }, { output: string }>('pane.queue', {
  words: [],
  input: ({ queueId = null }) => (isFilledTextOrNull(queueId) ? { queueId } : { refused: 'pane queue takes nothing, or a queue id like q7' }),
  run: async (ports, { queueId }) => {
    if (queueId === null) return { output: queueText(ports.pool.entries, waitsNow(ports), ports.now()) };
    const at = ports.pool.entries.findIndex((each) => each.id === queueId);
    if (at !== -1) {
      const why = waitOf(waitsNow(ports), queueId);
      return { output: `${queueId} is queued, ${place(at, why)}` };
    }
    if (ports.pool.starting.has(queueId)) return { output: `${queueId} is starting` };
    return { output: ports.pool.settled.get(queueId) ?? `${queueId} is gone: nothing was queued as it since the app started` };
  },
});

// Only by the main it would tell: another project's entry is its main's to withdraw. You, from the
// manager's queues screen (source 'user', which only the screen's door sets), withdraw any, and its main
// is told, since it is not the one looking. A card a move queued goes back to the column it came from,
// through card.move (withdrawnColumn).
type UnqueueInput = { queueId: string; dispatcherPath: string | null };

function unqueueInput({ queueId, dispatcherPath, source }: Record<string, unknown>): UnqueueInput | Refused {
  if (isFilledText(queueId) && source === 'user') return { queueId, dispatcherPath: null };
  return isFilledText(queueId) && isFilledText(dispatcherPath) ? { queueId, dispatcherPath } : { refused: 'pane unqueue needs the id pane queue prints' };
}

const paneUnqueue = action<PaneQueuePorts, UnqueueInput, { output: string }>('pane.unqueue', {
  words: [],
  input: unqueueInput,
  async run(ports, { queueId, dispatcherPath }) {
    const entry = ports.pool.entries.find((each) => each.id === queueId);
    if (entry === undefined) return { refused: ports.pool.starting.has(queueId) ? `${queueId} is already starting` : `nothing queued as ${queueId}` };
    if (dispatcherPath !== null && entry.dispatcherPath !== dispatcherPath) return { refused: `${queueId} was queued by another project's main` };
    // Before the entry is taken off: a rename this read is the first to hear reaches only the queued ones.
    const board = ports.board(entry.projectPath);
    ports.pool.entries = ports.pool.entries.filter((each) => each !== entry);
    const byYou = dispatcherPath === null;
    settle(ports, entry, byYou ? `${queueId} withdrawn by you on the manager` : `${queueId} withdrawn`, byYou);
    save(ports);
    ports.gone(entry);
    const column = withdrawnColumn(entry, board);
    if (column === null || entry.cardId === null) return { output: `withdrew ${queueId}` };
    if ('stays' in column) return { output: `withdrew ${queueId}; ${column.stays}` };
    const moved = await ports.move(entry.projectPath, entry.cardId, column.back);
    return { output: isRefused(moved) ? `withdrew ${queueId}; card ${entry.cardId} stays: ${moved.refused}` : `withdrew ${queueId}; card ${entry.cardId} back in ${column.back}` };
  },
});

// How often the queue is looked at for what frees no slot.
const DRAIN_EVERY_MS = 30_000;

export type QueuedStart = { entry: QueueEntry; wait: StartWait };

export type PanePoolActions = {
  start: BoundAction;
  queue: BoundAction;
  unqueue: BoundAction;
  // What waits, in the order it starts, each with its own reason to wait, and what holds them all, as
  // `pane queue` prints them, for the workers popup and the manager's queues screen.
  entries(): { entries: readonly { entry: QueueEntry; waits: string | null }[]; held: string | null; heldBy: HoldKind | null };
  // What waits and why, as the last drain left it. Asks nothing again, unlike `entries`: a board on screen
  // reads it at every read.
  waiting(): QueuedStart[];
  drain(): void;
  // A queued start goes by its column's name: under the old one it would be dropped, its card gone from there.
  columnRenamed(projectPath: string, rename: ColumnRename): void;
  // A start that never queues (`pane run` into a pane main holds, on that project's page): why the
  // queue's gates refuse it (startHeld), or the start run with its slot held until it settles.
  hold<T>(projectPath: string, start: () => Promise<T>): Promise<T> | string;
  // Whether this card's review is queued while the usage cap holds the queue, for its worker's done notice.
  reviewHeld(cardId: string): boolean;
  // Whether this card's review waits for a slot.
  reviewQueued(cardId: string): boolean;
  // A worker's CI wait begun and over (ci-wait.ts), and how many it has now, for holdsSlot.
  ciWait: BoundAction;
  ciResume: BoundAction;
  ciWaits(id: string): number;
  // A Stop hook's count of background tasks: a session has no more live CI waits than that, so a
  // wait whose process id was reused by another process stops counting here.
  settle(id: string, background: number): void;
  // A pane run again or let go of: no CI wait it had is its new work's.
  forget(id: string): void;
  // The panes a restart brings back are back: the queue may start what they leave room for, and is
  // looked at on a timer from now on.
  ready(): void;
};

// Main's wiring for the pool: the saved queue read once, in the order it starts (a file written
// before reviews went first starts its reviews first all the same), its actions bound on it.
export function panePool(saved: SavedQueue, main: Omit<PaneQueuePorts, 'pool'>): PanePoolActions {
  const ports: PaneQueuePorts = { ...main, pool: { ...saved, entries: inStartOrder(saved.entries), starting: new Map(), held: [], ready: false, ciWaits: new Map(), resuming: [], waits: NO_WAITS, settled: new Map(), budgetHeld: null, budgetHolds: new Set(), budgetRead: undefined } };
  const drain = () => {
    // Not before the panes a restart brings back are back, or every run would read as one whose agent is gone.
    if (ports.pool.ready) ports.look();
    drainQueue(ports);
  };
  return {
    start: bind(paneStart, ports),
    queue: bind(paneQueue, ports),
    unqueue: bind(paneUnqueue, ports),
    entries() {
      const waits = waitsNow(ports);
      return { entries: ports.pool.entries.map((entry) => ({ entry, waits: waits.each.get(entry.id) ?? null })), held: waits.all, heldBy: gateOf(waits) };
    },
    waiting: () => ports.pool.entries.map((entry) => ({ entry, wait: startWait(ports.pool.waits, entry.id) })),
    drain,
    columnRenamed(projectPath, rename) {
      // In place: a start under way is found again by its own entry, and a drain whose board read hears the
      // rename goes on with the entries it already holds.
      const theirs = [...ports.pool.starting.values(), ...ports.pool.entries].filter((entry) => entry.projectPath === projectPath);
      for (const entry of theirs) renameColumnOf(entry, rename);
      if (theirs.length > 0) save(ports);
    },
    reviewQueued: (cardId) => ports.pool.entries.some((entry) => entry.work.kind === 'review' && entry.cardId === cardId),
    reviewHeld: (cardId) => ports.pool.entries.some((entry) => entry.work.kind === 'review' && entry.cardId === cardId && ports.pool.budgetHolds.has(entry.id)),
    ciWait: bind(paneCiWait, ports),
    ciResume: bind(paneCiResume, ports),
    ciWaits: (id) => liveWaits(ports.pool.ciWaits.get(id) ?? [], ports.alive).length,
    settle: (id, background) => {
      const waits = ports.pool.ciWaits.get(id);
      if (waits !== undefined) keepWaits(ports, id, liveWaits(waits, ports.alive).slice(0, background));
    },
    forget: (id) => { ports.pool.ciWaits.delete(id); },
    hold(projectPath, start) {
      const off = commandRefusal('pane', projectPath);
      if (off !== null) return off;
      const why = startHeld(ports, projectPath);
      if (why !== null) return `${why}\n${HELD_NEXT}`;
      const { held } = ports.pool;
      held.push(projectPath);
      return start().finally(() => {
        held.splice(held.indexOf(projectPath), 1);
        drain();
      });
    },
    ready() {
      if (ports.pool.ready) return;
      ports.pool.ready = true;
      setInterval(whileOn('worker-queue', drain), DRAIN_EVERY_MS).unref();
      drain();
    },
  };
}
