import { isCollection, isMap, isSeq, LineCounter, parseAllDocuments, type ParsedNode } from 'yaml';
import { failureText } from '../../shared/errors/failure';
import { escapeHtml } from '../../shared/app/escape-html';
import { highlightCode } from '../chat/chat-markdown';
import { caselessKey } from '../keys/shortcuts';

// A text file for the viewer: its lines highlighted, which of them fold and what is open. The
// DOM is data-viewer.ts's; every rule with a branch is here.
//
// JSON is pretty-printed with a two-space indent and read again as YAML, which it is a subset of, so
// one walk finds the folds of both. YAML is shown as written, its comments kept. Pretty-printing goes
// through JSON.parse, so a number past what a double holds shows rounded, as JavaScript reads it.

// One object or array (a YAML mapping or sequence) that spans more than one line: `header` is the line
// that names it, the key or the `-` it is the value of, and stays in sight when it folds; the lines
// after it through `to` are what it hides. A flow collection, `{ ... }` or `[ ... ]`, keeps its closing
// line in sight.
type Fold = { header: number; to: number };

// The doc as drawn: one line of HTML per line, and its folds by header line, in the order of the doc.
// A doc that does not parse is its text as written, with no folds, and `failure` saying where reading
// it stopped. `numbered` when the lines are the file's as written, so their numbers are its own; JSON
// is drawn pretty-printed, and numbering its lines would name lines the file does not have.
export type DataView = { lines: string[]; folds: ReadonlyMap<number, Fold>; failure: string | null; numbered: boolean };

// What the data viewer's keys line says. With nothing to fold the fold keys do nothing and the arrows
// scroll, so the line says only that. A tab of the Files view is not put away by Escape (`closes`).
export function dataKeysLine(hasFolds: boolean, hasEdit: boolean, closes = true): string {
  const escape = closes ? ' · Escape closes' : '';
  if (hasFolds) return `${hasEdit ? 'Enter edits or folds' : 'Enter folds'} · ↑↓ walk · ←→ fold · A folds all${escape}`;
  return hasEdit ? `Enter edits · ↑↓ scroll${escape}` : '↑↓ scroll · Enter or Escape closes';
}

// Longer than this and the doc opens with every fold closed: the top level in sight and nothing under it.
export const OPEN_LINE_LIMIT = 60;

function foldsOf(text: string, root: ParsedNode | null, lines: LineCounter): Fold[] {
  const lineAt = (offset: number): number => lines.linePos(offset).line - 1;
  // The `-` naming the block sequence item at `offset`: the last one before it, looking back line by
  // line past lines that hold only a comment or nothing, so a dash inside a comment is never taken.
  const dashBefore = (offset: number): number => {
    let end = offset;
    for (;;) {
      const start = text.lastIndexOf('\n', end - 1) + 1;
      const dash = text.slice(start, end).split('#')[0].lastIndexOf('-');
      if (dash >= 0 || start === 0) return start + Math.max(dash, 0);
      end = start - 1;
    }
  };
  const folds: Fold[] = [];
  const add = (node: ParsedNode, headerOffset: number): void => {
    const header = lineAt(headerOffset);
    // The last character that is not white space, so a block collection's fold ends at its last entry
    // rather than the blank line after it.
    const end = lineAt(text.slice(0, node.range[1]).trimEnd().length - 1);
    const to = 'flow' in node && node.flow ? end - 1 : end;
    if (to > header) folds.push({ header, to });
    walk(node);
  };
  // A fold is added before the folds inside it, so they come out in the doc's order. A block sequence
  // item is named by its `-`, which may sit on the line before the item's first key or on the same one.
  const walk = (node: ParsedNode | null): void => {
    if (isMap(node)) {
      for (const pair of node.items) {
        const value = pair.value as ParsedNode | null;
        if (isCollection(value)) add(value, (pair.key as ParsedNode | null)?.range[0] ?? value.range[0]);
      }
    } else if (isSeq(node)) {
      for (const item of node.items as ParsedNode[]) {
        if (isCollection(item)) add(item, node.flow ? item.range[0] : dashBefore(item.range[0]));
      }
    }
  };
  // The root itself never folds: folded, it would hide the whole doc behind its first line.
  walk(root);
  return folds;
}

// hljs leaves a span open across a line break (a block scalar, a comment run), so each line closes
// what is open at its end and the next opens it again; every line is then whole HTML on its own.
export function splitLines(html: string): string[] {
  const lines: string[] = [];
  const open: string[] = [];
  let line = '';
  for (const [token] of html.matchAll(/<span[^>]*>|<\/span>|\n|[^<\n]+/g)) {
    if (token === '\n') {
      lines.push(line + '</span>'.repeat(open.length));
      line = open.join('');
    } else {
      if (token.startsWith('<span')) open.push(token);
      else if (token === '</span>') open.pop();
      line += token;
    }
  }
  lines.push(line);
  return lines;
}

// The first line of a parser's message, the one that says where: the yaml package follows it with the
// source and a caret.
const firstLine = (message: string): string => message.split('\n')[0];

// Larger than this, in characters, and the doc is shown as written, unhighlighted and with no folds:
// pretty-printing, parsing and highlighting a few megabytes holds the window for seconds.
export const FOLD_SIZE_LIMIT = 500_000;

// Only YAML and JSON fold. Any other language is drawn highlighted, by the name highlight.js knows it
// by (fileLanguage), with nothing to fold; one it does not know is drawn as plain text.
export function dataView(text: string, language: string): DataView {
  const plain = (failure: string): DataView => ({ lines: text.split('\n').map(escapeHtml), folds: new Map(), failure, numbered: true });
  const kind = language === 'yaml' || language === 'json' ? language : null;
  if (text.length > FOLD_SIZE_LIMIT) return plain('Too large to highlight: shown as written.');
  if (kind === null) return { lines: splitLines(highlightCode(text, language)), folds: new Map(), failure: null, numbered: true };
  let shown = text;
  if (kind === 'json') {
    try {
      shown = JSON.stringify(JSON.parse(text), null, 2);
    } catch (error: unknown) {
      return plain(`Not valid JSON: ${firstLine(failureText(error))}`);
    }
  }
  const lineCounter = new LineCounter();
  const docs = parseAllDocuments(shown, { lineCounter });
  const error = docs.flatMap((doc) => doc.errors)[0];
  if (error !== undefined) return plain(`Not valid YAML: ${firstLine(error.message)}`);
  // Two folds on one line (`- a:` with a mapping under `a`): the outer one, added first, keeps the line.
  const folds = new Map<number, Fold>();
  for (const doc of docs) {
    for (const fold of foldsOf(shown, doc.contents as ParsedNode | null, lineCounter)) {
      if (!folds.has(fold.header)) folds.set(fold.header, fold);
    }
  }
  return { lines: splitLines(highlightCode(shown, kind)), folds, failure: null, numbered: kind === 'yaml' };
}

// The headers of the folds that start closed: all of them in a long doc, none in a short one.
export function startClosed(view: DataView): Set<number> {
  return new Set(view.lines.length > OPEN_LINE_LIMIT ? view.folds.keys() : []);
}

// The lines in sight, in order: every line not hidden by a closed fold.
export function shownLines(view: DataView, closed: ReadonlySet<number>): number[] {
  const shown: number[] = [];
  let hiddenTo = -1;
  for (let line = 0; line < view.lines.length; line++) {
    if (line <= hiddenTo) continue;
    shown.push(line);
    const fold = view.folds.get(line);
    if (fold !== undefined && closed.has(line)) hiddenTo = fold.to;
  }
  return shown;
}

// The fold-all key: with any fold open it closes them all, otherwise it opens them all.
export function allToggled(view: DataView, closed: ReadonlySet<number>): Set<number> {
  const headers = [...view.folds.keys()];
  return new Set(headers.some((header) => !closed.has(header)) ? headers : []);
}

// A link's line (1-based, `main.ts:42`) in the viewer: its index, the folds that hid it opened, and
// the fold row the keys start on: the line's own fold, the one it sits in, or the last one above it,
// so the first arrow or Enter acts where the viewer opened, not on the first fold at the top.
// Line null when the view does not draw the file's own lines (JSON, pretty-printed) or the file is
// shorter, and the viewer opens at the top as it would with no line.
export function revealedLine(
  view: DataView, closed: ReadonlySet<number>, line: number | undefined,
): { line: number | null; closed: ReadonlySet<number>; row: number | null } {
  const first = view.folds.keys().next().value ?? null;
  const at = (line ?? 0) - 1;
  if (!view.numbered || at < 0 || at >= view.lines.length) return { line: null, closed, row: first };
  const opened = new Set(closed);
  for (const fold of holdingFolds(view, at)) opened.delete(fold.header);
  return { line: at, closed: opened, row: view.folds.has(at) ? at : (enclosingHeader(view, at) ?? foldAbove(view, opened, at) ?? first) };
}

// The row the keys start on: a linked line's fold, so the first arrow walks from there with the Edit
// row one Up away; else the Edit row, so Enter edits a file opened with no line or no fold to start on.
export function startRow(target: { line: number | null; row: number | null }, hasEdit: boolean): DataRow | null {
  return !hasEdit || (target.line !== null && target.row !== null) ? target.row : 'edit';
}

// For a line outside every fold, a top-level key below some blocks: the last fold above it still in
// sight, so the keys start near the line rather than back at the top of the file.
function foldAbove(view: DataView, closed: ReadonlySet<number>, line: number): number | null {
  const above = [...view.folds.keys()].filter((header) => header < line).at(-1);
  const row = above === undefined ? null : inSight(view, closed, above);
  return typeof row === 'number' ? row : null;
}

// The folds a line sits inside, outermost first, in the doc's order.
function holdingFolds(view: DataView, line: number): Fold[] {
  return [...view.folds.values()].filter((fold) => fold.header < line && line <= fold.to);
}

// The fold a line sits inside, innermost first: the last in the doc's order that holds it.
export function enclosingHeader(view: DataView, line: number): number | null {
  return holdingFolds(view, line).at(-1)?.header ?? null;
}

// What an unmodified key does in the viewer; the viewer hands a modified key back before asking
// (keys-rule-1). With nothing that folds the arrows are left to scroll the doc, as they do in the
// markdown viewer.
type DataKey = 'next' | 'previous' | 'open' | 'close' | 'all' | 'ignore';

export function dataKey(key: string, folds: boolean): DataKey {
  if (!folds) return 'ignore';
  switch (caselessKey(key)) {
    case 'ArrowDown': return 'next';
    case 'ArrowUp': return 'previous';
    case 'ArrowRight': return 'open';
    case 'ArrowLeft': return 'close';
    case 'a': return 'all';
    default: return 'ignore';
  }
}

// One of the rows the arrows walk: the Edit row or a fold, by its header line.
export type DataRow = 'edit' | number;

// The rows the arrows walk, in order: the Edit row when there is one, then each fold line in sight.
export function walkedRows(view: DataView, closed: ReadonlySet<number>, hasEdit: boolean): DataRow[] {
  return [...(hasEdit ? ['edit' as const] : []), ...shownLines(view, closed).filter((line) => view.folds.has(line))];
}

// A fold whose line a fold-all just hid hands the highlight out to the fold now in sight around it.
function inSight(view: DataView, closed: ReadonlySet<number>, current: DataRow | null): DataRow | null {
  const shown = new Set(shownLines(view, closed));
  let row = current;
  while (typeof row === 'number' && !shown.has(row)) row = enclosingHeader(view, row);
  return row;
}

function toggled(closed: ReadonlySet<number>, header: number): Set<number> {
  const next = new Set(closed);
  if (!next.delete(header)) next.add(header);
  return next;
}

// What a key, or Enter or a click on a fold line (`toggle`), leaves folded and highlighted. The arrows
// walk the rows round; Right opens a closed fold; Left closes an open one, or on one already closed
// steps out to the fold around it. Enter on the Edit row is the viewer's, which edits.
export function dataStep(
  view: DataView, closed: ReadonlySet<number>, hasEdit: boolean, current: DataRow | null,
  action: Exclude<DataKey, 'ignore'> | 'toggle',
): { closed: ReadonlySet<number>; current: DataRow | null } {
  if (action === 'all') {
    const next = allToggled(view, closed);
    return { closed: next, current: inSight(view, next, current) };
  }
  if (action === 'next' || action === 'previous') {
    const rows = walkedRows(view, closed, hasEdit);
    if (rows.length === 0) return { closed, current };
    const step = action === 'next' ? 1 : -1;
    const at = current === null ? -1 : rows.indexOf(current);
    const from = at === -1 ? (step === 1 ? -1 : 0) : at;
    return { closed, current: rows[(from + step + rows.length) % rows.length] };
  }
  if (typeof current !== 'number') return { closed, current };
  if (action === 'toggle') return { closed: toggled(closed, current), current };
  if (action === 'open') return { closed: closed.has(current) ? toggled(closed, current) : closed, current };
  if (!closed.has(current)) return { closed: toggled(closed, current), current };
  return { closed, current: enclosingHeader(view, current) ?? current };
}
