import { isAtWork } from '../../shared/agents/agent-record';
import type { StoredSession } from '../runner/agent-store';

// What the quit asks. Cancel comes first and is the default: Enter and Escape both mean "I hit that by
// accident". `quit` lets the agents in the runner finish their turns (docs/agents/README.md#the-runner).

// The agents a quit ends or lets finish: in a runner's hands, and at work or waiting for the person.
export const agentsAtWork = (sessions: readonly Pick<StoredSession, 'id' | 'state'>[], holds: (session: string) => boolean): number =>
  sessions.filter(({ id, state }) => isAtWork(state) && holds(id)).length;

type QuitAnswer = { label: string; does: 'stay' | 'quit' | 'stop-agents' };

const KEEPS = 'keep running and come back when Dashboard opens again.';

function paneDetail(shellsDie: boolean, editorDies: boolean): string {
  if (shellsDie) return 'Every Claude screen stops, and every shell in every open project is killed, including anything still running in one.';
  return editorDies
    ? `Every Claude screen stops, and so does the editor. The worker panes' shells ${KEEPS}`
    : `Every Claude screen stops. The editor and the worker panes' shells ${KEEPS}`;
}

export function quitQuestion({ shellsDie, editorDies, agentsRunning }: { shellsDie: boolean; editorDies: boolean; agentsRunning: number }): { answers: QuitAnswer[]; detail: string } {
  const detail = paneDetail(shellsDie, editorDies);
  const cancel: QuitAnswer = { label: 'Cancel', does: 'stay' };
  if (agentsRunning === 0) return { answers: [cancel, { label: 'Quit', does: 'quit' }], detail };
  return {
    answers: [cancel, { label: `Let ${agentsRunning} running finish`, does: 'quit' }, { label: 'Stop everything', does: 'stop-agents' }],
    detail: `${detail}\n\n${agentsRunning === 1 ? 'An agent is' : `${agentsRunning} agents are`} at work in the background. Left to finish, a turn has two hours, and a question waits for you until you are back.`,
  };
}
