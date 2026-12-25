import type { ShipResult, WorktreeEntry } from '../../shared/app/bridge';
import { baseName } from '../../shared/app/base-name';
import { cardPaneName, terminalId } from '../../shared/panes/terminals';
import { isRefused, type BoundAction } from '../actions/action';
import { NO_CHOICE, type WorkerChoice } from '../../shared/workers/worker-choice';

// Give a card's worktree a pane: a free worker, or a new one. Out of main.ts so its two refusals have a
// test; what it needs from there is the open projects and the panes, handed over as ports.

export type AttachPanePorts = {
  // The project open in the slot, undefined once it is closed (or for the manager's slot).
  openProject(slot: number): { path: string } | undefined;
  // A free worker in the slot, or the index of a new one (slot-panes.ts).
  freePane(slot: number): number;
  // The pane recorded on the entry, and the card into Doing (giveCardPane in core.ts).
  givePane(entry: WorktreeEntry, index: number): WorktreeEntry;
  dispatch: Pick<BoundAction, 'call'>;
};

// `choice` is a ship's --model, --effort and --mode; a review's agent is started on none.
export function paneAttacher(ports: AttachPanePorts): (entry: WorktreeEntry, slot: number, prompt: string, choice?: WorkerChoice) => Promise<ShipResult> {
  return async function attachPane(entry, slot, prompt, choice = NO_CHOICE) {
    // The agent reports to the project's main, which then closes its pane once its card is done
    // (workers-decision-1).
    // The project can be closed while the git half of a ship is still running, and its slot is empty
    // from then on. Without this the agent would start in a pane of a page nobody has — running,
    // unreadable and unreachable until the app quits. The worktree is already made and recorded, so
    // shipping the card again is what gives it a pane, in whatever project is open then.
    const project = ports.openProject(slot);
    if (project === undefined) {
      return { ok: false, message: `${baseName(entry.projectPath)} was closed mid-ship — the worktree is made, ship it again for a pane` };
    }
    const index = ports.freePane(slot);
    const given = ports.givePane(entry, index);
    const pane = terminalId(slot, index);
    const started = await ports.dispatch.call({
      id: pane, projectPath: project.path, directory: entry.worktreePath, prompt, resume: null, cardId: entry.cardId, dispatcherPath: project.path, as: null, choice,
      name: cardPaneName(entry),
    });
    if (isRefused(started)) return { ok: false, message: started.refused };
    return { ok: true, entry: given, pane };
  };
}
