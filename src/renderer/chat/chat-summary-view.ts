import type { ChatEntry } from '../../shared/chat/chat-transcript';
import type { DrawnEntry } from './chat-entries';
import { turnsOf, type Turn } from './chat-turns';
import { noticesLine, OPENING_LESS, standingFor, summaryRows, turnKey, workedLine, type SummaryRow } from './chat-summary';
import { noticeLine } from './report-line';

// The summary view laid over the drawn log (chat-summary.ts): the log's class picks the view, an entry
// of folded work is marked rather than taken out, and each turn's worked row is a <details> placed
// before its first piece of work, so the unfold key and a click open it as they open a tool call. The
// notices that opened a turn together are folded the same way, under a row placed before the first.
// An unfolded turn's work is marked as its box, which ends in a row of its own that folds it again.

const SUMMARY = 'chat-summary';
const FOLDED = 'chat-folded-work';
const WORKED = 'chat-worked';
const NOTICES = 'chat-notices';
const WORK = 'chat-work';
const WORK_END = 'chat-work-end';

// The rows of one kind that fold entries, by what names each, and which of them are unfolded.
type Folds = { rows: Map<ChatEntry, HTMLDetailsElement>; unfolded: WeakSet<ChatEntry>; className: string };

export type SummaryView = {
  // The log's entries drawn again, or a turn folded or unfolded: the rows are placed again.
  arrange(entries: readonly ChatEntry[], drawn: readonly DrawnEntry[]): void;
  // What the selection walks, in the screen's order.
  rows(): HTMLElement[];
  // Switches between the summary and the full transcript, keeping `anchor` where it was on screen, or
  // else the row at the top of the log. Answers what stands for `anchor` in the view switched to.
  toggle(anchor: HTMLElement | null, keepPlace: boolean): HTMLElement | null;
  // What stands for `row` among the rows on screen: itself, its stand-in, or null.
  standIn(row: HTMLElement | null): HTMLElement | null;
  // The turn under way since `started`, or none with null: its worked row says working and how long.
  working(started: number | null): void;
  // Unfolds the work of the turn under way, when it has done any.
  openWorking(): void;
  clear(): void;
};

// Remembered per screen, by its project and its place there; only the full view is written, so a
// screen never switched is in the summary view. `liveLine` is the last row while it shows
// (chat-live-line-view.ts). `rearranged` hears of a fold or unfold the view made itself, so a selection
// on a row it took off the screen moves to its stand-in.
export function createSummaryView(log: HTMLElement, storageKey: string, liveLine: HTMLElement, rearranged: () => void): SummaryView {
  const worked: Folds = { rows: new Map(), unfolded: new WeakSet(), className: WORKED };
  // Each unfolded turn's end row, by its key, kept while the turn is folded so a selection on it has
  // the worked row to stand in.
  const ends = new Map<ChatEntry, HTMLDetailsElement>();
  const gathered: Folds = { rows: new Map(), unfolded: new WeakSet(), className: `${WORKED} ${NOTICES}` };
  // Each folded entry's row, and each row's first drawn entry: what a selection moves to when its row
  // leaves the screen.
  let standIns = new Map<HTMLElement, HTMLElement>();
  let rows: HTMLElement[] = [];
  let last: { entries: readonly ChatEntry[]; drawn: readonly DrawnEntry[] } = { entries: [], drawn: [] };
  // The conversation's last turn, and when it started while it is still under way.
  let latest: Turn | null = null;
  let workingSince: number | null = null;
  log.classList.toggle(SUMMARY, localStorage.getItem(storageKey) !== 'full');

  const open = (turn: Turn): boolean => worked.unfolded.has(turnKey(turn));

  function foldRow(folds: Folds, key: ChatEntry): HTMLDetailsElement {
    const known = folds.rows.get(key);
    if (known) return known;
    const row = document.createElement('details');
    row.className = `chat-entry chat-event ${folds.className}`;
    row.append(document.createElement('summary'));
    row.addEventListener('toggle', () => fold(folds, key, row.open));
    folds.rows.set(key, row);
    return row;
  }

  function fold(folds: Folds, key: ChatEntry, open: boolean): void {
    if (open) folds.unfolded.add(key);
    else folds.unfolded.delete(key);
    arrange(last.entries, last.drawn);
    rearranged();
  }

  // Drawn open, so the unfold key and a click shut it as they shut the worked row. The worked row lands
  // where the end row was, so a long box folds with the reply under the eye, not a screen below.
  function endRow(key: ChatEntry): HTMLDetailsElement {
    const known = ends.get(key);
    if (known) return known;
    const row = document.createElement('details');
    row.className = `chat-entry chat-event ${WORK_END}`;
    const words = document.createElement('summary');
    words.textContent = 'fold the work';
    row.append(words);
    row.addEventListener('toggle', () => {
      const heading = worked.rows.get(key);
      if (row.open || !heading) return;
      const before = row.getBoundingClientRect().top;
      heading.open = false;
      fold(worked, key, false);
      log.scrollTop += heading.getBoundingClientRect().top - before;
    });
    ends.set(key, row);
    return row;
  }

  // The row's element with its words: a worked row's counts, or the notices' heading over a line each,
  // written again only when another notice joins the run.
  function foldedRow(row: Exclude<SummaryRow, { kind: 'entry' | 'end' }>): { element: HTMLDetailsElement; entries: ChatEntry[] } {
    if (row.kind === 'worked') {
      const element = foldRow(worked, turnKey(row.turn));
      element.querySelector('summary')?.replaceChildren(rowWords(row.turn));
      return { element, entries: row.turn.work };
    }
    const element = foldRow(gathered, row.notices[0]);
    if (element.dataset.count !== String(row.notices.length)) {
      element.dataset.count = String(row.notices.length);
      element.querySelector('summary')?.replaceChildren(noticesLine(row.notices), ...row.notices.map((notice) => {
        const each = document.createElement('span');
        each.textContent = noticeLine(notice.text);
        return each;
      }));
    }
    return { element, entries: row.notices };
  }

  const rowWords = (turn: Turn): string => workedLine(turn, turn === latest && workingSince !== null ? Date.now() - workingSince : null);

  function arrange(entries: readonly ChatEntry[], drawn: readonly DrawnEntry[]): void {
    last = { entries, drawn };
    const elements = new Map(drawn.map(({ entry, element }) => [entry, element]));
    const turns = turnsOf(entries, []).filter((item): item is Turn => item.kind === 'turn');
    latest = turns.at(-1) ?? null;
    const summary = summaryRows(drawn.map(({ entry }) => entry), turns, open, (first) => gathered.unfolded.has(first));
    const kept = new Set<HTMLElement>();
    const inBox = new Set<HTMLElement>();
    standIns = new Map();
    rows = [];
    for (const row of summary) {
      if (row.kind === 'entry') {
        const element = elements.get(row.entry) as HTMLElement;
        if (row.work) inBox.add(element);
        rows.push(element);
        continue;
      }
      if (row.kind === 'end') {
        const end = endRow(turnKey(row.turn));
        end.open = true;
        const lastWork = rows.at(-1) as HTMLElement;
        if (end.previousElementSibling !== lastWork) lastWork.after(end);
        kept.add(end);
        standIns.set(end, lastWork);
        rows.push(end);
        continue;
      }
      const { element, entries: under } = foldedRow(row);
      const members = under.flatMap((entry) => elements.get(entry) ?? []);
      element.open = row.open;
      if (element.nextElementSibling !== members[0]) log.insertBefore(element, members[0]);
      standIns.set(element, members[0]);
      for (const each of members) standIns.set(each, element);
      const end = row.kind === 'worked' ? ends.get(turnKey(row.turn)) : undefined;
      if (end) standIns.set(end, element);
      kept.add(element);
      rows.push(element);
    }
    const shown = new Set(rows);
    for (const { element } of drawn) {
      element.classList.toggle(FOLDED, !shown.has(element));
      element.classList.toggle(WORK, inBox.has(element));
    }
    for (const [key, end] of ends) {
      if (kept.has(end)) continue;
      end.remove();
      const heading = worked.rows.get(key);
      if (!heading || !kept.has(heading)) ends.delete(key);
    }
    for (const folds of [worked, gathered]) {
      for (const [key, element] of folds.rows) {
        if (kept.has(element)) continue;
        element.remove();
        folds.rows.delete(key);
      }
    }
  }

  const inSummary = (): boolean => log.classList.contains(SUMMARY);

  function topRow(): HTMLElement | null {
    const top = log.getBoundingClientRect().top;
    return current().find((element) => element.getBoundingClientRect().bottom > top) ?? null;
  }

  function current(): HTMLElement[] {
    return inSummary() ? [...rows, ...(liveLine.hidden ? [] : [liveLine])] : last.drawn.map(({ element }) => element);
  }

  const standIn = (row: HTMLElement | null): HTMLElement | null => standingFor(row, current(), standIns);

  return {
    arrange,
    rows: current,
    standIn,
    openWorking() {
      const row = latest && workingSince !== null ? worked.rows.get(turnKey(latest)) : undefined;
      if (row) row.open = true;
    },
    // Every paint asks; the row's words are written only when they changed.
    working(started) {
      workingSince = started;
      if (!latest) return;
      const words = rowWords(latest);
      const heading = worked.rows.get(turnKey(latest))?.querySelector('summary');
      if (heading && heading.textContent !== words) heading.textContent = words;
    },
    toggle(anchor, keepPlace) {
      const kept = anchor ?? topRow();
      const before = kept?.getBoundingClientRect().top ?? 0;
      const summary = !inSummary();
      log.classList.toggle(SUMMARY, summary);
      if (summary) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, 'full');
      const stand = standIn(kept);
      if (stand && keepPlace) log.scrollTop += stand.getBoundingClientRect().top - before;
      return anchor && stand;
    },
    clear() {
      for (const folds of [worked, gathered]) {
        for (const element of folds.rows.values()) element.remove();
        folds.rows.clear();
      }
      for (const end of ends.values()) end.remove();
      ends.clear();
      worked.unfolded.delete(OPENING_LESS);
      rows = [];
      standIns = new Map();
      last = { entries: [], drawn: [] };
      latest = null;
    },
  };
}
