import { relativeAge } from '../app/age';
import { baseName } from '../app/base-name';
import { newestFirst, type FrictionEntry, type FrictionKind, type FrictionLevel } from './friction-entry';
import { entryId, groupedEntries, groupsById, seenAgain, triageState, type FrictionGroup, type Triage } from './friction-triage';

// What the friction log reads as, with nothing read here (docs/friction): which entries a filter keeps,
// the counts per level and kind, the days they fall on, and the words of a row. The manager's feedback
// screen and `feedback list` both read it, so the two never word an entry differently.

// Each null for every value. `since` is an ISO time or a date, kept as typed; feedback-cli.ts refuses one
// that is neither.
export type FrictionFilter = { level: FrictionLevel | null; kind: FrictionKind | null; project: string | null; since: string | null };
export const NO_FILTER: FrictionFilter = { level: null, kind: null, project: null, since: null };

// When `since` starts, NaN for no time: a bare date is local midnight, the start of the local day the
// list groups by (dayKey), not Date.parse's UTC midnight.
export function sinceTime(since: string): number {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(since);
  if (date === null) return Date.parse(since);
  const [year, month, day] = [Number(date[1]), Number(date[2]) - 1, Number(date[3])];
  const local = new Date(year, month, day);
  // Date rolls 2026-12-32 over to January; a typo is refused, as Date.parse refused it.
  return local.getFullYear() === year && local.getMonth() === month && local.getDate() === day ? local.getTime() : NaN;
}

// A project filter matches the project's path or its folder's name, so `--project dashboard` reads
// as it is typed.
export function filtered(entries: readonly FrictionEntry[], filter: FrictionFilter): FrictionEntry[] {
  const since = filter.since === null ? null : sinceTime(filter.since);
  return entries.filter((entry) => (filter.level === null || entry.level === filter.level)
    && (filter.kind === null || entry.kind === filter.kind)
    && (filter.project === null || entry.project === filter.project || (entry.project !== undefined && baseName(entry.project) === filter.project))
    && (since === null || Date.parse(entry.time) >= since));
}

export type FrictionCounts = { levels: Record<FrictionLevel, number>; kinds: [FrictionKind, number][] };

// Every level, none left out at zero, so the header always reads the same three; the kinds that have an
// entry, most first.
export function frictionCounts(entries: readonly FrictionEntry[]): FrictionCounts {
  const levels = { info: 0, warn: 0, error: 0 };
  const kinds = new Map<FrictionKind, number>();
  for (const entry of entries) {
    levels[entry.level] += 1;
    kinds.set(entry.kind, (kinds.get(entry.kind) ?? 0) + 1);
  }
  return { levels, kinds: [...kinds].sort((one, other) => other[1] - one[1]) };
}

// The value after `current` among `values`, then none, then the first again: one key walks a filter.
export function nextFilter<Value>(values: readonly Value[], current: Value | null): Value | null {
  if (current === null) return values[0] ?? null;
  const at = values.indexOf(current);
  return at === -1 || at === values.length - 1 ? null : values[at + 1];
}

// The projects the entries name, in the order they first appear, for the project filter to walk.
export function projectsOf(entries: readonly FrictionEntry[]): string[] {
  return [...new Set(entries.flatMap((entry) => (entry.project === undefined ? [] : [entry.project])))];
}

const KIND_TITLES: Record<FrictionKind, string> = {
  'heavy-run': 'Heavy-run guard refused',
  'job-wait': 'Job-wait guard refused',
  board: 'Board guard refused',
  'shared-tooling': 'Shared-tooling guard refused',
  'running-app': 'Running-app guard refused',
  'package-manager': 'Package-manager guard refused',
  worktree: 'Worktree guard refused',
  'job-refused': 'Job refused',
  'job-failed': 'Job failed',
  'memory-kill': 'Killed for memory',
  'start-failed': 'Start failed',
  feedback: 'Feedback',
};

// The row's first line: the agent's own words for feedback, whole; for an app event what refused and the
// call it refused, or, with no call, the first line of why, which names itself (`Memory: the kernel...`).
export function rowTitle(entry: FrictionEntry): string {
  if (entry.kind === 'feedback') return entry.text;
  return entry.command === undefined ? entry.text.split('\n')[0] : `${KIND_TITLES[entry.kind]}: ${entry.command}`;
}

// The tag before the title: who spoke, the agent, or for the app which of its doors it was.
export function rowSource(entry: FrictionEntry): string {
  return entry.kind === 'feedback' ? 'agent' : entry.kind;
}

// Which work it was in: the card's title, else its branch, else the folder when it is not the project's.
export function workOf(entry: FrictionEntry): string | null {
  if (entry.cardTitle !== undefined) return entry.cardTitle;
  if (entry.branch !== undefined) return entry.branch;
  if (entry.folder !== undefined && entry.folder !== entry.project) return baseName(entry.folder);
  return null;
}

// The row's dimmed second line: project · work · how long ago.
export function rowMeta(entry: FrictionEntry, now: number): string {
  const project = entry.project === undefined ? null : baseName(entry.project);
  return [project, workOf(entry), relativeAge(entry.time, now) ?? entry.time].filter((part) => part !== null).join(' · ');
}

// The local day an entry falls on, as a key, and its heading: Today, Yesterday, or the date.
function dayKey(time: number): string {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayHeading(key: string, now: number): string {
  if (key === dayKey(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === dayKey(yesterday.getTime())) return 'Yesterday';
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export type FrictionDay<Item = FrictionEntry> = { heading: string; entries: Item[] };

// The entries, or the groups of them, newest first, under the day each fell on.
export function byDay<Item extends { time: string }>(entries: readonly Item[], now: number): FrictionDay<Item>[] {
  const days: FrictionDay<Item>[] = [];
  let last: string | null = null;
  for (const entry of newestFirst(entries)) {
    const key = dayKey(Date.parse(entry.time));
    if (key !== last) days.push({ heading: dayHeading(key, now), entries: [] });
    last = key;
    days[days.length - 1].entries.push(entry);
  }
  return days;
}

// The counts: `3 entries: 1 error, 2 warn, 0 info`, then by kind, then by triage.
function countsLine(entries: readonly FrictionEntry[], triage: Triage, groups: Map<string, FrictionGroup>): string {
  const counts = frictionCounts(entries);
  const total = entries.length;
  const lines = [`${total} ${total === 1 ? 'entry' : 'entries'}: ${counts.levels.error} error, ${counts.levels.warn} warn, ${counts.levels.info} info`];
  if (counts.kinds.length > 0) lines.push(`by kind: ${counts.kinds.map(([kind, count]) => `${kind} ${count}`).join(', ')}`);
  // Per group, weighted by its size: a state read per entry rereads the whole group each time.
  const states = { new: 0, linked: 0, handled: 0 };
  for (const group of groups.values()) states[triageState(triage, group)] += group.entries.length;
  if (total > 0) lines.push(`by triage: ${states.new} new, ${states.linked} linked, ${states.handled} handled`);
  return lines.join('\n');
}

export type TriagePart = { kind: 'repeats' | 'card' | 'handled' | 'again'; text: string };

// What a row says of where its group stands, after its second line: how often it happened, its card's
// title and column when its board has it, handled, and how often it was seen again after that.
export function triageParts(triage: Triage, group: FrictionGroup): TriagePart[] {
  const parts: TriagePart[] = [];
  if (group.entries.length > 1) parts.push({ kind: 'repeats', text: `×${group.entries.length}` });
  const link = triage.records[group.id]?.card;
  const card = link === undefined ? undefined : triage.cards[link.id];
  if (link !== undefined) {
    parts.push({ kind: 'card', text: card === undefined ? `card ${link.id.slice(0, 8)}, not on its board` : `${card.title} · ${card.column}` });
  }
  const state = triageState(triage, group);
  if (state === 'handled') parts.push({ kind: 'handled', text: 'handled' });
  const again = seenAgain(triage, group);
  if (again > 0) parts.push({ kind: 'again', text: `seen again after handled ×${again}` });
  return parts;
}

// The same for `feedback list`, its state named first whatever it is.
export function triageText(triage: Triage, group: FrictionGroup): string {
  const parts = triageParts(triage, group).filter((part) => part.kind !== 'handled').map((part) => part.text);
  return [triageState(triage, group), ...parts].join(', ');
}

// How often a group was seen: once, or how many times since its first, at the time `time` words.
export function seenText(group: FrictionGroup, time: (iso: string) => string): string {
  return group.entries.length === 1 ? 'once' : `${group.entries.length} times, first ${time(group.entries.at(-1)!.time)}`;
}

// The entries whose group is new, for `feedback list --new`.
export function newEntries(entries: readonly FrictionEntry[], triage: Triage): FrictionEntry[] {
  return groupedEntries(entries).filter((group) => triageState(triage, group) === 'new').flatMap((group) => group.entries);
}

// How many entries `feedback list` prints unless told: the log holds megabytes, more than a tool
// result may carry.
export const FEEDBACK_LIST_LIMIT = 50;

// What `feedback list` prints: the counts over every entry, then the newest `limit`, each its head line
// with its id and triage, and then the call and the text, indented, whole, and what was left out.
export function frictionListText(entries: readonly FrictionEntry[], triage: Triage, limit = FEEDBACK_LIST_LIMIT): string {
  const groups = groupsById(entries);
  const lines = [countsLine(entries, triage, groups)];
  const shown = newestFirst(entries).slice(0, limit);
  if (shown.length < entries.length) lines.push(`showing the newest ${shown.length}; --limit or --since for others`);
  for (const entry of shown) {
    const where = [entry.project, workOf(entry), entry.pane === undefined ? null : `pane ${entry.pane}`].filter((part) => part != null).join(' · ');
    const group = groups.get(entryId(entry))!;
    lines.push('', `${entry.time} ${entry.level} ${entry.kind}${where === '' ? '' : ` ${where}`}`, `  id ${group.id}: ${triageText(triage, group)}`);
    if (entry.command !== undefined) lines.push(`  ${entry.command}`);
    lines.push(...entry.text.split('\n').map((line) => `  ${line}`));
  }
  return lines.join('\n');
}

// What an opened row adds under its two lines: the call, the agent's or the refusal's words when the
// title did not already say them whole, and where it happened, each a label and its value.
export function entryDetail(entry: FrictionEntry): [string, string][] {
  const detail: [string, string][] = [];
  if (entry.kind !== 'feedback') detail.push(['why', entry.text]);
  const field = (label: string, value: string | undefined) => { if (value !== undefined) detail.push([label, value]); };
  field('call', entry.kind === 'feedback' ? undefined : entry.command);
  field('kind', entry.kind);
  field('project', entry.project);
  field('card', entry.card);
  field('branch', entry.branch);
  field('folder', entry.folder);
  field('pane', entry.pane);
  field('session', entry.session);
  field('time', localTime(entry.time));
  return detail;
}

// The entry's time on the machine's own clock, to the second; the log's own text when it is no time.
export function localTime(time: string): string {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? time : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}
