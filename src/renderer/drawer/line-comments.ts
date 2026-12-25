import { isRecord } from '../../shared/app/is-record';
import type { DiffLine } from '../../shared/drawer/changes';

// A person's comments on the lines of a branch's diff, kept until they are sent to the agent in that
// folder, and the message they go as (drawer-decision-14).

// `root` is the folder the branch is checked out in, `name` the file's path from it. `from` and `to` are
// line numbers on `side`: the file as it is now, or, for lines the branch only removed, as the base has
// it. `quote` is the lines as the diff showed them, their signs first.
export type LineComment = {
  id: string; root: string; name: string; side: 'after' | 'before'; from: number; to: number; quote: string[]; text: string; sent?: true;
};

const SIGNS: Record<DiffLine['kind'], string> = { same: ' ', added: '+', removed: '-' };

// Where a run of diff lines is: by the file's lines now when any of them is still in it, else by the
// base's. Null for no line.
export function linesPlace(lines: readonly DiffLine[]): Pick<LineComment, 'side' | 'from' | 'to' | 'quote'> | null {
  if (lines.length === 0) return null;
  const side = lines.some((line) => line.after !== undefined) ? 'after' : 'before';
  const numbers = lines.flatMap((line) => line[side] ?? []);
  return { side, from: Math.min(...numbers), to: Math.max(...numbers), quote: lines.map((line) => SIGNS[line.kind] + line.text) };
}

// `42`, or `42-45` for a range.
export function lineSpan({ from, to }: Pick<LineComment, 'from' | 'to'>): string {
  return from === to ? String(from) : `${from}-${to}`;
}

export function unsentIn(comments: readonly LineComment[], root: string): LineComment[] {
  return comments.filter((comment) => comment.root === root && comment.sent !== true);
}

// The comments as one prompt: file by file, each with its place as `file:line`, the lines it is on quoted
// as the diff has them, and what was said.
export function commentsMessage(comments: readonly LineComment[], base: string): string {
  const files = [...new Set(comments.map((comment) => comment.name))].sort();
  const ordered = files.flatMap((name) => comments.filter((comment) => comment.name === name).sort((one, other) => one.from - other.from));
  const said = ordered.map((comment) => [
    `${comment.name}:${lineSpan(comment)}${comment.side === 'before' ? ` (removed, as numbered in ${base})` : ''}`,
    ...comment.quote.map((line) => `> ${line}`),
    comment.text,
  ].join('\n'));
  return [`My comments on this branch's changes against ${base}:`, ...said].join('\n\n');
}

const isLine = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

function toComment(stored: unknown): LineComment | null {
  if (!isRecord(stored)) return null;
  const { id, root, name, side, from, to, quote, text, sent } = stored;
  if (typeof id !== 'string' || typeof root !== 'string' || typeof name !== 'string' || typeof text !== 'string') return null;
  if ((side !== 'after' && side !== 'before') || !isLine(from) || !isLine(to)) return null;
  if (!Array.isArray(quote) || !quote.every((line) => typeof line === 'string')) return null;
  return { id, root, name, side, from, to, quote, text, ...(sent === true && { sent }) };
}

// The comments kept in the window's storage read back; one that is not whole is dropped.
export function parseComments(stored: string | null): LineComment[] {
  if (stored === null) return [];
  try {
    const listed: unknown = JSON.parse(stored);
    return Array.isArray(listed) ? listed.flatMap((comment) => toComment(comment) ?? []) : [];
  } catch {
    return [];
  }
}

// ponytail: comments already sent are a record of what was asked, dropped oldest first past this many;
// one not sent is never dropped.
export const SENT_KEPT = 200;

export function keptComments(comments: readonly LineComment[]): LineComment[] {
  let over = comments.filter((comment) => comment.sent).length - SENT_KEPT;
  return comments.filter((comment) => !(comment.sent && over-- > 0));
}
