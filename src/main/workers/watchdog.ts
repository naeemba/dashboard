import type { StopWaiting } from '../../shared/workers/worker-roster';
import { silentMinutes, type Stall } from './stall';
import { UNANSWERED_ERROR } from './turn-failures';

// The app's watchdog over the sessions it runs (workers-decision-16): three stalls nothing else wakes,
// each seen on 2026-11-28 to 30, each handed back to the session the way a person would. Run on the
// stall sweep's minute (session-requests.ts's tellStalls), on the clocks and pauses the hooks keep.
//
// - A model request with no answer: a turn silent UNANSWERED_MINUTES with no tool call running
//   (stall.ts's unanswered). Interrupted, then resumed as a turn that ended on an API error is
//   (turn-failures.ts), with its tries and its main told when they run out. The CLI's own timers cut a
//   stalled stream at 5 minutes and no answer at 6; the night's hang never reached them.
// - A workflow whose agents stopped writing: a pause on a workflow task whose run has written nothing
//   for WORKFLOW_SILENT_MINUTES. The session is told to stop it and resume it from its run id, which
//   replays the agents that finished and runs only the stuck one again.
// - Background tasks whose process is gone: a pause on shell tasks with no shell of the session's left
//   on two sweeps running, its completion notice never come. The session is told to read their output.

export const WORKFLOW_SILENT_MINUTES = 60;

export type WorkflowRun = { runId: string; writtenAt: number };

// A pause, when it began, and the transcript of the session in it, when a hook has said it.
export type Pause = { waiting: StopWaiting; since: number; transcript?: string };

export type WatchdogPorts = {
  // Every open pane, main's included.
  panes(): readonly string[];
  // Whether the session is mid-turn: main between its turn's start and end, a pane's agent at work by
  // its hooks' last word. Not one on the app's own question, whose answer a resume would end.
  inTurn(id: string): boolean;
  unanswered(id: string): Stall | null;
  // The pane's last stop, when that is a pause.
  paused(id: string): Pause | null;
  // How many shells the pane's session still runs, or null where that cannot be read.
  shellsAlive(id: string): number | null;
  // The workflow run of the transcript's session written last, or null for none.
  lastWorkflowRun(transcript: string): WorkflowRun | null;
  interrupt(id: string): void;
  // turn-failures.ts's failed: the resume after a wait, counted as a try.
  failed(id: string, error: string): void;
  // The text into the session, as the resume path sends it.
  tell(id: string, text: string): void;
  log(id: string, message: string): void;
  now?(): number;
};

export type Watchdog = { sweep(): void; forget(id: string): void };

export function watchdog(ports: WatchdogPorts): Watchdog {
  const now = ports.now ?? Date.now;
  // The panes whose silence was interrupted, until it reads as no silence: an interrupt that did not
  // take is left to the stall's notice, not sent again every minute. Not keyed on the silence's start,
  // which stall.ts's catchUp moves on by a sleep, so one silence would come back as another.
  const interrupted = new Set<string>();
  // Per pane, the pause whose shells were seen gone on the last sweep.
  const goneAt = new Map<string, number>();
  // Per pane and kind, the pause already told: neither is read again for it, the /proc scan and the
  // workflow folders being the sweep's only reads off the disk.
  const toldShells = new Map<string, number>();
  const toldWorkflow = new Map<string, number>();

  function unanswered(id: string): void {
    const stall = ports.inTurn(id) ? ports.unanswered(id) : null;
    if (stall === null) return void interrupted.delete(id);
    if (interrupted.has(id)) return;
    interrupted.add(id);
    ports.log(id, `had no answer to its model request for ${stall.minutes} minutes: interrupted`);
    ports.interrupt(id);
    ports.failed(id, UNANSWERED_ERROR);
  }

  function lostShells(id: string, pause: Pause | null): void {
    if (pause !== null && toldShells.get(id) === pause.since) return;
    const gone = pause !== null && (pause.waiting.shells ?? 0) > 0 && ports.shellsAlive(id) === 0;
    if (!gone) return void goneAt.delete(id);
    // Seen once only: the task may have ended a moment ago, its notice on its way.
    if (goneAt.get(id) !== pause.since) return void goneAt.set(id, pause.since);
    toldShells.set(id, pause.since);
    ports.log(id, 'paused on background tasks whose process is gone: told to read their output');
    ports.tell(id, lostShellsText(pause.waiting));
  }

  function silentWorkflow(id: string, { waiting, since, transcript }: Pause): void {
    if (waiting.workflows === undefined || transcript === undefined || toldWorkflow.get(id) === since) return;
    const at = now();
    if (silentMinutes(since, at, WORKFLOW_SILENT_MINUTES) === null) return;
    const run = ports.lastWorkflowRun(transcript);
    const minutes = run === null ? null : silentMinutes(run.writtenAt, at, WORKFLOW_SILENT_MINUTES);
    if (run === null || minutes === null) return;
    toldWorkflow.set(id, since);
    ports.log(id, `workflow ${run.runId} silent ${minutes} minutes: told to resume it from its run id`);
    ports.tell(id, silentWorkflowText(run.runId, minutes, waiting.workflows));
  }

  return {
    sweep() {
      for (const id of ports.panes()) {
        unanswered(id);
        const pause = ports.paused(id);
        lostShells(id, pause);
        if (pause !== null) silentWorkflow(id, pause);
      }
    },
    forget(id) {
      interrupted.delete(id);
      goneAt.delete(id);
      toldShells.delete(id);
      toldWorkflow.delete(id);
    },
  };
}

export function lostShellsText(waiting: StopWaiting): string {
  const named = waiting.tasks === undefined || waiting.tasks.length === 0 ? '' : ` (${waiting.tasks.join('; ')})`;
  return `Your background shell tasks${named} have no process left, and their completion notice never`
    + ' reached you. Read their output, and carry on from what it says.';
}

export function silentWorkflowText(runId: string, minutes: number, taskIds: readonly string[]): string {
  return `Your workflow run ${runId} has written nothing for ${minutes} minutes and has not finished:`
    + ` an agent in it is stuck. Stop it with TaskStop (${taskIds.join(', ')}), then run it again with the`
    + ` Workflow tool's resumeFromRunId "${runId}", which replays the agents that finished and runs only`
    + ' the rest again.';
}
