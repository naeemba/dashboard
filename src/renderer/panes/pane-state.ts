import { SESSION_DOTS, type SessionDot } from '../../shared/drawer/session-state';
import type { FootState } from '../../shared/chat/chat-status';
import type { WorkerStatus } from '../../shared/workers/worker-roster';

// The dot at the front of a pane's header, in the colours and words the drawer's Sessions dots use. Two
// sources, since neither knows every pane: a screen says how its own turn stands, main's and one you
// opened yourself included, and the roster says what only main can see, a stall, a pause or the usage
// limit, and is all there is for a worker in a terminal. A shell with no agent has only its bell.
export type PaneReading = { turn: FootState | undefined; worker: WorkerStatus | undefined; isRinging: boolean };

const READY = { dot: 'done', word: 'Ready' } as const;
const SHELL = { dot: 'idle', word: 'No agent running' } as const;

// The roster is read again a moment after a turn starts or ends, so a screen's own word on that wins
// and the roster only says what kind of working or waiting it is.
export function paneState({ turn, worker, isRinging }: PaneReading): { dot: SessionDot; word: string } {
  if (turn === 'waiting') return SESSION_DOTS.blocked;
  if (turn === 'working') return worker === 'stalled' || worker === 'limited' ? SESSION_DOTS[worker] : SESSION_DOTS.working;
  if (turn === 'ready') return worker === 'paused' || worker === 'limited' ? SESSION_DOTS[worker] : READY;
  if (isRinging) return SESSION_DOTS.blocked;
  return worker === undefined ? SHELL : SESSION_DOTS[worker];
}

// Calls `tell` when what `read` answers has changed since the last call. A screen asks at every change to its
// session, not at a paint: a folded or scrolled-out worker's paints are held, and its dot is all it shows.
export function changeTeller<T>(read: () => T, tell: () => void): () => void {
  let told: T | undefined;
  return () => {
    const now = read();
    if (now === told) return;
    told = now;
    tell();
  };
}
