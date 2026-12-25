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

  return {
    typedBefore: prompts.restore,
    atRest,
    cameBack(slot: number, projectPath: string, panes: readonly PaneBack[]): void {
      const saved = stops.takeSaved(projectPath);
      const hooks = ports.hooksLeft(projectPath);
      for (const { index, turn } of panes) {
        const id = terminalId(slot, index);
        const before = saved.get(index);
        if (before !== undefined) prompts.restore(id, before.byUser);
        if (turn === 'going') continue;
        const hook = hooks.get(index);
        if (turn === 'lost') atRest(id, NOTHING_LEFT, '');
        // Its hooks held by the screen host are heard after this, and say what changed meanwhile.
        else if (turn === 'over') atRest(id, before?.left ?? NOTHING_LEFT, '');
        else if (hook !== undefined && hook.at >= (before?.since ?? 0)) void ports.hear({ directory: projectPath, args: hook.args, paneProject: projectPath });
        else if (before?.state === 'blocked') ports.notify(id, 'blocked');
        else if (before !== undefined) atRest(id, before.left ?? NOTHING_LEFT, '');
      }
    },
  };
}
