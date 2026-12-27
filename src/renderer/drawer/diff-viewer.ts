import { escapeHtml } from '../../shared/app/escape-html';
import { parseDiff, type Hunk, type NumberedLine } from '../../shared/drawer/changes';
import { fileLanguage } from '../../shared/drawer/drawer';
import { commentsOn, type LineComment } from './line-comments';
import { icon } from '../app/icons';
import { highlightCode } from '../chat/chat-markdown';
import { isModified } from '../keys/shortcuts';
import { diffComments } from './comment-store';
import { FOLD_SIZE_LIMIT, splitLines } from './data-folds';
import { diffChunks, guessedHeight, placeRows } from './diff-chunks';
import { diffLayout } from './diff-layout';
import {
  commentHere, diffKey, diffRows, entryRow, firstRow, lineNow, readingAt, rowInSight, rowRead, splitPlaces, stepHunk, stepRow, type DiffKey, type DiffRow, type ReadingAt, type SplitPlace,
} from './diff-rows';
import type { ViewerHost } from './doc-viewer';

// A file's changes on a branch, one of those stacked in the diff panel (drawer-decision-15), in one column or old and
// new side by side, each line with its number before and after. The keys walk the lines and the
// changes; C, or the + in a line's gutter, opens a box under it to comment on it, or on the range V
// started. What a key does and where it lands is diff-rows.ts's; the comments are comment-store.ts's,
// so Explorer lists the same ones.
export type DiffViewerPorts = {
  // The file in nvim.
  edit(): void;
  // A comment written or reworded, which is in the store.
  kept(comment: LineComment): void;
  // A key that asks for more than this file: the panel's to answer.
  run(action: PanelAsk): void;
  // Down past the last row, or on to the change after the last one, and up past the first.
  cross(step: 1 | -1, byChange: boolean): void;
};
export type PanelAsk = Extract<DiffKey, 'back' | 'send' | 'split' | 'file' | 'code' | 'list'>;

// Where the keys land in a diff come into: a comment on it, its first change, or the end it was entered by.
export type DiffTarget = { comment?: LineComment } | { step: 1 | -1; byChange: boolean };

// Each line highlighted within its own side of its hunk, so a comment or a string running over several
// lines keeps its colour. Too much to highlight is drawn as written, as the data viewer does.
function highlighted(hunks: readonly Hunk[], language: string): Map<object, string> {
  const html = new Map<object, string>();
  const plain = hunks.reduce((size, hunk) => size + hunk.lines.reduce((sum, line) => sum + line.text.length, 0), 0) > FOLD_SIZE_LIMIT;
  for (const { lines } of hunks) {
    for (const side of ['removed', 'added'] as const) {
      const shown = lines.filter((line) => line.kind === side || line.kind === 'same');
      const text = shown.map((line) => line.text);
      const drawn = plain ? text.map(escapeHtml) : splitLines(highlightCode(text.join('\n'), language));
      shown.forEach((line, index) => html.set(line, drawn[index] ?? ''));
    }
  }
  return html;
}

// `line` is the one the keys are on. `keysInSight` puts them on that line of the file, or the first row
// in sight, once the diff has been drawn again. `typing` while a comment's box is open. `place` is the line at
// the top of the view, null when the view is not down among the lines, and `returnTo` puts it back there, in
// a diff of the file read later too.
export type DiffViewer = {
  line(): number | null; land(target: DiffTarget): void; keysInSight(line: number | null): void; typing(): boolean;
  place(): DiffPlace | null; returnTo(place: DiffPlace): void;
};
// By line, since pixels mean another line once a stretch never drawn has only a guessed height. `into` is how
// far the view is past the line's top.
export type DiffPlace = { reading: ReadingAt; into: number };

// A stretch of the diff (diff-chunks.ts), and the height it keeps while it is not drawn.
type Chunk = { element: HTMLElement; places: SplitPlace[]; height: number; isDrawn: boolean };

// `top` is the row naming the file, stuck over its lines, and `scroller` what they scroll in.
export function diffOverlay(
  { name, root, branch, patch, top, scroller }: { name: string; root: string; branch: string; patch: string; top: HTMLElement; scroller: HTMLElement },
  ports: DiffViewerPorts, host: ViewerHost,
): DiffViewer {
  const hunks = parseDiff(patch);
  const html = highlighted(hunks, fileLanguage(name));
  const ownComments = (): LineComment[] => commentsOn(diffComments.all(), root, branch).filter((comment) => comment.name === name);
  let drawnComments = ownComments();
  let rows = diffRows(hunks, drawnComments);
  let at = firstRow(rows, undefined);
  let rangeFrom: number | null = null;
  // The box a comment is typed in, while it is open: `save` keeps what is in it.
  let box: { save(): void; focus(): void } | null = null;
  // A comment or the layout changed elsewhere while a box was open: drawn once it closes.
  let isStale = false;
  let isSplit = diffLayout.isSplit();
  // Each row's element, only while its stretch is drawn.
  let items: (HTMLElement | undefined)[] = [];
  let chunks: Chunk[] = [];
  let lit: HTMLElement[] = [];

  // As far as a file is read ahead (diff-stack.ts), so a stretch is drawn before it is scrolled to.
  const chunkSight = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const chunk = chunks.find(({ element }) => element === target);
      if (chunk !== undefined) (isIntersecting ? drawChunk : dropChunk)(chunk);
    }
  }, { root: scroller, rootMargin: '100% 0px' });

  const body = document.createElement('div');
  body.className = 'data-viewer-text diff-text';
  const shown = document.createElement('div');
  shown.append(body);

  function lineElement(row: Extract<DiffRow, { kind: 'line' }>, index: number): HTMLElement {
    const { line } = row;
    const item = document.createElement('div');
    item.className = `data-line diff-line diff-${line.kind}`;
    // Side by side, a line that did not change is on both.
    if (isSplit && line.kind === 'same') {
      item.classList.add('diff-pair');
      item.append(...[line.before, line.after].map((number) => {
        const half = document.createElement('div');
        half.className = 'diff-half';
        half.append(...lineParts(line, [number], item, index));
        return half;
      }));
    } else item.append(...lineParts(line, isSplit ? [line.before ?? line.after] : [line.before, line.after], item, index));
    // A Shift click chooses the lines from the one the keys are on, the mouse's V.
    item.addEventListener('click', (event) => {
      rangeFrom = event.shiftKey ? rangeFrom ?? at : null;
      at = index;
      light();
    });
    return item;
  }

  // A line's numbers, the + to comment on it, its sign and its code.
  function lineParts(line: NumberedLine, numbers: (number | undefined)[], item: HTMLElement, index: number): HTMLElement[] {
    const add = document.createElement('span');
    add.className = 'diff-comment-add';
    add.textContent = '+';
    add.title = 'Comment on this line (C)';
    add.addEventListener('click', (event) => {
      event.stopPropagation();
      // A range already chosen up to here is what the comment is on.
      if (rangeFrom === null || !lit.includes(item)) { rangeFrom = null; at = index; }
      openBox();
    });
    const code = document.createElement('span');
    code.className = 'data-code';
    code.dir = 'auto';
    code.innerHTML = html.get(line) ?? '';
    const sign = document.createElement('span');
    sign.className = 'diff-sign';
    sign.textContent = { same: '', added: '+', removed: '−' }[line.kind];
    return [...numbers.map(numberElement), add, sign, code];
  }

  function commentElement({ comment, span }: Extract<DiffRow, { kind: 'comment' }>, index: number): HTMLElement {
    const item = document.createElement('div');
    item.className = 'diff-comment';
    item.classList.toggle('sent', comment.sent === true);
    const text = document.createElement('span');
    text.className = 'diff-comment-text';
    text.dir = 'auto';
    text.textContent = comment.text;
    const detail = document.createElement('span');
    detail.className = 'drawer-detail';
    detail.textContent = `${comment.sent ? 'sent · ' : ''}line ${span}`;
    const remove = icon('reset');
    remove.classList.add('diff-comment-remove');
    remove.setAttribute('role', 'button');
    remove.setAttribute('aria-label', 'Delete this comment');
    remove.title = 'Delete this comment (Delete)';
    remove.addEventListener('click', (event) => {
      event.stopPropagation();
      diffComments.remove(comment.id);
    });
    item.append(icon('comments'), text, detail, remove);
    // A click does what Enter does there (conventions-rule-1).
    item.addEventListener('click', () => {
      rangeFrom = null;
      at = index;
      light();
      enter();
    });
    return item;
  }

  function rowElement(row: DiffRow, index: number): HTMLElement {
    if (row.kind === 'edit') return top;
    if (row.kind === 'line') return lineElement(row, index);
    if (row.kind === 'comment') return commentElement(row, index);
    const header = document.createElement('div');
    header.className = 'diff-hunk';
    header.textContent = row.header;
    return header;
  }

  // Drawing scrolls nothing: a file drawn as it comes near is not the one being read. Only the stretches
  // near the view are built, the rest room of their height (drawer-decision-17).
  function draw(): void {
    const isTurned = isSplit !== diffLayout.isSplit();
    isSplit = diffLayout.isSplit();
    body.classList.toggle('split', isSplit);
    // The file's own row stays over the lines, where the host put it.
    items = rows.map((row) => (row.kind === 'edit' ? top : undefined));
    const places = isSplit ? splitPlaces(rows) : rows.map((_row, index): SplitPlace => ({ full: index }));
    const heights = isTurned ? [] : chunks.map(heightOf);
    chunkSight.disconnect();
    chunks = diffChunks(rows, places.filter((place) => !('full' in place && rows[place.full].kind === 'edit'))).map((inside, index) => {
      const element = document.createElement('div');
      element.className = 'diff-chunk';
      const chunk: Chunk = { element, places: inside, height: heights[index] ?? guessedHeight(inside), isDrawn: false };
      element.style.height = `${chunk.height}px`;
      return chunk;
    });
    body.replaceChildren(...chunks.map(({ element }) => element));
    drawSight();
    for (const { element } of chunks) chunkSight.observe(element);
    mark();
  }

  // The ones in sight at once, so what is scrolled to next is where it will be; the observer does the rest.
  function drawSight(): void {
    const sight = scroller.getBoundingClientRect();
    const near = chunks.filter(({ element }) => {
      const place = element.getBoundingClientRect();
      return place.bottom > sight.top && place.top < sight.bottom;
    });
    for (const chunk of near) drawChunk(chunk);
  }

  // Not measured while the panel is out of sight, when everything is 0 high.
  const heightOf = (chunk: Chunk): number => (chunk.isDrawn ? chunk.element.offsetHeight : 0) || chunk.height;

  function drawChunk(chunk: Chunk): void {
    if (chunk.isDrawn) return;
    chunk.isDrawn = true;
    chunk.element.style.height = '';
    for (const index of chunk.places.flatMap(placeRows)) items[index] = rowElement(rows[index], index);
    chunk.element.replaceChildren(...chunk.places.flatMap((place) => ('full' in place ? items[place.full] ?? [] : pairElement(place.left, place.right))));
    mark();
  }

  // A comment being typed or text being selected in it keeps it.
  function dropChunk(chunk: Chunk): void {
    if (!chunk.isDrawn || scroller.clientHeight === 0 || chunk.element.querySelector('textarea') !== null) return;
    const selection = getSelection();
    if (selection !== null && !selection.isCollapsed && selection.containsNode(chunk.element, true)) return;
    chunk.height = heightOf(chunk);
    chunk.isDrawn = false;
    chunk.element.style.height = `${chunk.height}px`;
    chunk.element.replaceChildren();
    for (const index of chunk.places.flatMap(placeRows)) items[index] = undefined;
  }

  // The row's element, its stretch drawn first when it was not.
  function itemAt(index: number): HTMLElement | undefined {
    if (items[index] === undefined) {
      const chunk = chunks.find(({ places }) => places.some((place) => placeRows(place).includes(index)));
      if (chunk !== undefined) drawChunk(chunk);
    }
    return items[index];
  }

  function pairElement(left: number | null, right: number | null): HTMLElement {
    const pair = document.createElement('div');
    pair.className = 'diff-pair';
    pair.append(...[left, right].map((index) => {
      const item = index === null ? undefined : items[index];
      if (item !== undefined) return item;
      const blank = document.createElement('div');
      blank.className = 'diff-blank';
      return blank;
    }));
    return pair;
  }

  // The row the keys are on, or every row of the range, brought into sight.
  function light(block: ScrollLogicalPosition = 'nearest'): void {
    mark();
    itemAt(at)?.scrollIntoView({ block });
  }

  function mark(): void {
    for (const item of lit) item.classList.remove('highlighted');
    const [first, last] = rangeFrom === null ? [at, at] : [Math.min(at, rangeFrom), Math.max(at, rangeFrom)];
    lit = items.slice(first, last + 1).filter((item) => item !== undefined);
    for (const item of lit) item.classList.add('highlighted');
  }

  // The rows with the comments as they are now, the keys left on the line or comment they were on, or the
  // row above a comment that went.
  function redraw(): void {
    if (box !== null) { isStale = true; return; }
    isStale = false;
    const own = ownComments();
    // Another file's comment changed.
    if (isSplit === diffLayout.isSplit() && own.length === drawnComments.length && own.every((comment, index) => comment === drawnComments[index])) return;
    drawnComments = own;
    const was = rows[at];
    rows = diffRows(hunks, own);
    const now = rows.findIndex((row) => (row.kind === 'line' && was.kind === 'line' && row.line === was.line)
      || (row.kind === 'comment' && was.kind === 'comment' && row.comment.id === was.comment.id));
    at = now !== -1 ? now : was.kind === 'edit' ? 0 : stepRow(rows, Math.min(at, rows.length), -1);
    rangeFrom = null;
    draw();
  }

  function openBox(): void {
    if (box !== null) return;
    const here = commentHere(rows, at, rangeFrom);
    if (here === null) return;
    const under = itemAt(Math.max(at, rangeFrom ?? at));
    if (under === undefined) return;
    const area = document.createElement('textarea');
    area.className = 'diff-comment-box';
    area.dir = 'auto';
    area.rows = 3;
    area.placeholder = 'Comment · Enter keeps it · Shift+Enter a new line · Escape cancels';
    area.value = 'id' in here ? here.text : '';
    const keep = (): void => {
      const text = area.value.trim();
      if (text === '') return;
      const comment = { ...here, id: 'id' in here ? here.id : crypto.randomUUID(), root, branch, name, text };
      diffComments.put(comment);
      ports.kept(comment);
    };
    const close = (): void => {
      box = null;
      area.remove();
      sheet?.focus({ preventScroll: true });
      if (isStale) redraw();
      light();
    };
    box = { save: keep, focus: () => area.focus() };
    area.addEventListener('keydown', (event) => {
      if (isModified(event) || event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      // Its own keys: the sheet under it answers both too.
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') keep();
      close();
    });
    (under.closest('.diff-pair') ?? under).after(area);
    area.focus();
    area.scrollIntoView({ block: 'nearest' });
  }

  function enter(): void {
    if (box !== null) return;
    if (rows[at]?.kind === 'edit') return ports.edit();
    if (rows[at]?.kind === 'comment') openBox();
  }

  function press(action: Exclude<ReturnType<typeof diffKey>, 'ignore'>): void {
    const row = rows[at];
    switch (action) {
      case 'next': return step(stepRow(rows, at, 1), 1, false);
      case 'previous': return step(stepRow(rows, at, -1), -1, false);
      case 'next-hunk': return step(stepHunk(rows, at, 1), 1, true);
      case 'previous-hunk': return step(stepHunk(rows, at, -1), -1, true);
      case 'range': rangeFrom = rangeFrom === null ? at : null; return light();
      case 'comment': return openBox();
      case 'delete': return row.kind === 'comment' ? diffComments.remove(row.comment.id) : undefined;
      case 'back':
        if (rangeFrom === null) return ports.run(action);
        rangeFrom = null;
        return light();
      default: return ports.run(action);
    }
  }

  // At either end the keys go on into the next file, but for a range, which is one file's.
  function step(next: number, by: 1 | -1, byChange: boolean): void {
    if (next === at && rangeFrom === null) return ports.cross(by, byChange);
    at = next;
    light();
  }

  const stops = [diffComments.onChange(redraw), diffLayout.onChange(redraw)];
  host.show('doc-viewer', shown, {
    head: top,
    enter,
    keys: (event) => {
      if (box !== null || isModified(event)) return;
      const action = diffKey(event.key);
      if (action === 'ignore') return;
      event.preventDefault();
      press(action);
    },
    // Read again or its file gone from the panel with a comment half typed: what was typed is kept, never lost.
    closed: () => {
      for (const stop of stops) stop();
      chunkSight.disconnect();
      sheet?.removeEventListener('focus', toBox);
      // Let go of first: saving tells every view of the comments, which may put this one away again.
      const open = box;
      box = null;
      open?.save();
    },
  });
  // The file given the keyboard with a comment half typed, by a click or on coming back to it: the box
  // has it, since no key of the diff's answers until the box closes.
  const sheet = shown.parentElement;
  const toBox = (): void => box?.focus();
  sheet?.addEventListener('focus', toBox);
  draw();

  return {
    line: () => lineNow(rows, at),
    typing: () => box !== null,
    land(target) {
      if (box !== null) return;
      rangeFrom = null;
      at = 'step' in target ? entryRow(rows, target.step, target.byChange) : firstRow(rows, target.comment);
      light('comment' in target && target.comment !== undefined ? 'center' : 'nearest');
    },
    place() {
      const sight = scroller.getBoundingClientRect().top;
      const place = body.getBoundingClientRect();
      if (place.top >= sight || place.bottom <= sight) return null;
      const next = rows.findIndex((row, index) => row.kind === 'line' && (items[index]?.getBoundingClientRect().bottom ?? sight) > sight);
      // On a comment under the last line there is no next one, and it is kept by the line above.
      const line = next !== -1 ? next : rows.findLastIndex((row, index) => row.kind === 'line' && items[index] !== undefined);
      const reading = line === -1 ? null : readingAt(rows, line);
      return reading && { reading, into: sight - (items[line]?.getBoundingClientRect().top ?? sight) };
    },
    returnTo({ reading, into }) {
      const row = rowRead(rows, reading);
      if (row === null) return;
      const put = (): void => {
        const item = itemAt(row);
        if (item !== undefined) scroller.scrollTop += item.getBoundingClientRect().top + into - scroller.getBoundingClientRect().top;
      };
      put();
      // The stretches it has scrolled to have their own heights only once drawn, and move the line.
      drawSight();
      put();
    },
    keysInSight(line) {
      if (box !== null) return;
      const above = Math.max(top.getBoundingClientRect().bottom, scroller.getBoundingClientRect().top);
      const below = scroller.getBoundingClientRect().bottom;
      const next = rowInSight(rows, line, (index) => {
        const place = items[index]?.getBoundingClientRect();
        return place !== undefined && place.height > 0 && place.top >= above && place.bottom <= below;
      });
      if (next === null) return;
      at = next;
      mark();
    },
  };
}

function numberElement(line: number | undefined): HTMLElement {
  const number = document.createElement('span');
  number.className = 'data-number diff-number';
  number.textContent = line === undefined ? '' : String(line);
  return number;
}
