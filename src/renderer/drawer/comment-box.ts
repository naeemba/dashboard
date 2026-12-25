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

// Where one edited in the box ends. Its own words can have empty lines, so it runs on past as many as it was
// written with, but not over its last paragraph or into another entry.
// ponytail: one whose last paragraph was deleted there takes the paragraph after it; only a marker in the
// person's text could tell the two apart.
function editedEnd(text: string, start: number, entry: CommentEntry, others: readonly CommentEntry[]): number {
  const paragraphs = entry.whole.split(/\n(?:[^\S\n]*\n)+/);
  const last = `\n${paragraphs[paragraphs.length - 1]}`;
  // The paragraphs, and between each two the empty lines there.
  const parts = text.slice(start).split(/(\n(?:[^\S\n]*\n)+)/);
  let own = parts[0];
  for (let at = 2; at < Math.min(parts.length, paragraphs.length * 2); at += 2) {
    const heading = parts[at].split('\n', 1)[0].trimEnd();
    if (`\n${own}`.endsWith(last) || others.some(({ head }) => head === heading)) break;
    own += parts[at - 1] + parts[at];
  }
  return start + own.length;
}

// Where an entry is in the box: as it was written, else by its heading, for one edited there.
// `others` are the entries beside it: two comments on one line share a heading.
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
  return edited === undefined ? null : { start: edited, end: editedEnd(text, edited, entry, others) };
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
