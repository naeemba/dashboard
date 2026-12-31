import { SESSION_DOTS, type SessionDot } from '../../shared/drawer/session-state';
import type { FootState } from '../../shared/chat/chat-status';
import type { WorkerStatus } from '../../shared/workers/worker-roster';

// The dot at the front of a pane's header, in the colours and words the drawer's Sessions dots use. Three
// sources, since none knows every pane: a screen says how its own turn stands, main's and one you
// opened yourself included, and the roster says what only main can see, a stall, a pause or the usage
// limit, and is all there is for a worker in a terminal. `isLimited` is main's own word on the usage
// limit, said of the panes the roster leaves out too, main's and a Claude you opened, and said at once.
// A shell with no agent has only its bell.
export type PaneReading = { turn: FootState | undefined; worker: WorkerStatus | undefined; isLimited: boolean; isRinging: boolean };

const READY = { dot: 'done', word: 'Ready' } as const;
const SHELL = { dot: 'idle', word: 'No agent running' } as const;

// The roster is read again a moment after a turn starts or ends, so a screen's own word on that wins
// and the roster only says what kind of working or waiting it is.
export function paneState({ turn, worker: listed, isLimited, isRinging }: PaneReading): { dot: SessionDot; word: string } {
  const worker = isLimited ? 'limited' : listed;
  if (turn === 'waiting') return SESSION_DOTS.blocked;
  if (turn === 'working') return worker === 'stalled' || worker === 'limited' ? SESSION_DOTS[worker] : SESSION_DOTS.working;
  if (turn === 'ready') return worker === 'paused' || worker === 'limited' ? SESSION_DOTS[worker] : READY;
  if (isRinging) return SESSION_DOTS.blocked;
  return worker === undefined ? SHELL : SESSION_DOTS[worker];
}

// The word a header has beside the pane's name. A question is said as what it asks of you.
export function headerWord({ dot, word }: ReturnType<typeof paneState>): string {
  return dot === 'asking' ? 'Needs you' : word;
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
