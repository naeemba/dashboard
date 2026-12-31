import type { Refused } from '../../../shared/app/bridge';
import { action, isRefused } from '../action';
import { paneIdInput } from '../input';
import { letGoOf, letGoText, type Throwaway, type ThrowawayPorts } from '../worktree/throwaway';

// `pane release`: the worker closed, unless what runs in it is somebody else's, and the throwaway
// worktree it was given removed once nothing in it would be lost (throwaway.ts). The asker's right to
// the pane is the command's to check first (session-requests.ts).

type PaneReleasePorts = ThrowawayPorts & {
  // What is running in the pane when something is, or null.
  busyWith(id: string): string | null;
  // Whether what runs there is main's worker, which release may kill. Anything else is somebody else's:
  // a dev server, a card a ship gave an agent.
  mainsWorker(id: string): boolean;
  // pane.close, and the throwaway worktree the pane was given, if any. Everything held of the pane is
  // let go of as it drops, not once this answers: the number is free from then, and a queued worker may
  // sit there by the time the old one's scopes have stopped. That includes its stop notice: a finished
  // stop's is the worker's report and stays for main, or is told now if not yet told; only a pause's is
  // taken back out of main's queue (workers-decision-18).
  close(id: string): Promise<{ output: string; throwaway?: Throwaway } | Refused>;
};

export const paneRelease = action<PaneReleasePorts, { id: string }, { output: string }>('pane.release', {
  words: [],
  input: paneIdInput,
  async run(ports, { id }) {
    const program = ports.busyWith(id);
    if (program !== null && !ports.mainsWorker(id)) return { refused: `${id} is running ${program}, which no session run started — close it by hand` };
    const closed = await ports.close(id);
    if (isRefused(closed)) return closed;
    // What close said past `closed <id>`, a scope it could not stop, is said here too.
    const closeNote = closed.output.slice(`closed ${id}`.length);
    const { throwaway } = closed;
    if (throwaway === undefined) return { output: `released ${id}${closeNote}` };
    const outcome = await letGoOf(ports, throwaway);
    if ('removed' in outcome) return { output: `released ${id} and removed ${outcome.removed}${closeNote}` };
    if ('gone' in outcome) return { output: `released ${id}; ${letGoText(outcome)}${closeNote}` };
    return { output: `released ${id}${closeNote}; ${letGoText(outcome)}` };
  },
});
