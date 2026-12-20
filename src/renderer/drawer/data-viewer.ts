import { icon } from '../app/icons';
import { isModified } from '../keys/shortcuts';
import { matchesBinding } from '../../shared/keys/binding';
import { dataKey, dataKeysLine, dataStep, dataView, revealedLine, shownLines, startClosed, type DataRow } from './data-folds';
import { editRow, OVERLAY, type ViewerHost } from './doc-viewer';

// A text file, highlighted and its lines numbered, on the sheet the markdown viewer uses; a YAML or
// JSON one with every object and array that spans lines foldable, and JSON, drawn pretty-printed,
// unnumbered. The rows the arrows walk are the Edit row, when there is one, and the lines that fold;
// Enter edits on the first and folds or unfolds on the others, Right and Left unfold and fold,
// A folds or unfolds them all. A click on a fold line moves the highlight there and folds it, as Enter
// does (conventions-rule-1). What folds, what is open and what each key does is data-folds.ts's.
// `extra` is a key of the caller's that the viewer hears and names on its keys line: `<binding> <label>`.
// `line`, a file link's (1-based), opens the viewer on it centred and marks it a moment. `host` is where
// it is drawn, the sheet by default.
export type ViewerKey = { binding: string; label: string; run(): void };
export function dataOverlay(
  name: string, text: string, language: string, edit: (() => void) | null,
  { extra, line, host = OVERLAY }: { extra?: ViewerKey; line?: number; host?: ViewerHost } = {},
): void {
  const view = dataView(text, language);
  const hasFolds = view.folds.size > 0;
  const target = revealedLine(view, startClosed(view), line);
  let closed = target.closed;
  // A linked line starts the keys on its fold, so the first arrow walks from there; the Edit row is
  // one Up away.
  let current: DataRow | null = edit === null || (target.line !== null && target.row !== null) ? target.row : 'edit';

  const keysLine = dataKeysLine(hasFolds, edit !== null, host.closes) + (extra === undefined ? '' : ` · ${extra.binding} ${extra.label}`);
  const top = edit === null ? keysRow(keysLine) : editRow(name, keysLine);
  const body = document.createElement('pre');
  body.className = 'data-viewer-text';
  const shown = document.createElement('div');
  shown.append(top);
  if (view.failure !== null) {
    const failure = document.createElement('p');
    failure.className = 'data-viewer-failure';
    failure.textContent = view.failure;
    shown.append(failure);
  }
  shown.append(body);

  // Each line is built once, the first time it is in sight; a fold re-sets only the fold lines' markers.
  const items = new Map<number, { item: HTMLElement; marker: HTMLElement; folded: HTMLElement }>();
  function lineElement(line: number): HTMLElement {
    const built = items.get(line);
    if (built !== undefined) return built.item;
    const item = document.createElement('div');
    item.className = 'data-line';
    const marker = document.createElement('span');
    marker.className = 'data-fold';
    const code = document.createElement('span');
    code.className = 'data-code';
    // Each line laid out by its own first strong letter, so a Persian one reads right to left from
    // its start; on the code span alone, so the number and marker keep the left for every line.
    code.dir = 'auto';
    // Escaped by highlight.js, or by escapeHtml for a doc that did not parse.
    code.innerHTML = view.lines[line];
    // Inside the line's text, so the ellipsis follows its end rather than the far edge of the row.
    const folded = document.createElement('span');
    folded.className = 'data-folded';
    code.append(folded);
    if (view.numbered) item.append(lineNumber(line));
    item.append(marker, code);
    if (view.folds.has(line)) {
      item.classList.add('foldable');
      item.addEventListener('click', () => {
        current = line;
        step('toggle');
      });
    }
    items.set(line, { item, marker, folded });
    return item;
  }

  function draw(): void {
    // Through a fragment, not spread as arguments: a doc of a few hundred thousand lines overflows the stack.
    const fragment = document.createDocumentFragment();
    for (const line of shownLines(view, closed)) fragment.append(lineElement(line));
    body.replaceChildren(fragment);
    for (const header of view.folds.keys()) {
      const built = items.get(header);
      if (built === undefined) continue;
      built.marker.replaceChildren(icon(closed.has(header) ? 'expand' : 'collapse'));
      built.folded.textContent = closed.has(header) ? ' …' : '';
    }
    highlight();
  }

  let lit: HTMLElement | null = null;
  function highlight(): void {
    lit?.classList.remove('highlighted');
    lit = current === 'edit' ? top : typeof current === 'number' ? (items.get(current)?.item ?? null) : null;
    lit?.classList.add('highlighted');
    lit?.scrollIntoView({ block: 'nearest' });
  }

  function step(action: Parameters<typeof dataStep>[4]): void {
    const next = dataStep(view, closed, edit !== null, current, action);
    current = next.current;
    if (next.closed === closed) return highlight();
    closed = next.closed;
    draw();
  }

  const editing = (): void => {
    close();
    edit?.();
  };
  // With no Edit row and nothing that folds, Enter closes the viewer as Escape does.
  const close = host.show('doc-viewer', shown, {
    enter: current === null ? undefined : () => (current === 'edit' ? editing() : step('toggle')),
    keys: (event) => {
      if (extra !== undefined && matchesBinding(event, extra.binding)) {
        event.preventDefault();
        return extra.run();
      }
      if (isModified(event)) return;
      const action = dataKey(event.key, hasFolds);
      if (action === 'ignore') return;
      event.preventDefault();
      step(action);
    },
  });
  top.addEventListener('click', () => {
    if (edit !== null) editing();
  });
  draw();
  if (target.line !== null) mark(lineElement(target.line));
}

// Centred, after draw's highlight has scrolled the keys' row into sight; the mark is a fading
// background, so nothing is left to take down.
function mark(item: HTMLElement): void {
  item.scrollIntoView({ block: 'center' });
  item.classList.add('marked');
  item.addEventListener('animationend', () => item.classList.remove('marked'), { once: true });
}

// The file's own line number, which a fold leaves as it was.
function lineNumber(line: number): HTMLElement {
  const number = document.createElement('span');
  number.className = 'data-number';
  number.textContent = String(line + 1);
  return number;
}

// The manager's viewer has no Edit row, so the keys line stands alone where it would be.
function keysRow(keysLine: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'doc-viewer-edit drawer-detail';
  row.textContent = keysLine;
  return row;
}
