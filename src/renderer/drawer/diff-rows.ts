import type { NumberedLine, Hunk } from '../../shared/drawer/changes';
import { linesPlace, lineSpan, quotedAt, type LineComment } from './line-comments';
import { caselessKey } from '../keys/shortcuts';

// A file's diff as the rows its viewer draws and the keys walk (drawer-decision-14). diff-viewer.ts puts
// them on screen; every rule with a branch is here.

// `edit` is the row at the top, as every viewer's; a hunk's header is drawn and never landed on; a comment
// follows the last line it is on, or, once its lines are no longer in the diff as it quotes them, comes first.
// Its `span` is the numbers of those lines now, or the ones it was written at.
export type DiffRow =
  | { kind: 'edit' }
  | { kind: 'hunk'; header: string }
  | { kind: 'line'; line: NumberedLine }
  | { kind: 'comment'; comment: LineComment; span: string };

export function diffRows(hunks: readonly Hunk[], comments: readonly LineComment[]): DiffRow[] {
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
  return [{ kind: 'edit' }, ...adrift, ...body];
}

// The next row a key lands on, or the same one at either end: a diff is read from top to bottom, so the
// arrows stop there rather than go round.
export function stepRow(rows: readonly DiffRow[], at: number, step: 1 | -1): number {
  for (let next = at + step; next >= 0 && next < rows.length; next += step) if (rows[next].kind !== 'hunk') return next;
  return at;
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

// Where the keys land coming into a diff from the one before it, or, with a step of -1, the one after: on its
// first or last change, or its first or last row.
export function entryRow(rows: readonly DiffRow[], step: 1 | -1, byChange: boolean): number {
  if (byChange) return changeStarts(rows).at(step === 1 ? 0 : -1) ?? 0;
  return step === 1 ? 0 : stepRow(rows, rows.length, -1);
}

// Where each row is drawn with old and new side by side: over the full width, or the lines a change takes
// out beside the ones it puts in, first with first, the longer side's last ones alone. A comment comes under
// the pair its line is in. The rows and their order stay the unified diff's, so the keys, a range and a comment
// mean the same lines in both.
export type SplitPlace = { full: number } | { left: number | null; right: number | null };

export function splitPlaces(rows: readonly DiffRow[]): SplitPlace[] {
  const places: SplitPlace[] = [];
  type Cell = { at: number; under: number[] };
  let left: Cell[] = [];
  let right: Cell[] = [];
  let last: Cell | null = null;
  const flush = (): void => {
    for (let pair = 0; pair < Math.max(left.length, right.length); pair += 1) {
      places.push({ left: left[pair]?.at ?? null, right: right[pair]?.at ?? null });
      for (const full of [...left[pair]?.under ?? [], ...right[pair]?.under ?? []]) places.push({ full });
    }
    left = [];
    right = [];
    last = null;
  };
  rows.forEach((row, at) => {
    if (row.kind === 'comment' && last !== null) return void last.under.push(at);
    if (row.kind !== 'line' || row.line.kind === 'same') {
      flush();
      return void places.push({ full: at });
    }
    const isRemoved = row.line.kind === 'removed';
    // Lines taken out after some were put in are the next change's.
    if (isRemoved && right.length > 0) flush();
    last = { at, under: [] };
    (isRemoved ? left : right).push(last);
  });
  flush();
  return places;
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

// The line that keeps the view's place: the first to end below its top, or the last one drawn, since a comment
// under the last line has none below it. `isBelowTop` is undefined for a row not drawn.
export function rowAtTop(rows: readonly DiffRow[], isBelowTop: (index: number) => boolean | undefined): number | null {
  const next = rows.findIndex((row, index) => row.kind === 'line' && isBelowTop(index) === true);
  const line = next !== -1 ? next : rows.findLastIndex((row, index) => row.kind === 'line' && isBelowTop(index) !== undefined);
  return line === -1 ? null : line;
}

// The line at the top of the view, with the next ones, as a comment quotes its lines.
export type ReadingAt = NonNullable<ReturnType<typeof linesPlace>>;

export function readingAt(rows: readonly DiffRow[], at: number): ReadingAt | null {
  const lines: NumberedLine[] = [];
  for (let index = at; index < rows.length && lines.length < 3; index += 1) {
    const row = rows[index];
    if (row.kind === 'line') lines.push(row.line);
  }
  return linesPlace(lines);
}

// The row that line is on once the file has changed: where the lines still read the same, else where the first
// of them does, else the line that has its number now, or the last one. Null with no line left.
export function rowRead(rows: readonly DiffRow[], { side, from, to, quote }: ReadingAt): number | null {
  const lineRows = rows.flatMap((row, index) => (row.kind === 'line' ? [{ index, line: row.line }] : []));
  const lines = lineRows.map(({ line }) => line);
  const last = quotedAt({ quote, to }, lines);
  const first = last !== null ? last + 1 - quote.length : quotedAt({ quote: quote.slice(0, 1), to: from }, lines);
  const at = first ?? lines.findIndex((line) => (line[side] ?? 0) >= from);
  return lineRows.at(at)?.index ?? null;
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

export type DiffKey = 'next' | 'previous' | 'next-hunk' | 'previous-hunk' | 'range' | 'back' | 'comment' | 'delete' | 'send' | 'split' | 'file' | 'code' | 'list' | 'ignore';

// What an unmodified key does; the viewer hands a modified one back before asking (keys-rule-1).
export function diffKey(key: string): DiffKey {
  switch (caselessKey(key)) {
    case 'ArrowDown': return 'next';
    case 'ArrowUp': return 'previous';
    case 'n': return 'next-hunk';
    case 'p': return 'previous-hunk';
    case 'v': return 'range';
    // Out of a range first, then to the pane beside the diff.
    case 'Escape': return 'back';
    case 'Tab': return 'list';
    case 't': return 'split';
    case 'c': return 'comment';
    case 'Delete': return 'delete';
    case 's': return 'send';
    case 'f': return 'file';
    case 'o': return 'code';
    default: return 'ignore';
  }
}

export function diffKeysLine(waiting: number, code: boolean): string {
  return ['Tab files', 'N P changes', 'C comments', 'V range', ...(waiting > 0 ? [`S sends ${waiting}`] : []), 'T layout', 'F file', ...(code ? ['O VS Code'] : []), 'Escape back'].join(' · ');
}
