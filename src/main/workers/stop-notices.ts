import type { WorkerState } from '../../shared/app/bridge';
import { PAUSE_CEILING_MS } from '../../shared/workers/done-report';
import { isPaused, type StopWaiting } from '../../shared/workers/worker-roster';

// When main hears that a worker it dispatched has stopped. A worker's turn ends whenever it waits on
// its own background work — a review subagent, CI, a loop — and wakes again when that work reports, so
// a notice per turn end gave main dozens per card, each a turn spent saying "still waiting". Claude
// Code's Stop hook says which it is: what is still in flight and what is scheduled to wake it
// (StopWaiting). Nothing in either is the worker done, and main is told within REPORT_SETTLE_MS;
// anything in either is a pause, and nobody is told until a later stop finds both empty, or until
// PAUSE_CEILING_MS for a pause nothing ever wakes. Once per stop, and not at all for a stop the
// worker's own report already covers. A notice due while main is mid-turn waits for that turn to end,
// so a report the turn read drops it; one main reads only after the notice was queued takes it back
// (workers-decision-1).
//
// A hook that sends neither — an older Claude Code, or an older command — leaves only the grace
// period: main is told once the worker has stayed out of `running` for all of it.

// Long enough for a background task to finish and wake the worker, short enough that a worker that
// died is noticed while its card is still fresh. Only for a stop that does not say what it waits on.
export const STOP_GRACE_MS = 3 * 60 * 1000;

// A worker's report reaches main a moment before or after its Stop hook does, and main counts it only
// once it reads it. Long enough for an idle main to read it, short enough to still be at once.
export const REPORT_SETTLE_MS = 10 * 1000;

export type StopNoticePorts = {
  // Runs `run` once after `ms`, unless the answer is called first. A real timer unless a test moves
  // its own clock.
  after?(ms: number, run: () => void): () => void;
  // The worker stopped for good and nothing reported its stop, or, `paused`, it has waited on its own
  // background work for the whole ceiling. Answers, when it told main, with a way to take the notice
  // back for a report main reads only after it was queued; nothing when it told nobody.
  notice(id: string, paused: boolean): (() => void) | void;
  // A notice is on its way that nothing but this run would tell: a stop just heard, or a pause's held for
  // main's turn. Written down now, so a quit before it is told loses no report (docs/messages).
  due?(id: string, paused: boolean): void;
  // It will not be told after all.
  calledOff?(id: string): void;
  // The worker's turn is over for good, by the verdict its notice is told on, never a pause: `read`
  // once main has its report, read before the stop, taken with the notice, or read after it; not yet
  // while the notice waits for main's turn to end, or went to no main. The pane's finished mark reads
  // it, so a worker paused on its own work never reads as finished (panes-decision-9).
  finished(id: string, read: boolean): void;
  // Whether the main the worker's notice goes to is mid-turn. A notice due then is held until
  // turnOver: queued, main takes it the moment the turn ends, before the app has read whether the
  // turn read the worker's report, and it can no longer be taken back.
  midTurn(id: string): boolean;
};

export type StopNotices = {
  // What the worker's hooks said, as `session notify` hears it, with what a Stop hook said it waits
  // on when it said so.
  state(id: string, state: WorkerState, waiting?: StopWaiting): void;
  // The worker sent main a report: the stop it ends its turn with needs no notice.
  reported(id: string): void;
  // The pane is no longer that worker's — released, closed, or run again. A pause's notice still
  // waiting in main's queue is taken back: the worker is gone, so what it waited on is moot. A finished
  // stop's notice is the worker's report (done-report.ts): one already queued stays, and one not yet
  // told is told now, or a review started in the pane within the settle would leave main with none.
  forget(id: string): void;
  // What held a pause's notice back at its ceiling may be over, a CI wait ending with the task that
  // ran it still going (`pr land` after its checks): a pause past its ceiling whose notice said
  // nothing, or is still held for main's turn end, gets a fresh ceiling, and its notice decides again
  // then. A fresh one, not at once, since a `pr wait` ends with its CI wait and wakes the worker
  // seconds later.
  recheck(id: string): void;
  // A main's turn ended, after its result was read, or ran long enough to count as over: each notice
  // held for a worker whose main is no longer mid-turn, and not dropped by a report that turn read, is
  // told now.
  turnOver(): void;
};

export function after(ms: number, run: () => void): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

export function stopNotices(
  ports: StopNoticePorts, graceMs = STOP_GRACE_MS, settleMs = REPORT_SETTLE_MS, ceilingMs = PAUSE_CEILING_MS,
): StopNotices {
  const wait = ports.after ?? after;
  // Per pane, the grace period or settle now running, which a return to work or a report calls off.
  const pending = new Map<string, () => void>();
  // A report heard while the worker was not stopped: it covers the stop its turn ends with next. One
  // heard after a stop that was already noticed covers nothing, since no stop is still ahead of it.
  const reports = new Set<string>();
  // Out of `running` since its turn last ended.
  const stopped = new Set<string>();
  // Noticed already and not at work since: a turn ending again without the worker running in between
  // is the same stop, not a new one.
  const noticed = new Set<string>();
  // Told it is paused and not at work since: the same pause is not told twice, but the stop after it
  // still is, since main heard only that the worker waits.
  const pauseNoticed = new Set<string>();
  // How to take back the notice of the stop the worker is in now, until it works again, and whether
  // it is the pause's notice.
  const takeBacks = new Map<string, { withdraw: () => void; paused: boolean }>();
  // Due while the worker's main was mid-turn, each with whether it is the pause's notice.
  const held = new Map<string, boolean>();

  function callOff(id: string): void {
    pending.get(id)?.();
    if (pending.delete(id)) ports.calledOff?.(id);
  }

  function letGoOfHeld(id: string): void {
    if (held.delete(id)) ports.calledOff?.(id);
  }

  function takeBack(id: string, onlyPaused = false): void {
    const queued = takeBacks.get(id);
    if (queued && (queued.paused || !onlyPaused)) queued.withdraw();
    takeBacks.delete(id);
  }

  // `markedUnread`: the stop was held for main's turn, which already marked it finished unread, so
  // only main taking the notice is news; marking it again would bring back a mark you cleared.
  function say(id: string, paused: boolean, markedUnread = false): void {
    const withdraw = ports.notice(id, paused);
    if (withdraw) takeBacks.set(id, { withdraw, paused });
    if (!paused && (withdraw || !markedUnread)) ports.finished(id, withdraw !== undefined);
  }

  function tell(id: string, ms: number, paused = false) {
    // A pause still held is not news once a later stop is the one to tell.
    letGoOfHeld(id);
    if (!paused) ports.due?.(id, false);
    pending.set(id, wait(ms, () => {
      pending.delete(id);
      (paused ? pauseNoticed : noticed).add(id);
      if (!ports.midTurn(id)) return say(id, paused);
      held.set(id, paused);
      if (paused) ports.due?.(id, true);
      if (!paused) ports.finished(id, false);
    }));
  }

  return {
    state(id, state, waiting) {
      // Back at work, or a second turn end before the first was noticed, which means the worker
      // woke and worked in between: either way this one decides again.
      callOff(id);
      if (state !== 'done') {
        letGoOfHeld(id);
        noticed.delete(id);
        pauseNoticed.delete(id);
        stopped.delete(id);
        takeBacks.delete(id);
        return;
      }
      // A pause is not the stop a report ends with, so a report heard before it still covers the
      // stop after the work it waits on, and one heard during it calls off the ceiling.
      if (isPaused(waiting)) {
        stopped.delete(id);
        if (!reports.has(id) && !noticed.has(id) && !pauseNoticed.has(id)) tell(id, ceilingMs, true);
        return;
      }
      stopped.add(id);
      if (reports.delete(id)) return ports.finished(id, true);
      if (noticed.has(id)) return;
      tell(id, waiting === undefined ? graceMs : settleMs);
    },
    reported(id) {
      // A report arriving after the stop, as one does when main reads it only after its own turn:
      // its notice is called off, or taken back if it was already queued.
      callOff(id);
      takeBack(id);
      letGoOfHeld(id);
      if (stopped.has(id)) ports.finished(id, true);
      else reports.add(id);
    },
    recheck(id) {
      if (!pauseNoticed.has(id) || stopped.has(id) || pending.has(id) || takeBacks.has(id)) return;
      pauseNoticed.delete(id);
      tell(id, ceilingMs, true);
    },
    forget(id) {
      const wasHeld = held.get(id) === false;
      const due = (stopped.has(id) && pending.has(id)) || wasHeld;
      if (due) {
        pending.get(id)?.();
        pending.delete(id);
        held.delete(id);
      } else {
        callOff(id);
        letGoOfHeld(id);
      }
      takeBack(id, true);
      reports.delete(id);
      noticed.delete(id);
      pauseNoticed.delete(id);
      stopped.delete(id);
      if (!due) return;
      // Told as any finished stop is, with nothing left to take back: the worker is gone.
      say(id, false, wasHeld);
      takeBacks.delete(id);
    },
    turnOver() {
      for (const [id, paused] of held) {
        if (ports.midTurn(id)) continue;
        held.delete(id);
        say(id, paused, true);
      }
    },
  };
}
