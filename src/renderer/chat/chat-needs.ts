import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { NEED_LABELS, needKey, type Need } from '../../shared/manager/needs-you';
import { MAIN_INDEX } from '../../shared/panes/terminals';

// What the strip over main's conversation lists: main's open question, the last decision its last
// reply asks for, then the project's Needs you items as the manager has them, oldest first.

export type NeedsRow = {
  key: string;
  text: string;
  label: string;
  // In milliseconds, 0 when it is not known.
  since: number;
  // The whole of what it says, where `text` is cut short.
  said: string;
  // Where Enter goes: the question's box, the reply at that place in the conversation, or the item's own.
  target: 'question' | { reply: number } | Need;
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
    key: 'decision', text: found[1].replaceAll('**', ''), label: 'main needs a decision', since: reply.at ?? 0,
    said: reply.text.slice(found.index).trim(), target: { reply: at },
  }];
}

// An item of the manager's, which is the question row here.
const isMainAsking = ({ kind, target }: Need) => kind === 'asking' && target.kind === 'pane' && target.index === MAIN_INDEX;

export function needsRows(question: string | null, entries: readonly ChatEntry[], needs: readonly Need[]): NeedsRow[] {
  const since = needs.find(isMainAsking)?.since ?? 0;
  const asked: NeedsRow[] = question === null ? [] : [{ key: 'question', text: question, label: 'main asks', since, said: question, target: 'question' }];
  const others = needs.filter((need) => !isMainAsking(need));
  return [...asked, ...decisionRow(entries), ...others.map((need): NeedsRow => ({
    key: needKey(need), text: need.subject, label: NEED_LABELS[need.kind], since: need.since, said: need.said ?? need.subject, target: need,
  }))];
}

// The pick once the rows change: a picked row that went hands it to the next one that stayed, or the last.
export function heldPick(before: readonly string[], after: readonly string[], picked: string | null): string | null {
  if (picked === null) return null;
  return before.slice(before.indexOf(picked)).find((key) => after.includes(key)) ?? after.at(-1) ?? null;
}
