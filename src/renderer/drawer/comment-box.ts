import { lineSpan, type LineComment } from './line-comments';

// A diff's comments as they stand in an agent's message box: one entry each, under a line telling the agent
// how to answer them, among whatever else the person typed there (drawer-decision-16). An entry is found
// again by its own words, since the box is a plain text the person may edit.

const HOW_TO_ANSWER = 'Answer my comments below one by one, in order. Head each answer with its comment: the file and line, then my words. '
  + 'Where one asks for a change, make it and say what you did. Line numbers are from when I wrote each; go by the quoted lines.';

export type CommentEntry = { head: string; whole: string };

// `at` says whose lines they are to an agent that is not in that folder, main, and is null to one that is.
export function commentEntry(comment: LineComment, at: { branch: string; folder: string } | null): CommentEntry {
  const place = `${comment.name}:${lineSpan(comment)}${comment.side === 'before' ? ' (removed)' : ''}`;
  const head = `### ${place}${at === null ? '' : `, ${at.branch === '' ? '' : `branch ${at.branch} `}in ${at.folder}`}`;
  // A text box keeps no carriage return, so an entry with one would not be found in it again.
  return { head, whole: [head, ...comment.quote.map((line) => `> ${line}`), comment.text].join('\n').replace(/\r/g, '') };
}

const PARAGRAPH_END = /[^\S\n]*(?:\n[^\S\n]*(?=\n)|\n?$)/y;

function endsAt(text: string, at: number): boolean {
  PARAGRAPH_END.lastIndex = at;
  return PARAGRAPH_END.test(text);
}

const standsAt = (text: string, start: number, entry: CommentEntry): boolean =>
  text.startsWith(entry.whole, start) && endsAt(text, start + entry.whole.length);

// Where an entry is in the box: as it was written, else by its heading, up to the next empty line, for one
// edited there. `others` are the entries beside it: two comments on one line share a heading.
export function findEntry(text: string, entry: CommentEntry, others: readonly CommentEntry[] = []): { start: number; end: number } | null {
  const starts: number[] = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    if (line.trimEnd() === entry.head) starts.push(offset);
    offset += line.length + 1;
  }
  const exact = starts.find((start) => standsAt(text, start, entry));
  if (exact !== undefined) return { start: exact, end: exact + entry.whole.length };
  const edited = starts.find((start) => !others.some((other) => standsAt(text, start, other)));
  if (edited === undefined) return null;
  const length = text.slice(edited).search(/\n[^\S\n]*\n/);
  return { start: edited, end: length === -1 ? text.length : edited + length };
}

const joined = (parts: readonly string[]): string => parts.filter((part) => part.trim() !== '').join('\n\n');

export function withEntry(text: string, entry: CommentEntry): string {
  return joined([text.trimEnd(), ...(text.includes(HOW_TO_ANSWER) ? [] : [HOW_TO_ANSWER]), entry.whole]);
}

// One rewritten in the panel keeps its place; one no longer in the box is added again.
export function replaceEntry(text: string, was: CommentEntry, entry: CommentEntry, others: readonly CommentEntry[]): string {
  const found = findEntry(text, was, others);
  return found === null ? withEntry(text, entry) : text.slice(0, found.start) + entry.whole + text.slice(found.end);
}

// The line on how to answer goes with the last of them.
export function withoutEntry(text: string, entry: CommentEntry, others: readonly CommentEntry[]): string {
  const found = findEntry(text, entry, others);
  if (found === null) return text;
  const left = joined([text.slice(0, found.start).trimEnd(), text.slice(found.end).replace(/^\s*\n/, '')]);
  if (others.some((other) => findEntry(left, other) !== null)) return left;
  const at = left.indexOf(HOW_TO_ANSWER);
  return at === -1 ? left : joined([left.slice(0, at).trimEnd(), left.slice(at + HOW_TO_ANSWER.length).replace(/^\s*\n/, '')]);
}

// All of them at once, for an agent in a terminal.
export function commentsMessage(comments: readonly LineComment[]): string {
  return comments.reduce((text, comment) => withEntry(text, commentEntry(comment, null)), '');
}

// What a change of the list means for the boxes: those to write in one, new or reworded, and those to take
// out. One marked sent is neither, and nor is one taken off after it was.
export function commentChanges(before: readonly LineComment[], after: readonly LineComment[]): { written: LineComment[]; removed: LineComment[] } {
  const old = new Map(before.map((comment) => [comment.id, comment]));
  const kept = new Set(after.map(({ id }) => id));
  return {
    written: after.filter((comment) => comment.sent !== true && old.get(comment.id)?.text !== comment.text),
    removed: before.filter((comment) => comment.sent !== true && !kept.has(comment.id)),
  };
}
