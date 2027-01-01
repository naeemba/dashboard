import { localTime } from '../../shared/app/age';
import './feedback-queues.css';
import type { Action } from '../../shared/keys/actions';
import type { DashboardBridge } from '../../shared/app/bridge';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { failureText } from '../../shared/errors/failure';
import { FRICTION_KINDS, FRICTION_LEVELS, type FrictionEntry, type FrictionLevel } from '../../shared/friction/friction-entry';
import {
  byDay, entryDetail, filtered, frictionCounts, nextFilter, NO_FILTER, projectsOf, rowMeta, rowSource, rowTitle, seenText,
  triageParts, type FrictionFilter,
} from '../../shared/friction/friction-list';
import {
  groupedEntries, handledByCard, NO_TRIAGE, triageCounts, triageState, TRIAGE_STATES,
  type CardLink, type FrictionGroup, type Triage, type TriageState,
} from '../../shared/friction/friction-triage';
import { linkRows, withCardFrom } from './friction-card';
import { baseName } from '../../shared/app/base-name';
import { icon } from '../app/icons';
import { chip } from '../parts/button';
import { searchOverlay } from '../app/overlay';
import { isActionOf } from '../keys/action-of';

export type FeedbackOptions = {
  bridge: DashboardBridge;
  // The status bar's error span, under this section's own owner.
  onError(message: string): void;
  // Every open board, the manager's first, for the link picker.
  boards(): readonly { name: string; path: string }[];
  // The card a linked entry names, on its project's board; why not, or ''.
  onJumpCard(projectPath: string, cardId: string): string;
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

// A small fact on a row. The class gives the base chip its colour or its place.
function tag(className: string, text: string): HTMLElement {
  const made = chip(text);
  made.classList.add(className);
  return made;
}

// One count in the header: the level's icon in its colour, and how many.
function countBadge(level: FrictionLevel, count: number): HTMLElement {
  const badge = element('span', `feedback-count level-${level}`);
  badge.append(icon(level), element('span', '', `${count} ${level}`));
  return badge;
}

// One triage count in the header.
function triageBadge(state: TriageState, count: number): HTMLElement {
  return element('span', `feedback-count triage-${state}`, `${count} ${state}`);
}

type FilterName = Extract<Action, { kind: 'feedback-filter' }>['filter'];

// One filter in force, as a chip: its name, its value, and the key that walks it. A filter narrowing
// the list is tinted and ringed in blue, so a list cut down never reads as the whole log.
// A click walks it as its key does.
function filterChip(name: FilterName, key: string, value: string | null, walk: (name: FilterName) => void): HTMLElement {
  const filter = element('span', `base-chip feedback-filter${value === null ? '' : ' narrowing'}`);
  filter.addEventListener('click', () => walk(name));
  filter.append(element('span', '', name), element('b', '', value ?? 'all'), element('kbd', '', key));
  return filter;
}

// The manager's feedback section (docs/friction): the friction log, newest first under each day, one
// row a group of the same entry repeated, that the arrows walk and Enter opens; only the new ones until
// the triage filter says otherwise. What a row says and what a filter keeps are friction-list.ts's, how
// entries group and what counts as new friction-triage.ts's. Read on each arrival, and while the section
// is showing on each change to the log or its triage file (main watches them: the hook and the command
// write them from other processes) or to a board, where a linked card may have finished.
export function createFeedbackView(options: FeedbackOptions): FeedbackView {
  const view = element('div', 'view view-feedback');
  view.tabIndex = -1;
  const counts = element('div', 'feedback-counts');
  const filters = element('div', 'feedback-filters');
  const days = element('div', 'feedback-days');
  const empty = element('p', 'feedback-empty');
  view.append(counts, filters, days, empty);

  let entries: FrictionEntry[] = [];
  let triage: Triage = NO_TRIAGE;
  let filter: FrictionFilter = NO_FILTER;
  let triageFilter: TriageState | null = 'new';
  let shown: FrictionGroup[] = [];
  let selected = 0;
  // The row opened whole, by its group's id, so a fresh read keeps it open.
  let opened: string | null = null;
  let readFailed = false;

  // Where the row stands, after its second line, each part in its own colour.
  function triageLine(group: FrictionGroup): HTMLElement | null {
    const parts = triageParts(triage, group);
    if (parts.length === 0) return null;
    const line = element('p', 'feedback-triage');
    line.append(...parts.map((part) => tag(`feedback-${part.kind}`, part.text)));
    return line;
  }

  function rowElement(group: FrictionGroup, index: number): HTMLLIElement {
    const { latest: entry } = group;
    const row = element('li', `feedback-row level-${entry.level} ${entry.kind === 'feedback' ? 'from-agent' : 'from-app'}`);
    row.classList.toggle('highlighted', index === selected);
    row.dataset.index = String(index);
    const body = element('div', 'feedback-body');
    // Agent and app say who spoke before what was said: the two read differently at a glance.
    const source = tag('feedback-source', rowSource(entry));
    const title = element('p', 'feedback-title');
    title.dir = 'auto';
    title.append(source, document.createTextNode(rowTitle(entry)));
    body.append(title, element('p', 'feedback-meta', rowMeta(entry, Date.now())));
    const line = triageLine(group);
    if (line !== null) body.append(line);
    if (opened === group.id) {
      const detail = element('dl', 'feedback-detail');
      const seen: [string, string][] = [['id', group.id], ['seen', seenText(group, localTime)]];
      for (const [label, value] of [...entryDetail(entry), ...seen]) {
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
    // The triage counts are over every group the other filters keep, so `3 new` reads the same
    // whichever triage the list shows.
    const narrowed = groupedEntries(filtered(entries, filter));
    const states = triageCounts(narrowed, triage);
    const grouped = byDay(narrowed.filter((group) => triageFilter === null || triageState(triage, group) === triageFilter), Date.now());
    // The rows in the order drawn, newest first, which is the order the arrows walk.
    shown = grouped.flatMap((day) => day.entries);
    selected = heldIndex(shown.map((group) => group.id), previous?.id, selected);
    // Rows, as the triage counts are: 33 repeats of one refusal are one warning to look at.
    const level = frictionCounts(shown.map((group) => group.latest)).levels;
    counts.replaceChildren(
      countBadge('error', level.error), countBadge('warn', level.warn), countBadge('info', level.info),
      ...TRIAGE_STATES.map((state) => triageBadge(state, states[state])),
    );
    filters.replaceChildren(
      filterChip('triage', 'T', triageFilter, walkFilter),
      filterChip('level', 'L', filter.level, walkFilter),
      filterChip('kind', 'K', filter.kind, walkFilter),
      filterChip('project', 'P', filter.project === null ? null : baseName(filter.project), walkFilter),
    );
    let index = 0;
    days.replaceChildren(...grouped.map((day) => {
      const section = element('section', 'feedback-day');
      const list = element('ul', 'feedback-list');
      list.append(...day.entries.map((group) => rowElement(group, index++)));
      section.append(element('h3', 'feedback-day-heading', day.heading), list);
      return section;
    }));
    empty.hidden = shown.length > 0;
    if (readFailed) empty.textContent = 'The friction log could not be read.';
    else if (entries.length === 0) empty.textContent = 'Nothing recorded yet: no refusal, failure or feedback.';
    else empty.textContent = triageFilter === 'new' ? 'Nothing new: every entry is linked to a card or handled. T shows the rest.' : 'Nothing matches the filters.';
    if (scroll) view.querySelector('.feedback-row.highlighted')?.scrollIntoView({ block: 'nearest' });
  }

  // `scroll` on arrival only: an entry arriving must not drag a list you scrolled back.
  function read(scroll: boolean): void {
    Promise.all([options.bridge.readFriction(), options.bridge.readTriage()]).then(([log, nextTriage]) => {
      entries = log;
      triage = nextTriage;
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

  // A linked row opens its card; any other shows or hides its detail.
  function open(): void {
    const group = shown[selected];
    if (group === undefined) return;
    const card = triage.records[group.id]?.card;
    if (card !== undefined) {
      options.onError(options.onJumpCard(card.project, card.id));
      return;
    }
    opened = opened === group.id ? null : group.id;
    draw(true);
  }

  // A triage change answers with the triage as it is now; drawn without a scroll, the next row taking
  // the selection when the one changed leaves the list.
  function triaged(change: Promise<Triage>, failure: string): void {
    change.then((next) => {
      triage = next;
      draw(false);
    }, (error: unknown) => options.onError(`${failure}: ${failureText(error)}`));
  }

  // A card picked, or made from the entry at the bottom of a board's Backlog, then the group linked to it.
  async function link(group: FrictionGroup): Promise<void> {
    const boards = await Promise.all(options.boards().map(async (project) => ({ project, board: (await options.bridge.peekBoard(project.path))?.board ?? null })));
    const choice = await searchOverlay({
      name: 'feedback-link', placeholder: 'Link to a card', rows: (query) => linkRows(boards, query, group.latest.project),
      glyph: (row) => (row.choice.kind === 'new' ? 'feedback' : 'board'),
    });
    if (choice === undefined) return;
    let card: CardLink;
    if (choice.kind === 'card') card = choice.card;
    else {
      const base = boards.find((each) => each.project.path === choice.project)?.board ?? null;
      if (base === null) throw new Error(`the board of ${baseName(choice.project)} could not be read`);
      card = { id: crypto.randomUUID(), project: choice.project };
      await options.bridge.writeBoard(choice.project, base, withCardFrom(base, card.id, group));
    }
    triaged(options.bridge.linkFriction(group.id, card), 'Not linked');
  }

  function walkFilter(which: FilterName): void {
    if (which === 'triage') triageFilter = nextFilter(TRIAGE_STATES, triageFilter);
    else if (which === 'level') filter = { ...filter, level: nextFilter(FRICTION_LEVELS, filter.level) };
    else if (which === 'kind') filter = { ...filter, kind: nextFilter(FRICTION_KINDS, filter.kind) };
    else filter = { ...filter, project: nextFilter(projectsOf(entries), filter.project) };
    selected = 0;
    draw(true);
  }

  const reread = (): void => { if (!view.closest('[hidden]')) read(false); };
  options.bridge.onFrictionChange(reread);
  options.bridge.onBoardChange(reread);

  // A click selects the row, then does what Enter does there.
  view.addEventListener('click', (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>('.feedback-row') : null;
    if (row === null) return;
    selected = Number(row.dataset.index);
    open();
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
        case 'feedback-open': return open();
        case 'feedback-link': {
          const group = shown[selected];
          if (group !== undefined) link(group).catch((error: unknown) => options.onError(`Not linked: ${failureText(error)}`));
          return;
        }
        case 'feedback-tick': {
          const group = shown[selected];
          if (group === undefined) return;
          if (handledByCard(triage, group)) return options.onError('Handled by its finished card: move the card back or link another');
          triaged(options.bridge.tickFriction(group.id, triageState(triage, group) !== 'handled'), 'Not ticked');
          return;
        }
        case 'feedback-filter': return walkFilter(action.filter);
        case 'feedback-filter-reset':
          filter = NO_FILTER;
          triageFilter = 'new';
          return draw(true);
        default: return action satisfies never;
      }
    },
  };
}
