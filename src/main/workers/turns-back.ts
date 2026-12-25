import { terminalId } from '../../shared/panes/terminals';
import { isPaused, withJobs, type StopWaiting } from '../../shared/workers/worker-roster';
import type { WorkerState } from '../../shared/app/bridge';
import type { SessionReply, SessionRequest } from './session-cli';
import type { HookLeft } from './hooks-left';
import type { WorkerStops } from './worker-stops';

// What each worker a restart brings back is doing, told to the ledger once its pane is open: no hook of
// this run has spoken of it, and a pane nobody spoke of reads as at work (workers-decision-27).

// How much is known of a Claude back in its pane. `unheard`: a terminal kept through the restart, whose
// hooks spoke to nobody meanwhile (hooks-left.ts). `going` and `over`: a screen the screen host kept, in the
// middle of a turn or not. `lost`: its session ended with the app, so its turn and what it left running are
// over whatever they were.
export type TurnBack = 'unheard' | 'going' | 'over' | 'lost';
export type PaneBack = { index: number; turn: TurnBack };

const NOTHING_LEFT: StopWaiting = { background: 0, scheduled: 0 };

type TurnsBackPorts = {
  stops: WorkerStops;
  hooksLeft(projectPath: string): ReadonlyMap<number, HookLeft>;
  jobsWaiting(id: string): readonly string[];
  mainsWorker(id: string): boolean;
  prompts: { fromUser(id: string): boolean; restore(id: string, fromUser: boolean): void };
  lastMessages: Pick<Map<string, string>, 'set'>;
  notices: { forget(id: string): void; state(id: string, state: WorkerState, waiting?: StopWaiting): void };
  stalls: { over(id: string): void };
  notify(id: string, state: WorkerState): void;
  // A hook's words, answered as the hook itself is.
  hear(request: SessionRequest): Promise<SessionReply>;
  // The slot of a worker at rest is free once its stop settles.
  drainSoon(): void;
};

export function turnsBack(ports: TurnsBackPorts) {
  const { stops, prompts, notices } = ports;

  function atRest(id: string, left: StopWaiting, lastMessage: string, isNew = false): void {
    if (isNew) notices.forget(id);
    else if (stops.has(id)) return;
    const waiting = withJobs(left, ports.jobsWaiting(id));
    stops.set(id, { state: 'done', waiting, left, since: Date.now(), byUser: prompts.fromUser(id) });
    if (lastMessage !== '') ports.lastMessages.set(id, lastMessage);
    if (ports.mainsWorker(id) && isPaused(waiting)) notices.state(id, 'done', waiting);
    ports.drainSoon();
  }

  // The last turn of each screen that failed while the app was away. The host replays the hooks of every
  // turn since the app left, and one saying `running` calls off the `continue` it is owed: heard at a
  // turn's end, and again at the next when such a hook came between. Turn ends come a step after the
  // hooks, so which end is the failed turn's is not known, and none of them lets go of it.
  const failedAway = new Map<string, { request: SessionRequest; isHeard: boolean }>();

  return {
    typedBefore: prompts.restore,
    atRest,
    cameBack(slot: number, projectPath: string, panes: readonly PaneBack[]): void {
      const saved = stops.takeSaved(projectPath);
      const hooks = ports.hooksLeft(projectPath);
      for (const { index, turn } of panes) {
        const id = terminalId(slot, index);
        const before = saved.get(index);
        if (before !== undefined) {
          prompts.restore(id, before.byUser);
          // At work until told otherwise below, and saved again for the restart after this one.
          stops.began(id, before.byUser);
        }
        if (turn === 'going') continue;
        const hook = hooks.get(index);
        const news = hook !== undefined && hook.at >= (before?.since ?? 0) ? { directory: projectPath, args: hook.args, paneProject: projectPath } : undefined;
        if (turn === 'lost') atRest(id, NOTHING_LEFT, '');
        else if (turn === 'over' && news?.args[0] === 'failed') failedAway.set(id, { request: news, isHeard: false });
        // Its hooks held by the screen host are heard after this, and say what changed meanwhile.
        else if (turn === 'over') atRest(id, before?.left ?? NOTHING_LEFT, '');
        else if (news !== undefined) void ports.hear(news);
        else if (before?.state === 'blocked') ports.notify(id, 'blocked');
        else if (before?.state === 'done') atRest(id, before.left ?? NOTHING_LEFT, '');
      }
    },
    // A turn of the screen's is over. While it reads as stopped, the failed turn is another: one still to
    // be replayed, or one before that stop.
    turnOver(id: string): void {
      ports.stalls.over(id);
      const failed = failedAway.get(id);
      if (failed === undefined || failed.isHeard || stops.has(id)) return;
      failed.isHeard = true;
      void ports.hear(failed.request);
    },
    // A hook says the pane is at work. Only a live one names its prompt's source (screen-host-server.ts
    // holds no more than a hook's name), and with a new turn the failure is no longer the last word.
    working(id: string, promptSource: string | undefined): void {
      const failed = failedAway.get(id);
      if (promptSource !== undefined) failedAway.delete(id);
      else if (failed !== undefined) failed.isHeard = false;
    },
    forget(id: string): void { failedAway.delete(id); },
  };
}
