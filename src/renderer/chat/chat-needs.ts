import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { PULL_REQUEST_WORDS } from '../../shared/board/pull-request-status';
import { NEED_LABELS, needKey, type Need } from '../../shared/manager/needs-you';
import { MAIN_INDEX } from '../../shared/panes/terminals';

// What the strip over main's conversation lists: main's open question, the last decision its last
// reply asks for, then the project's Needs you items as the manager has them, oldest first. Its Review
// cards and main's failed jobs go under a heading of their own, and what runs is one row at the end.

export type NeedsRow = {
  key: string;
  heading: 'Needs you' | 'To check' | 'Running';
  text: string;
  label: string;
  // In milliseconds, 0 when it is not known.
  since: number;
  // The whole of what it says, where `text` is cut short.
  said: string;
  // Where Enter goes: the question's box, the workers popup, the reply at that place in the conversation, or
  // the item's own.
  target: 'question' | 'workers' | { reply: number } | Need;
};

// Only a label that starts a line and carries its colon, so prose about a decision is not one. A reply
// need not have one: it is how some people's own instructions have the agent ask.
const DECISION = /^[\s*]*Decision(?:\*\*)?:[\s*]*(.+)/gm;

// Your next message answers it, and main's next reply takes its place.
function decisionRow(entries: readonly ChatEntry[]): NeedsRow[] {
  const at = entries.findLastIndex((entry) => entry.kind === 'text' || entry.kind === 'user');
  const reply = entries[at];
  if (reply?.kind !== 'text') return [];
  const found = [...reply.text.matchAll(DECISION)].at(-1);
  if (!found) return [];
  return [{
    key: 'decision', heading: 'Needs you', text: found[1].replaceAll('**', ''), label: 'main needs a decision', since: reply.at ?? 0,
    said: reply.text.slice(found.index).trim(), target: { reply: at },
  }];
}

// An item of the manager's, which is the question row here.
const isMainAsking = ({ kind, target }: Need) => kind === 'asking' && target.kind === 'pane' && target.index === MAIN_INDEX;

const itemRow = (need: Need, heading: NeedsRow['heading'], label = NEED_LABELS[need.kind]): NeedsRow => ({
  key: needKey(need), heading, text: need.subject, label, since: need.since, said: need.said ?? need.subject, target: need,
});

const cardOf = ({ target }: Need) => ('cardId' in target ? target.cardId : null);

// `workers` is the foot's count, empty with none. It is no reason of its own to take room from the
// conversation, so it has a row only under others.
export function needsRows(question: string | null, entries: readonly ChatEntry[], items: readonly Need[], workers = ''): NeedsRow[] {
  // A worker sees its own job fail and deals with it, or asks. The manager's list still has it.
  const needs = items.filter((need) => need.kind !== 'job' || need.isMains);
  const since = needs.find(isMainAsking)?.since ?? 0;
  const asked: NeedsRow[] = question === null ? [] : [{ key: 'question', heading: 'Needs you', text: question, label: 'main asks', since, said: question, target: 'question' }];
  const reviewed = new Set(needs.filter((need) => need.kind === 'review').map(cardOf));
  // A Review card with failed checks is two of the manager's items and one row here, which has the failed
  // one's age and goes where it does.
  const red = needs.filter((need) => need.kind === 'failed' && reviewed.has(cardOf(need)));
  const isToCheck = ({ kind }: Need) => kind === 'review' || kind === 'job';
  const waiting = needs.filter((need) => !isMainAsking(need) && !isToCheck(need) && !red.includes(need));
  const toCheck = needs.filter(isToCheck).map((need): NeedsRow => {
    const from = red.find((failed) => cardOf(failed) === cardOf(need)) ?? need;
    return { ...itemRow(need, 'To check', need.pullRequest && PULL_REQUEST_WORDS[need.pullRequest]), since: from.since, target: from };
  }).sort((first, second) => first.since - second.since);
  const rows = [...asked, ...decisionRow(entries), ...waiting.map((need) => itemRow(need, 'Needs you')), ...toCheck];
  if (rows.length === 0 || workers === '') return rows;
  return [...rows, { key: 'workers', heading: 'Running', text: workers, label: '', since: 0, said: workers, target: 'workers' }];
}

// The text too: main's question always has the same key, whatever it asks.
const markOf = (row: NeedsRow) => `${row.key} ${row.text}`;

// The Needs you rows you have seen, by their marks: all of them while the strip is open, and none that
// came since it was folded. One that went is forgotten, so it is new when it comes back.
export function seenRows(rows: readonly NeedsRow[], seen: ReadonlySet<string>, isFolded: boolean): ReadonlySet<string> {
  return new Set(rows.filter((row) => row.heading === 'Needs you').map(markOf).filter((mark) => !isFolded || seen.has(mark)));
}

// The folded strip's one line, in parts; lit is the one with something you have not seen.
export function foldedParts(rows: readonly NeedsRow[], seen: ReadonlySet<string>): { text: string; isLit: boolean }[] {
  const waiting = rows.filter((row) => row.heading === 'Needs you');
  const toCheck = rows.filter((row) => row.heading === 'To check').length;
  return [
    { text: waiting.length === 0 ? '' : `${waiting.length} ${waiting.length === 1 ? 'needs' : 'need'} you`, isLit: waiting.some((row) => !seen.has(markOf(row))) },
    { text: toCheck === 0 ? '' : `${toCheck} to check`, isLit: false },
    { text: rows.find((row) => row.heading === 'Running')?.text ?? '', isLit: false },
  ].filter((part) => part.text !== '');
}

// The pick once the rows change: a picked row that went hands it to the next one that stayed, or the last.
export function heldPick(before: readonly string[], after: readonly string[], picked: string | null): string | null {
  if (picked === null) return null;
  return before.slice(before.indexOf(picked)).find((key) => after.includes(key)) ?? after.at(-1) ?? null;
}
