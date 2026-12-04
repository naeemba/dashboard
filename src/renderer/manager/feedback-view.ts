import './feedback-queues.css';
import type { Action } from '../../shared/keys/actions';
import type { DashboardBridge } from '../../shared/app/bridge';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { failureText } from '../../shared/errors/failure';
import { FRICTION_KINDS, FRICTION_LEVELS, type FrictionEntry, type FrictionLevel } from '../../shared/friction/friction-entry';
import {
  byDay, entryDetail, entryKey, filtered, frictionCounts, nextFilter, NO_FILTER, projectsOf, rowMeta, rowSource, rowTitle,
  type FrictionFilter,
} from '../../shared/friction/friction-list';
import { baseName } from '../../shared/app/base-name';
import { icon } from '../app/icons';
import { isActionOf } from '../keys/action-of';

export type FeedbackOptions = {
  bridge: DashboardBridge;
  // The status bar's error span, under this section's own owner.
  onError(message: string): void;
};

export type FeedbackView = {
  element: HTMLElement;
  // Takes the keyboard; arriving (`entering`) reads the log again.
  focus(entering: boolean): void;
  runAction(action: Action): void;
};

function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, text?: string): HTMLElementTagNameMap[Tag] {
  const made = document.createElement(tag);
  made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}

// One count in the header: the level's icon in its colour, and how many.
function countBadge(level: FrictionLevel, count: number): HTMLElement {
  const badge = element('span', `feedback-count level-${level}`);
  badge.append(icon(level), element('span', '', `${count} ${level}`));
  return badge;
}

type FilterName = Extract<Action, { kind: 'feedback-filter' }>['filter'];

// One filter in force, as a chip: its name, its value, and the key that walks it. A filter narrowing
// the list is tinted and ringed in blue, so a list cut down never reads as the whole log.
// A click walks it as its key does.
function filterChip(name: FilterName, key: string, value: string | null, walk: (name: FilterName) => void): HTMLElement {
  const chip = element('span', `feedback-filter${value === null ? '' : ' narrowing'}`);
  chip.addEventListener('click', () => walk(name));
  chip.append(element('span', '', name), element('b', '', value ?? 'all'), element('kbd', '', key));
  return chip;
}

// The manager's feedback section (docs/friction): the friction log, newest first under each day, one
// row an entry that the arrows walk and Enter opens. What a row says, how the entries group and what a
// filter keeps are friction-list.ts's. Read on each arrival, and on each change to the file while the
// section is showing (main watches it: the hook and the command write it from other processes).
export function createFeedbackView(options: FeedbackOptions): FeedbackView {
  const view = element('div', 'view view-feedback');
  view.tabIndex = -1;
  const counts = element('div', 'feedback-counts');
  const filters = element('div', 'feedback-filters');
  const days = element('div', 'feedback-days');
  const empty = element('p', 'feedback-empty');
  view.append(counts, filters, days, empty);

  let entries: FrictionEntry[] = [];
  let filter: FrictionFilter = NO_FILTER;
  let shown: FrictionEntry[] = [];
  let selected = 0;
  // The row opened whole, by key, so a fresh read keeps it open.
  let opened: string | null = null;
  let readFailed = false;

  function rowElement(entry: FrictionEntry, index: number): HTMLLIElement {
    const key = entryKey(entry);
    const row = element('li', `feedback-row level-${entry.level} ${entry.kind === 'feedback' ? 'from-agent' : 'from-app'}`);
    row.classList.toggle('highlighted', index === selected);
    row.dataset.index = String(index);
    const body = element('div', 'feedback-body');
    // Agent and app say who spoke before what was said: the two read differently at a glance.
    const source = element('span', 'feedback-source', rowSource(entry));
    const title = element('p', 'feedback-title');
    title.dir = 'auto';
    title.append(source, document.createTextNode(rowTitle(entry)));
    body.append(title, element('p', 'feedback-meta', rowMeta(entry, Date.now())));
    if (opened === key) {
      const detail = element('dl', 'feedback-detail');
      for (const [label, value] of entryDetail(entry)) {
        const text = element('dd', '', value);
        text.dir = 'auto';
        detail.append(element('dt', '', label), text);
      }
      body.append(detail);
    }
    const glyph = element('span', 'feedback-icon');
    glyph.append(icon(entry.level));
    row.append(glyph, body);
    return row;
  }

  function draw(scroll: boolean): void {
    const previous = shown[selected];
    const grouped = byDay(filtered(entries, filter), Date.now());
    // The rows in the order drawn, newest first, which is the order the arrows walk.
    shown = grouped.flatMap((day) => day.entries);
    selected = heldIndex(shown.map(entryKey), previous && entryKey(previous), selected);
    const level = frictionCounts(shown).levels;
    counts.replaceChildren(countBadge('error', level.error), countBadge('warn', level.warn), countBadge('info', level.info));
    filters.replaceChildren(
      filterChip('level', 'L', filter.level, walkFilter),
      filterChip('kind', 'K', filter.kind, walkFilter),
      filterChip('project', 'P', filter.project === null ? null : baseName(filter.project), walkFilter),
    );
    let index = 0;
    days.replaceChildren(...grouped.map((day) => {
      const section = element('section', 'feedback-day');
      const list = element('ul', 'feedback-list');
      list.append(...day.entries.map((entry) => rowElement(entry, index++)));
      section.append(element('h3', 'feedback-day-heading', day.heading), list);
      return section;
    }));
    empty.hidden = shown.length > 0;
    if (readFailed) empty.textContent = 'The friction log could not be read.';
    else empty.textContent = entries.length === 0 ? 'Nothing recorded yet: no refusal, failure or feedback.' : 'Nothing matches the filters.';
    if (scroll) view.querySelector('.feedback-row.highlighted')?.scrollIntoView({ block: 'nearest' });
  }

  // `scroll` on arrival only: an entry arriving must not drag a list you scrolled back.
  function read(scroll: boolean): void {
    options.bridge.readFriction().then((read) => {
      entries = read;
      readFailed = false;
      options.onError('');
      draw(scroll);
    }, (error: unknown) => {
      readFailed = true;
      options.onError(`Feedback not read: ${failureText(error)}`);
      draw(false);
    });
  }

  // Only the highlight moves: a full log is thousands of rows, too many to build again on each arrow.
  function select(index: number): void {
    const rows = view.querySelectorAll('.feedback-row');
    rows[selected]?.classList.remove('highlighted');
    selected = index;
    rows[selected]?.classList.add('highlighted');
    rows[selected]?.scrollIntoView({ block: 'nearest' });
  }

  function toggleOpen(): void {
    const entry = shown[selected];
    if (entry === undefined) return;
    const key = entryKey(entry);
    opened = opened === key ? null : key;
    draw(true);
  }

  function walkFilter(which: FilterName): void {
    if (which === 'level') filter = { ...filter, level: nextFilter(FRICTION_LEVELS, filter.level) };
    else if (which === 'kind') filter = { ...filter, kind: nextFilter(FRICTION_KINDS, filter.kind) };
    else filter = { ...filter, project: nextFilter(projectsOf(entries), filter.project) };
    selected = 0;
    draw(true);
  }

  options.bridge.onFrictionChange(() => { if (!view.closest('[hidden]')) read(false); });

  // A click selects the row, then does what Enter does there.
  view.addEventListener('click', (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>('.feedback-row') : null;
    if (row === null) return;
    selected = Number(row.dataset.index);
    toggleOpen();
  });

  return {
    element: view,
    focus(entering) {
      view.focus();
      if (entering) read(true);
    },
    runAction(action) {
      if (!isActionOf(action, 'feedback')) return;
      switch (action.kind) {
        case 'feedback-select':
          return select(clampIndex(selected + (action.direction === 'up' ? -1 : 1), shown.length - 1));
        case 'feedback-open': return toggleOpen();
        case 'feedback-filter': return walkFilter(action.filter);
        case 'feedback-filter-reset':
          filter = NO_FILTER;
          return draw(true);
        default: return action satisfies never;
      }
    },
  };
}
