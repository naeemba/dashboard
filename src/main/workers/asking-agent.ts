import { isRecord } from '../../shared/app/is-record';
import { isFilledText } from '../actions/input';

// An agent of the runner's that asked for something: its session, which says what it may do, and its
// place on its page, which stays when a new conversation starts in the pane.
export type AskingAgent = { session: string; place: number };

// The same from the queue's file or an action's input: undefined for none, and null for one that does not read.
export function readAskingAgent(value: unknown): AskingAgent | undefined | null {
  if (value === undefined) return undefined;
  return isRecord(value) && isFilledText(value.session) && Number.isInteger(value.place) ? { session: value.session, place: Number(value.place) } : null;
}
