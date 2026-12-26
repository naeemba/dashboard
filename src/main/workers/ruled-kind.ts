import type { Refused } from '../../shared/app/bridge';
import type { WorkerKind } from '../../shared/panes/pane-kind';
import { NO_CHOICE, type WorkerChoice } from '../../shared/workers/worker-choice';

export const TAKES_NO_CHOICE = 'an agent in the sandbox runs on what its profile says; it takes no --model, --effort or --mode';

// What a worker runs as: what its start says, else an agent in the sandbox when the rules name one for workers
// (`agent`, null when they do not), else null, the platform's default (agents-decision-18).
export function ruledKind({ as, choice }: { as: WorkerKind | null; choice: WorkerChoice }, agent: string | null): WorkerKind | null | Refused {
  if (as !== null || agent === null) return as;
  const isChosen = Object.keys(NO_CHOICE).some((key) => choice[key as keyof WorkerChoice] !== null);
  return isChosen ? { refused: `workers run on ${agent} here, and ${TAKES_NO_CHOICE}; --screen starts a Claude on them` } : 'agent';
}
