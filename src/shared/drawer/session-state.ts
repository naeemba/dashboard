import type { WorkerStatus } from '../workers/worker-roster';

// How a session in the drawer's Sessions list stands now, which its row's dot says. Main answers it
// with each row it lists (drawer-ipc.ts): in a pane, what the roster's rule says of that pane's agent
// (session-lines.ts's statusOf), so the dot and `pane list` never disagree; on the Claude screen, that;
// in neither, closed.
export type SessionState = WorkerStatus | 'screen' | 'closed';

export function sessionState(onClaudeScreen: boolean, pane: string | null, statusOf: (pane: string) => WorkerStatus): SessionState {
  if (onClaudeScreen) return 'screen';
  return pane === null ? 'closed' : statusOf(pane);
}

// The four colours a dot comes in: yellow at work, red asking you, green done, grey nothing going on.
export type SessionDot = 'working' | 'asking' | 'done' | 'idle';

// Each state's dot, and the word its tooltip and screen reader say, since a colour alone says nothing
// to some. A stall, a pause on its own work and the usage limit are still the session's work in hand.
// The main conversation's state is not read here, only where it runs.
export const SESSION_DOTS: Record<SessionState, { dot: SessionDot; word: string }> = {
  working: { dot: 'working', word: 'Working' },
  stalled: { dot: 'working', word: 'Working, silent a while' },
  paused: { dot: 'working', word: 'Paused on its own work' },
  limited: { dot: 'working', word: 'Waiting out the usage limit' },
  blocked: { dot: 'asking', word: 'Needs an answer' },
  done: { dot: 'done', word: 'Done' },
  idle: { dot: 'idle', word: 'Idle, waiting for a task' },
  screen: { dot: 'idle', word: 'On the Claude screen' },
  closed: { dot: 'idle', word: 'Closed' },
};
