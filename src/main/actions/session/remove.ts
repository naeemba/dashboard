import { action } from '../action';
import { isFilledText } from '../input';
import { stillRunning } from '../../workers/session-index';

// A gone session taken off the drawer's Sessions list into its Memory, by Delete or the row's ×. Only
// one that runs nowhere: a running one's row is where its dot says what it is doing, and resume's own
// refusal (stillRunning) is the one saying where it runs.

export type SessionRemovePorts = {
  // The row's label, or undefined for a conversation the drawer has no row for.
  labelOf(sessionId: string): string | undefined;
  // Where the conversation runs now, as a person names it, or null (session-index-store.ts).
  runningIn(sessionId: string): string | null;
  // The row taken into Memory, or why not.
  remove(sessionId: string): string | null;
};

export const sessionRemove = action<SessionRemovePorts, { id: string }, { output: string }>('session.remove', {
  words: [],
  input: (raw) => (isFilledText(raw.id) ? { id: raw.id } : { refused: 'the session to remove was not one the app could read' }),
  run(ports, { id }) {
    const label = ports.labelOf(id);
    const running = stillRunning(label, ports.runningIn(id));
    if (running !== null) return Promise.resolve({ refused: running });
    const refused = ports.remove(id);
    return Promise.resolve(refused === null ? { output: `${label ?? 'The session'} is in Memory now.` } : { refused });
  },
});
