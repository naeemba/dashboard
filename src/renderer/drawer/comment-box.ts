import { lineSpan, type LineComment } from './line-comments';

// A diff's comments as they stand in an agent's message box: one entry each, under a line telling the agent
// how to answer them, among whatever else the person typed there (drawer-decision-16). An entry is found
// again by its heading, since the box is a plain text the person may edit.

const HOW_TO_ANSWER = 'Answer my comments below one by one, in order. Head each answer with its comment: the file and line, then my words. '
  + 'Where one asks for a change, make it and say what you did. Line numbers are from when I wrote each; go by the quoted lines.';

// Its heading, which finds it again, and the rest: the quoted code and the words.
export type CommentEntry = { head: string; body: string };

const written = ({ head, body }: CommentEntry): string => `${head}\n${body}`;

// `at` says whose lines they are to an agent that is not in that folder, main, and is null to one that is.
export function commentEntry(comment: LineComment, at: { branch: string; folder: string } | null): CommentEntry {
  const place = `${comment.name}:${lineSpan(comment)}${comment.side === 'before' ? ' (removed)' : ''}`;
  // A text box keeps no carriage return, and an empty line is where an entry ends.
  const body = [...comment.quote.map((line) => `> ${line}`), comment.text].join('\n').replace(/\r/g, '').replace(/\n\s*\n/g, '\n');
  return { head: `### ${place}${at === null ? '' : `, ${at.branch === '' ? '' : `branch ${at.branch} `}in ${at.folder}`}`, body };
}

// Where the entry is in the box: from its heading to the next empty line, edited there or not.
function placeOf(text: string, head: string): { start: number; end: number } | null {
  let start = 0;
  for (const line of text.split('\n')) {
    if (line.trimEnd() === head) {
      const length = text.slice(start).search(/\n[^\S\n]*\n/);
      return { start, end: length === -1 ? text.length : start + length };
    }
    start += line.length + 1;
  }
  return null;
}

export const holdsEntry = (text: string, { head }: CommentEntry): boolean => placeOf(text, head) !== null;

// A second comment on the same lines has a heading of its own.
export function numbered(text: string, entry: CommentEntry): CommentEntry {
  let head = entry.head;
  for (let count = 2; placeOf(text, head) !== null; count += 1) head = `${entry.head} (${count})`;
  return { ...entry, head };
}

// The entry with the words it has in the box now, for another box; as it was for one not there.
export function asEdited(text: string, was: CommentEntry, entry: CommentEntry): CommentEntry {
  const found = placeOf(text, was.head);
  return found === null ? entry : { ...entry, body: text.slice(found.start, found.end).split('\n').slice(1).join('\n') };
}

const joined = (parts: readonly string[]): string => parts.filter((part) => part.trim() !== '').join('\n\n');

export function withEntry(text: string, entry: CommentEntry): string {
  return joined([text.trimEnd(), ...(text.includes(HOW_TO_ANSWER) ? [] : [HOW_TO_ANSWER]), written(entry)]);
}

// One reworded in the panel keeps its place; one no longer in the box is added again.
export function replaceEntry(text: string, entry: CommentEntry): string {
  const found = placeOf(text, entry.head);
  return found === null ? withEntry(text, entry) : text.slice(0, found.start) + written(entry) + text.slice(found.end);
}

const cut = (text: string, start: number, end: number): string => joined([text.slice(0, start).trimEnd(), text.slice(end).replace(/^\s*\n/, '')]);

// The line on how to answer goes with the last of them; `others` are the entries beside it.
export function withoutEntry(text: string, entry: CommentEntry, others: readonly CommentEntry[]): string {
  const found = placeOf(text, entry.head);
  if (found === null) return text;
  const left = cut(text, found.start, found.end);
  const at = others.some((other) => holdsEntry(left, other)) ? -1 : left.indexOf(HOW_TO_ANSWER);
  return at === -1 ? left : cut(left, at, at + HOW_TO_ANSWER.length);
}

// All of them at once, for an agent in a terminal.
export function entriesMessage(entries: readonly CommentEntry[]): string {
  return entries.reduce((text, entry) => withEntry(text, numbered(text, entry)), '');
}

// A draft that starts with a slash command would take the comments after it as what the command is told.
export function startsCommand(text: string): boolean {
  return /^\s*\/[a-z][\w:-]*(\s|$)/i.test(text);
}

// The comments taken off the list before they were sent, whose entries go from the box.
export function takenOff(before: readonly LineComment[], after: readonly LineComment[]): LineComment[] {
  const kept = new Set(after.map(({ id }) => id));
  return before.filter((comment) => comment.sent !== true && !kept.has(comment.id));
}
