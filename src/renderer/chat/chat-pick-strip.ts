import './chat-tasks.css';
import { piece } from './chat-foot-view';
import { patchRows } from './chat-strip-rows';
import { movedRow, nextRow } from './chat-task-panel';
import { caselessKey, isModified } from '../keys/shortcuts';

// A strip of rows on a Claude screen, one of them picked: the arrows walk the rows, Enter or a click opens
// one, and the box gets the keyboard back once the strip empties or its pane gets too short to draw it.
export type PickStrip = {
  element: HTMLElement;
  head: HTMLElement;
  list: HTMLElement;
  // The rows there are now, by key, and the one picked; with no rows the strip is hidden.
  show(keys: readonly string[], picked: string | null): void;
  // Each row element carries its key in data-key; the ones marked when picked have the class chat-task.
  // A row that is there already is kept, and only what changed in it is written (chat-strip-rows.ts).
  fill(rows: readonly HTMLElement[]): void;
  picked(): string | null;
  // Picks the next row and takes the keyboard, or gives it back after the last.
  step(): void;
  holdsKeyboard(): boolean;
  // There are rows, in a pane too short to draw them.
  isSquashed(): boolean;
};

type PickStripOptions = {
  back(): void;
  // The picked row, by Enter or by a click on `clicked` in it.
  open(clicked?: Element): void;
  // Before the pick moves to that row.
  picking?(key: string | null): void;
  // The keyboard left the strip, or the strip is no longer drawn.
  left?(): void;
  onNotice(message: string): void;
  tooShort: string;
};

export function createPickStrip(options: PickStripOptions): PickStrip {
  const element = document.createElement('div');
  element.className = 'chat-tasks';
  element.tabIndex = -1;
  element.hidden = true;
  const head = piece('chat-tasks-head', '');
  const list = document.createElement('div');
  list.className = 'chat-tasks-rows';
  element.append(head, list);
  let keys: readonly string[] = [];
  let selected: string | null = null;
  // Outlives the focus the browser drops, with or without a focusout, off an element it stops drawing.
  let hadKeyboard = false;

  const holdsKeyboard = () => element.contains(document.activeElement);
  const isSquashed = () => !element.hidden && !element.checkVisibility();

  function mark(rows: Iterable<Element>): void {
    for (const row of rows) if (row.classList.contains('chat-task')) row.classList.toggle('selected', row.getAttribute('data-key') === selected);
  }

  const showPicked = () => list.querySelector('.chat-task.selected')?.scrollIntoView({ block: 'nearest' });

  function pick(key: string | null): void {
    options.picking?.(key);
    selected = key;
    mark(list.children);
    showPicked();
  }

  element.addEventListener('click', (event) => {
    const clicked = event.target as Element;
    const row = clicked.closest<HTMLElement>('[data-key]');
    if (!row) return;
    pick(row.dataset.key ?? null);
    options.open(clicked);
  });

  element.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    const key = caselessKey(event.key);
    const by = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
    if (by !== 0) pick(movedRow(keys, selected, by));
    else if (key === 'Enter') options.open();
    else return;
    event.preventDefault();
  });

  element.addEventListener('focusin', () => { hadKeyboard = true; });

  element.addEventListener('focusout', (event) => {
    if (element.checkVisibility()) hadKeyboard = false;
    if (!element.contains(event.relatedTarget as Node | null)) options.left?.();
  });

  // A pane that got too short for the strip gives the keyboard back; a screen that is itself out of sight
  // does not take it. The browser may not have dropped the focus yet when this runs.
  new ResizeObserver(() => {
    if (element.checkVisibility()) return;
    const lost = holdsKeyboard() || (hadKeyboard && document.activeElement === document.body);
    hadKeyboard = false;
    options.left?.();
    if (lost && element.parentElement?.checkVisibility()) options.back();
  }).observe(element);

  return {
    element, head, list,
    show(next, picked) {
      keys = next;
      selected = picked;
      // Asked first: the browser lets go of the focus as the strip is hidden.
      const held = holdsKeyboard();
      element.hidden = keys.length === 0;
      if (element.hidden && held) options.back();
    },
    fill(rows) {
      mark(rows);
      if (patchRows(list, rows)) showPicked();
    },
    picked: () => selected,
    step() {
      if (isSquashed()) return options.onNotice(options.tooShort);
      pick(nextRow(keys, selected));
      if (selected === null) options.back();
      else element.focus();
    },
    holdsKeyboard, isSquashed,
  };
}
