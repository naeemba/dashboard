import { clampIndex } from '../../shared/app/clamp-index';
import { withJobResult } from '../../shared/chat/chat-job-results';
import { applyMessage, EMPTY_TRANSCRIPT, type ChatEntry, type ChatEvent, type Transcript } from '../../shared/chat/chat-transcript';

// A conversation put together from what is read of it a page at a time (chat-conversation.ts) and what its
// session sends.

// The ids the events' own messages are saved under.
export function sentIds(events: readonly ChatEvent[]): Set<unknown> {
  return new Set(events.flatMap((event) => {
    if (event.kind === 'prompt') return [event.id];
    return event.kind === 'message' && typeof event.message.uuid === 'string' ? [event.message.uuid] : [];
  }));
}

// The conversation with the page before it on top, as if the two had been read at once: a job's result
// goes to the call in the page that registered it.
export function withPageBefore(transcript: Transcript, messages: Record<string, unknown>[]): Transcript {
  const page = messages.reduce(applyMessage, EMPTY_TRANSCRIPT);
  let earlier = page.entries;
  const entries = transcript.entries.map((entry): ChatEntry => {
    if (entry.kind !== 'event' || !entry.job || entry.drawnOnCall) return entry;
    const taken = withJobResult(earlier, entry.job);
    if (taken === null) return entry;
    earlier = taken;
    return { ...entry, drawnOnCall: true };
  });
  const readings = transcript.readings.map((reading) => ({ ...reading, after: reading.after + earlier.length }));
  return { ...transcript, entries: [...earlier, ...entries], readings: [...page.readings, ...readings], cache: transcript.cache ?? page.cache };
}

// The places in `drawn` of the job results a call in an earlier page has since taken, which leave the screen.
export function takenByCalls(drawn: readonly ChatEntry[], entries: readonly ChatEntry[]): number[] {
  const taken = new Set(entries.flatMap((entry) => (entry.kind === 'event' && entry.drawnOnCall && entry.job ? [entry.job] : [])));
  return drawn.flatMap((entry, index) => (entry.kind === 'event' && entry.job && taken.has(entry.job) ? [index] : []));
}

// How many of `shown` come before the first entry already drawn.
export function addedBefore(drawn: readonly ChatEntry[], shown: readonly ChatEntry[]): number {
  if (drawn.length === 0 || drawn[0] === shown[0]) return 0;
  const places = new Map(shown.map((entry, index) => [entry, index]));
  const kept = drawn.findIndex((entry) => places.has(entry));
  return kept === -1 ? 0 : Math.max(0, (places.get(drawn[kept]) ?? 0) - kept);
}

// Where the entry drawn at `place` is once `added` came above it and those at `taken` went, `count` being drawn
// now. For one that went itself, the entry after it.
export function placeAfter(place: number, added: number, taken: readonly number[], count: number): number | null {
  if (count === 0) return null;
  return clampIndex(place + added - taken.filter((index) => index < place).length, count - 1);
}
