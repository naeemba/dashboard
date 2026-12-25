import { escapeHtml } from '../../shared/app/escape-html';
import { parseDiff, type Hunk } from '../../shared/drawer/changes';
import { fileLanguage } from '../../shared/drawer/drawer';
import { commentsOn, unsentIn, type LineComment } from './line-comments';
import { icon } from '../app/icons';
import { highlightCode } from '../chat/chat-markdown';
import { isModified } from '../keys/shortcuts';
import { diffComments } from './comment-store';
import { FOLD_SIZE_LIMIT, splitLines } from './data-folds';
import {
  commentHere, diffKey, diffKeysLine, diffRows, firstRow, lineNow, rowInSight, rowLeft, stepHunk, stepRow, type DiffRow,
} from './diff-rows';
import { editRow, keysRow, type ViewerHost } from './doc-viewer';

// A file's changes on a branch in a Files tab, unified, each line with its number before and after
// (drawer-decision-14). The keys walk the lines and the changes; C, or the + in a line's gutter, opens a
// box under it to comment on it, or on the range V started. What a key does and where it lands is
// diff-rows.ts's; the comments are comment-store.ts's, so Explorer lists the same ones.
export type DiffViewerPorts = {
  // The file in nvim, null with nvim turned off.
  edit: (() => void) | null;
  // The file itself in a tab of its own.
  openFile(line: number | null): void;
  // Null where VS Code cannot be opened.
  openCode: ((line: number | null) => void) | null;
  // Every comment waiting on the branch, sent to its agent.
  send(): void;
};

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
// in sight, once the diff has been scrolled.
export type DiffViewer = { line(): number | null; keysInSight(line: number | null): void };

export function diffOverlay(
  { name, root, branch, patch, comment: asked }: { name: string; root: string; branch: string; patch: string; comment?: LineComment }, ports: DiffViewerPorts, host: ViewerHost,
): DiffViewer {
  const hunks = parseDiff(patch);
  const html = highlighted(hunks, fileLanguage(name));
  const ownComments = (): LineComment[] => commentsOn(diffComments.all(), root, branch).filter((comment) => comment.name === name);
  let drawnComments = ownComments();
  const { edit } = ports;
  let rows = diffRows(hunks, drawnComments, edit !== null);
  let at = firstRow(rows, asked);
  let rangeFrom: number | null = null;
  // The box a comment is typed in, while it is open: `save` keeps what is in it.
  let box: { save(): void; focus(): void } | null = null;
  // A comment changed elsewhere while a box was open: drawn once it closes.
  let isStale = false;
  let items: HTMLElement[] = [];
  let lit: HTMLElement[] = [];

  const top = edit === null ? keysRow('') : editRow(name, '');
  // Lit only while the keys are on it, which light() says.
  top.classList.remove('highlighted');
  const keysLine = edit === null ? top : top.querySelector('.drawer-detail');
  const body = document.createElement('div');
  body.className = 'data-viewer-text diff-text';
  const shown = document.createElement('div');
  shown.append(body);

  function lineElement(row: Extract<DiffRow, { kind: 'line' }>, index: number): HTMLElement {
    const item = document.createElement('div');
    item.className = `data-line diff-line diff-${row.line.kind}`;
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
    code.innerHTML = html.get(row.line) ?? '';
    const sign = document.createElement('span');
    sign.className = 'diff-sign';
    sign.textContent = { same: '', added: '+', removed: '−' }[row.line.kind];
    item.append(numberElement(row.line.before), numberElement(row.line.after), add, sign, code);
    // A Shift click chooses the lines from the one the keys are on, the mouse's V.
    item.addEventListener('click', (event) => {
      rangeFrom = event.shiftKey ? rangeFrom ?? at : null;
      at = index;
      light();
    });
    return item;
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

  function draw(): void {
    items = rows.map(rowElement);
    // Through a fragment, not spread as arguments: a diff of a hundred thousand lines overflows the stack.
    const fragment = document.createDocumentFragment();
    for (const item of items) if (item !== top) fragment.append(item);
    body.replaceChildren(fragment);
    drawKeysLine();
    light();
  }

  function drawKeysLine(): void {
    if (keysLine) keysLine.textContent = diffKeysLine(unsentIn(diffComments.all(), root, branch).length, ports.openCode !== null);
  }

  // The row the keys are on, or every row of the range.
  function light(): void {
    for (const item of lit) item.classList.remove('highlighted');
    const [first, last] = rangeFrom === null ? [at, at] : [Math.min(at, rangeFrom), Math.max(at, rangeFrom)];
    lit = items.slice(first, last + 1);
    for (const item of lit) item.classList.add('highlighted');
    items[at]?.scrollIntoView({ block: 'nearest' });
  }

  // The rows with the comments as they are now, the keys left on the line or comment they were on, or the
  // row above a comment that went.
  function redraw(): void {
    if (box !== null) { isStale = true; return; }
    isStale = false;
    const own = ownComments();
    // Another file's comment changed: only the count of those waiting is this diff's too.
    if (own.length === drawnComments.length && own.every((comment, index) => comment === drawnComments[index])) return drawKeysLine();
    drawnComments = own;
    const was = rows[at];
    rows = diffRows(hunks, own, edit !== null);
    const now = rows.findIndex((row) => (row.kind === 'line' && was.kind === 'line' && row.line === was.line)
      || (row.kind === 'comment' && was.kind === 'comment' && row.comment.id === was.comment.id));
    at = now !== -1 ? now : was.kind === 'edit' ? 0 : rowLeft(rows, at);
    rangeFrom = null;
    draw();
  }

  function openBox(): void {
    if (box !== null) return;
    const here = commentHere(rows, at, rangeFrom);
    if (here === null) return;
    const under = items[Math.max(at, rangeFrom ?? at)];
    const area = document.createElement('textarea');
    area.className = 'diff-comment-box';
    area.dir = 'auto';
    area.rows = 3;
    area.placeholder = 'Comment · Enter keeps it · Shift+Enter a new line · Escape cancels';
    area.value = 'id' in here ? here.text : '';
    const keep = (): void => {
      const text = area.value.trim();
      if (text !== '') diffComments.put({ ...here, id: 'id' in here ? here.id : crypto.randomUUID(), root, branch, name, text });
    };
    const close = (): void => {
      box = null;
      area.remove();
      shown.parentElement?.focus();
      if (isStale) redraw();
      light();
    };
    box = { save: keep, focus: () => area.focus() };
    area.addEventListener('keydown', (event) => {
      if (isModified(event) || event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      // Its own keys: the tab under it answers both too.
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') keep();
      close();
    });
    under.after(area);
    area.focus();
    area.scrollIntoView({ block: 'nearest' });
  }

  function enter(): void {
    if (box !== null) return;
    if (rows[at]?.kind === 'edit') return edit?.();
    if (rows[at]?.kind === 'comment') openBox();
  }

  function press(action: Exclude<ReturnType<typeof diffKey>, 'ignore'>): void {
    const row = rows[at];
    switch (action) {
      case 'next': at = stepRow(rows, at, 1); return light();
      case 'previous': at = stepRow(rows, at, -1); return light();
      case 'next-hunk': at = stepHunk(rows, at, 1); return light();
      case 'previous-hunk': at = stepHunk(rows, at, -1); return light();
      case 'range': rangeFrom = rangeFrom === null ? at : null; return light();
      case 'drop-range': rangeFrom = null; return light();
      case 'comment': return openBox();
      case 'delete': return row.kind === 'comment' ? diffComments.remove(row.comment.id) : undefined;
      case 'send': return ports.send();
      case 'file': return ports.openFile(lineNow(rows, at));
      case 'code': return ports.openCode?.(lineNow(rows, at));
    }
  }

  const stop = diffComments.onChange(redraw);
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
    // Read again or its tab closed with a comment half typed: what was typed is kept, never lost.
    closed: () => {
      stop();
      sheet?.removeEventListener('focus', toBox);
      box?.save();
      box = null;
    },
  });
  // The tab given the keyboard with a comment half typed, by a click or on coming back to it: the box
  // has it, since no key of the diff's answers until the box closes.
  const sheet = shown.parentElement;
  const toBox = (): void => box?.focus();
  sheet?.addEventListener('focus', toBox);
  if (edit !== null) top.addEventListener('click', edit);
  draw();
  items[at]?.scrollIntoView({ block: 'center' });

  return {
    line: () => lineNow(rows, at),
    keysInSight(line) {
      if (sheet === null || box !== null) return;
      const above = top.getBoundingClientRect().bottom;
      const below = sheet.getBoundingClientRect().bottom;
      const next = rowInSight(rows, line, (index) => {
        const place = items[index].getBoundingClientRect();
        return place.height > 0 && place.top >= above && place.bottom <= below;
      });
      if (next === null) return;
      at = next;
      light();
    },
  };
}

function numberElement(line: number | undefined): HTMLElement {
  const number = document.createElement('span');
  number.className = 'data-number diff-number';
  number.textContent = line === undefined ? '' : String(line);
  return number;
}
