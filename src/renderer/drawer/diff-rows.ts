import type { NumberedLine, Hunk } from '../../shared/drawer/changes';
import { linesPlace, lineSpan, quotedAt, type LineComment } from './line-comments';
import { caselessKey } from '../keys/shortcuts';

// A file's diff as the rows its viewer draws and the keys walk (drawer-decision-14). diff-viewer.ts puts
// them on screen; every rule with a branch is here.

// `edit` is the row at the top, as every viewer's, left out with no nvim to open the file in; a hunk's header
// is drawn and never landed on; a comment follows the last line it is on, or, once its lines are no longer in
// the diff as it quotes them, comes first. Its `span` is the numbers of those lines now, or the ones it was
// written at.
export type DiffRow =
  | { kind: 'edit' }
  | { kind: 'hunk'; header: string }
  | { kind: 'line'; line: NumberedLine }
  | { kind: 'comment'; comment: LineComment; span: string };

export function diffRows(hunks: readonly Hunk[], comments: readonly LineComment[], isEditable = true): DiffRow[] {
  const lines = hunks.flatMap((hunk) => hunk.lines);
  const places = comments.map((comment) => {
    const at = quotedAt(comment, lines);
    const now = at === null ? null : linesPlace(lines.slice(at + 1 - comment.quote.length, at + 1));
    return { at, row: { kind: 'comment', comment, span: lineSpan(now ?? comment) } satisfies DiffRow };
  });
  const body = hunks.flatMap((hunk): DiffRow[] => [
    { kind: 'hunk', header: hunk.header },
    ...hunk.lines.flatMap((line): DiffRow[] => {
      const under = places.filter(({ at }) => at !== null && lines[at] === line);
      return [{ kind: 'line', line }, ...under.map(({ row }) => row)];
    }),
  ]);
  const adrift = places.filter(({ at }) => at === null).map(({ row }) => row);
  return [...(isEditable ? [{ kind: 'edit' } as const] : []), ...adrift, ...body];
}

// The next row a key lands on, or the same one at either end: a diff is read from top to bottom, so the
// arrows stop there rather than go round.
export function stepRow(rows: readonly DiffRow[], at: number, step: 1 | -1): number {
  for (let next = at + step; next >= 0 && next < rows.length; next += step) if (rows[next].kind !== 'hunk') return next;
  return at;
}

// Where the keys go once the comment they were on is gone: the row above it, else, with no Edit row to
// stop on, the first one under the top header.
export function rowLeft(rows: readonly DiffRow[], at: number): number {
  const above = stepRow(rows, Math.min(at, rows.length), -1);
  return rows[above]?.kind === 'hunk' ? stepRow(rows, above, 1) : above;
}

const isChange = (row: DiffRow | undefined): boolean => row?.kind === 'line' && row.line.kind !== 'same';

// Where each run of changed lines starts: git joins runs a few lines apart under one header, and each is a
// stop of its own. A comment in the middle of a run does not split it.
function changeStarts(rows: readonly DiffRow[]): number[] {
  const lines = rows.flatMap((row, index) => (row.kind === 'comment' ? [] : [index]));
  return lines.filter((index, place) => isChange(rows[index]) && !isChange(rows[lines[place - 1]]));
}

export function stepHunk(rows: readonly DiffRow[], at: number, step: 1 | -1): number {
  const starts = changeStarts(rows);
  return (step === 1 ? starts.find((start) => start > at) : starts.filter((start) => start < at).at(-1)) ?? at;
}

// Where the viewer opens: on the comment asked for, else on the line it was written at, for one no longer
// kept on this branch, else on the first change.
export function firstRow(rows: readonly DiffRow[], asked: LineComment | undefined): number {
  const indexes = asked === undefined ? [] : [
    rows.findIndex((row) => row.kind === 'comment' && row.comment.id === asked.id),
    rows.findIndex((row) => row.kind === 'line' && row.line[asked.side] === asked.from),
  ];
  return indexes.find((index) => index !== -1) ?? changeStarts(rows)[0] ?? 0;
}

// Where the keys go in a diff drawn scrolled: the line they were on while that is in sight, else the first
// row that is. The Edit row is stuck over the rest, in sight wherever the diff is scrolled to.
export function rowInSight(rows: readonly DiffRow[], line: number | null, isInSight: (index: number) => boolean): number | null {
  const kept = line === null ? -1 : rows.findIndex((row) => row.kind === 'line' && row.line.after === line);
  if (kept !== -1 && isInSight(kept)) return kept;
  const first = rows.findIndex((row, index) => (row.kind === 'line' || row.kind === 'comment') && isInSight(index));
  return first === -1 ? null : first;
}

// The lines between the row a range started on and the one the keys are on, or that one alone.
export function chosenLines(rows: readonly DiffRow[], at: number, from: number | null): NumberedLine[] {
  const [first, last] = from === null || from <= at ? [from ?? at, at] : [at, from];
  return rows.slice(first, last + 1).flatMap((row) => (row.kind === 'line' ? [row.line] : []));
}

// The comment a box opened on these rows writes: the one on the row when it is one, else a new one on the
// lines chosen. Null where there is no line to comment on.
export function commentHere(rows: readonly DiffRow[], at: number, from: number | null): LineComment | Omit<LineComment, 'id' | 'root' | 'branch' | 'name' | 'text'> | null {
  const row = rows[at];
  if (row?.kind === 'comment' && from === null) return row.comment.sent ? null : row.comment;
  return linesPlace(chosenLines(rows, at, from));
}

// The line VS Code opens at: the row's own in the file now, else the nearest above it that is still there.
export function lineNow(rows: readonly DiffRow[], at: number): number | null {
  for (let index = Math.min(at, rows.length - 1); index >= 0; index -= 1) {
    const row = rows[index];
    if (row.kind === 'line' && row.line.after !== undefined) return row.line.after;
  }
  return null;
}

export type DiffKey = 'next' | 'previous' | 'next-hunk' | 'previous-hunk' | 'range' | 'drop-range' | 'comment' | 'delete' | 'send' | 'file' | 'code' | 'ignore';

// What an unmodified key does; the viewer hands a modified one back before asking (keys-rule-1).
export function diffKey(key: string): DiffKey {
  switch (caselessKey(key)) {
    case 'ArrowDown': return 'next';
    case 'ArrowUp': return 'previous';
    case 'n': return 'next-hunk';
    case 'p': return 'previous-hunk';
    case 'v': return 'range';
    case 'Escape': return 'drop-range';
    case 'c': return 'comment';
    case 'Delete': return 'delete';
    case 's': return 'send';
    case 'f': return 'file';
    case 'o': return 'code';
    default: return 'ignore';
  }
}

export function diffKeysLine(waiting: number, code: boolean): string {
  return ['N P changes', 'C comments', 'V range', ...(waiting > 0 ? [`S sends ${waiting}`] : []), 'F file', ...(code ? ['O VS Code'] : [])].join(' · ');
}
