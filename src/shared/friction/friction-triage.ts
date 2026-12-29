import { isRecord } from '../app/is-record';
import { cardAt, selectionOf, type Board } from '../board/board';
import { newestFirst, type FrictionEntry } from './friction-entry';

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

// A linked card as its board says it is now, read by main (friction-triage-store.ts). `updatedAt` is
// when it last moved or changed, which for a finished card is when its friction counts as handled.
export type LinkedCard = { title: string; column: string; finished: boolean; updatedAt?: string };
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

// One row of the Feedback section: the entries of one group, newest first, at its newest's time.
export type FrictionGroup = { id: string; time: string; latest: FrictionEntry; entries: FrictionEntry[] };

// When the group was handled, or null: its tick, or its card's last change once the card is
// finished (whoever moved it there did the work), the later of the two. A finished card with no time
// on it is '' (handled, at no moment a repeat can be after).
export function handledAt(triage: Triage, id: string): string | null {
  const done = doneAt(triage, id);
  const ticked = triage.records[id]?.handled ?? null;
  if (ticked === null || done === null) return ticked ?? done;
  return Date.parse(ticked) > Date.parse(done) ? ticked : done;
}

// When the group's card was finished, '' for no time on it, or null when it has no finished card.
function doneAt(triage: Triage, id: string): string | null {
  const link = triage.records[id]?.card;
  const card = link === undefined ? undefined : triage.cards[link.id];
  return card !== undefined && card.finished ? card.updatedAt ?? '' : null;
}

// Whether H cannot take a handled group back to new: it stays handled with its tick taken off, so its
// finished card handles it. A tick put on after the finished card's friction was seen again is
// the tick's alone.
export function handledByCard(triage: Triage, group: Pick<FrictionGroup, 'id' | 'entries'>): boolean {
  return triageState(triage, group) === 'handled'
    && triageState({ ...triage, records: withHandled(triage.records, group.id, null) }, group) === 'handled';
}

// How many of the group's entries came after it was handled: a refusal seen again after its fix
// landed means the fix did not work, so the group is new again.
export function seenAgain(triage: Triage, group: Pick<FrictionGroup, 'id' | 'entries'>): number {
  const at = handledAt(triage, group.id);
  return at === null ? 0 : group.entries.filter((entry) => Date.parse(entry.time) > Date.parse(at)).length;
}

export function triageState(triage: Triage, group: Pick<FrictionGroup, 'id' | 'entries'>): TriageState {
  if (handledAt(triage, group.id) !== null) return seenAgain(triage, group) > 0 ? 'new' : 'handled';
  return triage.records[group.id]?.card === undefined ? 'new' : 'linked';
}

// The groups, newest first by their newest entry, so a repeat moves its row up to today.
export function groupedEntries(entries: readonly FrictionEntry[]): FrictionGroup[] {
  const groups = new Map<string, FrictionGroup>();
  for (const entry of newestFirst(entries)) {
    const id = entryId(entry);
    const group = groups.get(id);
    if (group === undefined) groups.set(id, { id, time: entry.time, latest: entry, entries: [entry] });
    else group.entries.push(entry);
  }
  return [...groups.values()];
}

// Each entry's group among `entries`, by its id: an entry's triage is its group's.
export function groupsById(entries: readonly FrictionEntry[]): Map<string, FrictionGroup> {
  return new Map(groupedEntries(entries).map((group) => [group.id, group]));
}

export function triageCounts(groups: readonly FrictionGroup[], triage: Triage): Record<TriageState, number> {
  const counts = { new: 0, linked: 0, handled: 0 };
  for (const group of groups) counts[triageState(triage, group)] += 1;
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

// A link replaces the one before and any tick: it is the newer triage, so a group ticked, seen again
// and then linked reads linked, not new.
export function withLink(records: TriageRecords, id: string, card: CardLink): TriageRecords {
  return { ...records, [id]: { card } };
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
  const at = board === null ? null : selectionOf(board, id);
  if (board === null || at === null) return undefined;
  const { title, updatedAt } = cardAt(board, at)!;
  const { name, type } = board.columns[at.column];
  return { title, column: name, finished: type === 'finished', ...(updatedAt === undefined ? {} : { updatedAt }) };
}
