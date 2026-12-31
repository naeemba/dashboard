import { failureText } from '../../shared/errors/failure';
import type { WorkerState } from '../../shared/app/bridge';
import { paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import { waitingText, workerStatus, isPaused, type DispatchedWorker, type StopWaiting, type WorkerStatus } from '../../shared/workers/worker-roster';
import { oneLineCut } from '../../shared/workers/done-report';
import { stalledState, type Stall } from './stall';
import { statusText, type PaneStatus } from './status-lines';
import { answered, refused, type SessionReply } from './session-cli';
import type { SessionPorts } from './session-ports';
import type { ReleasedPanes } from './released-panes';

// What the session command reads back and changes nothing by: `pane list`, `pane status`, `pane
// report`, and the roster every page's status line and popup reads. The ledger they read stays in
// session-requests.ts; what is read of it comes in as `ledger`.

export type LinesPorts = Pick<SessionPorts, 'openPanes' | 'directoryOf' | 'paneCard' | 'openPullRequests' | 'openSlots' | 'modelOf' | 'taskNameOf' | 'agentIn' | 'inTurn'>;

export type LinesLedger = {
  // The pane's state column: main, idle, busy, a hook's last word, paused or stalled.
  stateOf(id: string): string;
  // The last message the worker ended a turn with, if it has.
  lastMessage(id: string): string | undefined;
  // Why the asking slot may not run or release the pane, or null when it may.
  worker(id: string, slot: number): string | null;
  // What `pane report` says of a pane whose worker was let go of, if one was, and the message of the one
  // let go of while its pane stayed open, a column's run started in it among them (released-panes.ts).
  released: Pick<ReleasedPanes, 'report' | 'previous'>;
  // Each worker a session run started, with the slot whose main ran it and what it was asked.
  dispatched: ReadonlyMap<string, { dispatcher: number; about: string }>;
  mainsWorker(id: string): boolean;
  mainOf(id: string): number;
  nameOfPane(id: string): string;
  silentAtWork(id: string): Stall | null;
  // The pane's state while it waits out the usage limit (usage-limit.ts), else null.
  limited(id: string): string | null;
  said(id: string): { state: WorkerState; waiting?: StopWaiting } | undefined;
};

export function sessionLines(ports: LinesPorts, ledger: LinesLedger) {
  // The id, label (led by the name main gave the pane) and state that lead both pane list's line and
  // pane status's, the state followed by the model its worker was started on, or switched to since
  // (pane.model), when one was chosen.
  function paneHead(id: string): string {
    const model = ports.modelOf(id);
    return `${id}\t${paneLabel(paneFromId(id).index, undefined, ports.taskNameOf(id))}\t${ledger.stateOf(id)}${model === null ? '' : ` on ${model}`}`;
  }

  function paneLine(id: string, prefix = ''): string {
    return `${prefix}${paneHead(id)}\t${ports.directoryOf(id) ?? ''}`;
  }

  // With reports, a fifth column: both ends of the worker's last message, empty for one that has said none.
  function paneLines(slot: number, prefix: string, reports: boolean): string[] {
    return ports.openPanes(slot).map((index) => {
      const id = terminalId(slot, index);
      return reports ? `${paneLine(id, prefix)}\t${oneLineCut(ledger.lastMessage(id) ?? '')}` : paneLine(id, prefix);
    });
  }

  // A worker's line from list and the last message it ended a turn with, so main learns what a worker
  // got to without reading its session log by hand. A pane let go of and not open again, of any
  // project, still answers with when, by whom, and its worker's last message, rather than that it is
  // not one.
  function report(id: string, slot: number): SessionReply {
    const refusal = ledger.worker(id, slot);
    if (refusal !== null) {
      const { slot: paneSlot, index } = paneFromId(id);
      const released = ports.openPanes(paneSlot).includes(index) ? undefined : ledger.released.report(id);
      return released === undefined ? refused(refusal) : answered(released);
    }
    const previous = ledger.released.previous(id);
    const none = `It has not ended a turn since it was started.${previous === undefined ? '' : ` The worker before it in this pane ended with:\n\n${previous}`}`;
    return answered(`${paneLine(id)}\n\n${ledger.lastMessage(id) ?? none}`);
  }

  async function status(slot: number, projectPath: string): Promise<SessionReply> {
    const panes = ports.openPanes(slot).map((index): PaneStatus => {
      const id = terminalId(slot, index);
      return {
        head: paneHead(id),
        directory: ports.directoryOf(id) ?? '',
        card: ports.paneCard(id),
        report: oneLineCut(ledger.lastMessage(id) ?? ''),
      };
    });
    const pulls = await ports.openPullRequests(projectPath).catch((error: unknown) => failureText(error));
    return answered(statusText(panes, pulls));
  }

  // --all puts the project's name first on each line, so the lines of two projects tell apart.
  function list(slot: number, all: boolean, reports: boolean): SessionReply {
    if (!all) return answered(paneLines(slot, '', reports).join('\n'));
    return answered(ports.openSlots().flatMap((each) => paneLines(each.slot, `${each.name}\t`, reports)).join('\n'));
  }

  // A pane holding main's worker that no run started this launch (resumed after a restart, a shipped
  // card, a Claude handed work) follows the ones that were, under the main it reports to (mainOf), with
  // no prompt to say what it is about: only its name, if main gave it one.
  function workers(): DispatchedWorker[] {
    const { dispatched } = ledger;
    const slots = new Map(ports.openSlots().map((each) => [each.slot, { name: each.name, open: ports.openPanes(each.slot) }]));
    const restored = [...slots].flatMap(([slot, { open }]) => open.map((index) => terminalId(slot, index)))
      .filter((id) => !dispatched.has(id) && ledger.mainsWorker(id))
      .map((id) => [id, { dispatcher: ledger.mainOf(id), about: '' }] as const);
    return [...dispatched, ...restored].flatMap(([id, { dispatcher, about }]) => {
      const { slot, index } = paneFromId(id);
      const page = slots.get(slot);
      if (page === undefined || !page.open.includes(index)) return [];
      // What main named the pane (a card's title, --name) says what it is about over the prompt's words,
      // and is the only thing that does for one restored from its card.
      const row = { id, dispatcher, project: page.name, name: ledger.nameOfPane(id), about: ports.taskNameOf(id) ?? about };
      return [{ ...row, ...paneStatus(id, ledger.mainsWorker(id)) }];
    });
  }

  // What the pane's agent is doing, as the roster says it. `agentRunning` is whether it counts as at
  // work: the roster asks for main's worker, the drawer for an agent a hook or its screen says is.
  function paneStatus(id: string, agentRunning: boolean): Pick<DispatchedWorker, 'status' | 'detail' | 'silentSince'> {
    // Only a worker at work is ever silent (silentAtWork), so a stall outranks nothing else.
    const silent = ledger.silentAtWork(id);
    if (silent !== null) return { status: 'stalled', detail: stalledState(silent), silentSince: silent.since };
    const limited = ledger.limited(id);
    if (limited !== null) return { status: 'limited', detail: limited };
    const said = ledger.said(id);
    const waiting = said?.waiting;
    const status = workerStatus(agentRunning, said?.state, isPaused(waiting));
    return { status, ...(status === 'paused' && isPaused(waiting) && { detail: waitingText(waiting) }) };
  }

  // What the agent in the pane is doing, main's worker or not, for the drawer's session dots. With no
  // hook's word since `running`, only the screen tells a turn still going from one never begun or
  // interrupted, which runs no Stop hook; a pane whose agent has ended is idle.
  const statusOf = (id: string): WorkerStatus =>
    (ports.agentIn(id) ? paneStatus(id, ledger.said(id) !== undefined || ports.inTurn(id)).status : 'idle');

  return { paneHead, report, status, list, workers, statusOf };
}
