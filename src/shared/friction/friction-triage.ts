import { isRecord } from '../app/is-record';
import { DONE_COLUMN, isColumnNamed, type Board } from '../board/board';
import type { FrictionEntry } from './friction-entry';

// What has been done about the friction log (docs/friction), kept beside it in its own file: the log's
// lines are never rewritten. An entry's triage is its group's: every entry of the same kind and the same
// call (or, with none, the same words) is one group, one id, so 33 refusals of `pnpm check` are one row
// to link or tick, and a 34th is already handled.

export const TRIAGE_FILE = 'friction-triage.json';

export const TRIAGE_STATES = ['new', 'linked', 'handled'] as const;
export type TriageState = typeof TRIAGE_STATES[number];

// A card by its id and the project whose board holds it: friction from any project may be fixed on
// another's board, the app's own most often.
export type CardLink = { id: string; project: string };
// `handled` is when it was ticked, an ISO time.
export type TriageRecord = { card?: CardLink; handled?: string };
export type TriageRecords = Record<string, TriageRecord>;

// A linked card as its board says it is now, read by main (friction-triage-store.ts).
export type LinkedCard = { title: string; column: string };
export type Triage = { records: TriageRecords; cards: Record<string, LinkedCard> };
export const NO_TRIAGE: Triage = { records: {}, cards: {} };

// What makes two entries the same thing happening again.
const groupText = (entry: FrictionEntry): string => `${entry.kind}\n${entry.command ?? entry.text}`;

// The group's id: eight hex digits of FNV-1a over its text, the same in every process and every read.
// ponytail: 32 bits, a collision near one in a million for a hundred groups; longer if the log ever
// holds tens of thousands of distinct ones.
export function entryId(entry: FrictionEntry): string {
  let hash = 0x811c9dc5;
  for (const character of groupText(entry)) {
    hash ^= character.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function triageState(triage: Triage, id: string): TriageState {
  const record = triage.records[id];
  if (record?.handled !== undefined) return 'handled';
  if (record?.card === undefined) return 'new';
  // Its card done is its friction handled: whoever moved it there did the work.
  const card = triage.cards[record.card.id];
  return card !== undefined && isColumnNamed(card.column, DONE_COLUMN) ? 'handled' : 'linked';
}

export function isTriageState(value: unknown): value is TriageState {
  return (TRIAGE_STATES as readonly unknown[]).includes(value);
}

// One row of the Feedback section: the entries of one group, newest first, at its newest's time.
export type FrictionGroup = { id: string; time: string; latest: FrictionEntry; entries: FrictionEntry[] };

// The groups, newest first by their newest entry, so a repeat moves its row up to today.
export function groupedEntries(entries: readonly FrictionEntry[]): FrictionGroup[] {
  const groups = new Map<string, FrictionGroup>();
  const newest = [...entries].sort((one, other) => Date.parse(other.time) - Date.parse(one.time));
  for (const entry of newest) {
    const id = entryId(entry);
    const group = groups.get(id);
    if (group === undefined) groups.set(id, { id, time: entry.time, latest: entry, entries: [entry] });
    else group.entries.push(entry);
  }
  return [...groups.values()];
}

export function triageCounts(ids: readonly string[], triage: Triage): Record<TriageState, number> {
  const counts = { new: 0, linked: 0, handled: 0 };
  for (const id of ids) counts[triageState(triage, id)] += 1;
  return counts;
}

// The file read back; whatever is not a record of the right shape is left out rather than costing the rest.
export function parseTriageRecords(text: string): TriageRecords {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return {};
  }
  if (!isRecord(value)) return {};
  const records: TriageRecords = {};
  for (const [id, raw] of Object.entries(value)) {
    if (!isRecord(raw)) continue;
    const record: TriageRecord = {};
    if (isRecord(raw.card) && typeof raw.card.id === 'string' && typeof raw.card.project === 'string') {
      record.card = { id: raw.card.id, project: raw.card.project };
    }
    if (typeof raw.handled === 'string') record.handled = raw.handled;
    records[id] = record;
  }
  return records;
}

// A link replaces the one before and leaves a tick as it was.
export function withLink(records: TriageRecords, id: string, card: CardLink): TriageRecords {
  return { ...records, [id]: { ...records[id], card } };
}

// Ticked at `handled`, or the tick taken off with null; a record left with nothing is dropped.
export function withHandled(records: TriageRecords, id: string, handled: string | null): TriageRecords {
  const record: TriageRecord = { ...records[id] };
  if (handled === null) delete record.handled;
  else record.handled = handled;
  const next = { ...records };
  if (Object.keys(record).length === 0) delete next[id];
  else next[id] = record;
  return next;
}

// A card on a board, with the column it is in, or undefined.
export function linkedCard(board: Board | null, id: string): LinkedCard | undefined {
  for (const column of board?.columns ?? []) {
    const card = column.cards.find((each) => each.id === id);
    if (card !== undefined) return { title: card.title, column: column.name };
  }
  return undefined;
}
