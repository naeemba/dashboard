import { PRIORITIES, type Priority } from '../../shared/board/board';
import {
  AGE_WORDS, AGES, emptyFilter, FAMILIES, PRESENCES, QUICK_FILTERS, QUICK_WORDS, type BoardFilter, type QuickFilter,
} from './board-filter';
import { openOverlay } from '../app/overlay';
import { isModified } from '../keys/shortcuts';
import { valueControl } from '../parts/button';
import { baseSwitch } from '../parts/rows';

type ChoiceField = 'family' | 'branch' | 'pullRequest' | 'comments' | 'created' | 'updated';

// One line of the dialog, the quick filters first. The arrows walk these; what a key does on one depends on its kind.
export type FilterRow =
  | { kind: 'quick'; label: string; quick: QuickFilter }
  | { kind: 'text'; label: 'Text' }
  | { kind: 'priority'; label: Priority }
  | { kind: 'choice'; label: string; field: ChoiceField; values: readonly string[] }
  | { kind: 'reset'; label: 'Reset' };

export function filterRows(): FilterRow[] {
  return [
    ...QUICK_FILTERS.map((quick): FilterRow => ({ kind: 'quick', label: QUICK_WORDS[quick], quick })),
    { kind: 'text', label: 'Text' },
    ...PRIORITIES.map((priority): FilterRow => ({ kind: 'priority', label: priority })),
    { kind: 'choice', label: 'Subtasks', field: 'family', values: FAMILIES },
    { kind: 'choice', label: 'Branch', field: 'branch', values: PRESENCES },
    { kind: 'choice', label: 'Pull request', field: 'pullRequest', values: PRESENCES },
    { kind: 'choice', label: 'Comments', field: 'comments', values: PRESENCES },
    { kind: 'choice', label: 'Created', field: 'created', values: AGES },
    { kind: 'choice', label: 'Updated', field: 'updated', values: AGES },
    { kind: 'reset', label: 'Reset' },
  ];
}

// The keys each kind of row edits on. The text row is the box's: its keys are typing.
const ROW_KEYS: Record<FilterRow['kind'], readonly string[]> = {
  quick: [' ', 'Enter', 'ArrowLeft', 'ArrowRight'],
  text: [],
  priority: [' ', 'Enter', 'ArrowLeft', 'ArrowRight'],
  choice: ['ArrowLeft', 'ArrowRight'],
  reset: [' ', 'Enter'],
};

// What a key does to the filter on this row. The same filter back when the row does not take it.
export function applyRowKey(filter: BoardFilter, row: FilterRow, key: string): BoardFilter {
  if (!ROW_KEYS[row.kind].includes(key)) return filter;
  switch (row.kind) {
    case 'text': return filter;
    case 'reset': return emptyFilter();
    case 'quick': {
      const on = filter.quick.includes(row.quick);
      return { ...filter, quick: on ? filter.quick.filter((quick) => quick !== row.quick) : [...filter.quick, row.quick] };
    }
    case 'priority': {
      const on = filter.priorities.includes(row.label);
      return {
        ...filter,
        priorities: on ? filter.priorities.filter((priority) => priority !== row.label) : [...filter.priorities, row.label],
      };
    }
    case 'choice': {
      const at = row.values.indexOf(filter[row.field]);
      const step = key === 'ArrowRight' ? 1 : -1;
      return { ...filter, [row.field]: row.values[(at + step + row.values.length) % row.values.length] };
    }
  }
}

export type DialogKey = 'next' | 'previous' | 'close' | 'edit' | 'swallow' | 'ignore';

// What the dialog does with a keystroke on the highlighted row. Tab is swallowed before the modifier
// guard, because nothing else here is focusable and Tab would drop focus into the pane behind. Every
// other modified key is left to the browser, so Cmd+A and Cmd+V still work in the text box.
export function dialogKey(row: FilterRow, key: string, input: { modified: boolean }): DialogKey {
  if (key === 'Tab') return 'swallow';
  if (input.modified) return 'ignore';
  if (key === 'ArrowDown') return 'next';
  if (key === 'ArrowUp') return 'previous';
  if (key === 'Escape') return 'close';
  if (ROW_KEYS[row.kind].includes(key)) return 'edit';
  return key === 'Enter' ? 'close' : 'ignore';
}

// What the row is set to: on or off for a switch, and the words of any other.
export function rowValue(filter: BoardFilter, row: FilterRow): string | boolean {
  switch (row.kind) {
    case 'text': return '';
    case 'reset': return 'clear every field';
    case 'quick': return filter.quick.includes(row.quick);
    case 'priority': return filter.priorities.includes(row.label);
    case 'choice': {
      if (row.field !== 'created' && row.field !== 'updated') return filter[row.field];
      const age = filter[row.field];
      return age === 'any' ? age : AGE_WORDS[age];
    }
  }
}

// Drawings: the dialog holds the keyboard, and the row is what is pressed.
function drawnValue(row: FilterRow, value: string | boolean): Node | string {
  if (typeof value === 'boolean') return baseSwitch(value);
  return row.kind === 'choice' ? valueControl({ text: value, isUnset: value === 'any' }) : value;
}

// The board's filter, edited in place. Each edit is handed to `onChange` as it happens, so the board
// behind redraws while you choose; the promise settles with the last one when the dialog closes, on
// Enter, Escape, or a click on the margin. Closing never undoes an edit: Reset is how you go back.
export function openFilterDialog(start: BoardFilter, onChange: (filter: BoardFilter) => void): Promise<BoardFilter> {
  const rows = filterRows();
  let filter = start;
  let highlighted = 0;

  return new Promise<BoardFilter>((resolve) => {
    const { dialog, remove } = openOverlay('filter', () => finish(), {
      size: 'small', title: ['filter', 'Filter the board'], keys: '↑↓ choose · ←→ change · Space toggles · Escape closes',
    });
    function finish(): void {
      remove();
      resolve(filter);
    }

    const text = document.createElement('input');
    text.className = 'filter-text';
    // Words typed in Persian turn the box round as you type them.
    text.dir = 'auto';
    text.placeholder = 'Title, notes, comments or branch';
    text.value = filter.text;
    const list = document.createElement('ul');
    list.className = 'filter-list';
    dialog.append(list);

    // Redraws either way: a click that changes nothing still moves the highlight.
    function edit(next: BoardFilter): void {
      if (next !== filter) {
        filter = next;
        if (text.value !== filter.text) text.value = filter.text;
        onChange(filter);
      }
      draw();
    }

    // Built once and only updated after: moving the text box into a fresh row on every keystroke
    // would cancel a composition in progress, so Option+E then E would filter on a lone accent.
    function renderRow(row: FilterRow, index: number): HTMLElement {
      const item = document.createElement('li');
      item.className = 'filter-row';
      const label = document.createElement('span');
      label.className = 'filter-label';
      label.textContent = row.label;
      item.append(label);
      if (row.kind === 'text') {
        item.append(text);
      } else {
        const value = document.createElement('span');
        value.className = 'filter-value';
        item.append(value);
      }
      // A click moves the highlight to the row, then does what Enter does there — Right on a choice,
      // which has no Enter of its own.
      item.addEventListener('click', () => {
        highlighted = index;
        edit(applyRowKey(filter, row, row.kind === 'choice' ? 'ArrowRight' : 'Enter'));
      });
      return item;
    }

    const items = rows.map(renderRow);
    list.append(...items);

    function draw(): void {
      items.forEach((item, index) => {
        item.classList.toggle('highlighted', index === highlighted);
        const value = rowValue(filter, rows[index]);
        if (typeof value === 'boolean') {
          item.role = 'switch';
          item.ariaChecked = String(value);
        }
        item.querySelector('.filter-value')?.replaceChildren(drawnValue(rows[index], value));
      });
      // The box has the keyboard while its row is highlighted; otherwise the dialog does, or a
      // keystroke meant for a priority would be typed into the box.
      if (rows[highlighted].kind === 'text') text.focus();
      else dialog.focus();
    }

    text.addEventListener('input', () => edit({ ...filter, text: text.value }));

    dialog.addEventListener('keydown', (event) => {
      const row = rows[highlighted];
      const action = dialogKey(row, event.key, { modified: isModified(event) });
      if (action === 'ignore') return;
      event.preventDefault();
      switch (action) {
        case 'swallow': return;
        case 'close': return finish();
        case 'next':
        case 'previous':
          highlighted = (highlighted + (action === 'next' ? 1 : -1) + rows.length) % rows.length;
          return draw();
        case 'edit': return edit(applyRowKey(filter, row, event.key));
      }
    });

    draw();
  });
}
