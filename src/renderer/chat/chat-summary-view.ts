import type { ChatEntry } from '../../shared/chat/chat-transcript';
import type { DrawnEntry } from './chat-entries';
import { turnsOf, type Turn } from './chat-turns';
import { OPENING_LESS, standingFor, summaryRows, turnKey, workedLine } from './chat-summary';

// The summary view laid over the drawn log (chat-summary.ts): the log's class picks the view, an entry
// of folded work is marked rather than taken out, and each turn's worked row is a <details> placed
// before its first piece of work, so the unfold key and a click open it as they open a tool call.

const SUMMARY = 'chat-summary';
const FOLDED = 'chat-folded-work';
const WORKED = 'chat-worked';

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
  clear(): void;
};

// Remembered per screen, by its project and its place there; only the full view is written, so a
// screen never switched is in the summary view.
export function createSummaryView(log: HTMLElement, storageKey: string): SummaryView {
  const unfolded = new WeakSet<ChatEntry>();
  const workedRows = new Map<ChatEntry, HTMLDetailsElement>();
  // Each folded entry's worked row, and each worked row's first drawn entry: what a selection moves to
  // when its row leaves the screen.
  let standIns = new Map<HTMLElement, HTMLElement>();
  let rows: HTMLElement[] = [];
  let last: { entries: readonly ChatEntry[]; drawn: readonly DrawnEntry[] } = { entries: [], drawn: [] };
  log.classList.toggle(SUMMARY, localStorage.getItem(storageKey) !== 'full');

  const open = (turn: Turn): boolean => unfolded.has(turnKey(turn));

  function workedRow(key: ChatEntry): HTMLDetailsElement {
    const known = workedRows.get(key);
    if (known) return known;
    const row = document.createElement('details');
    row.className = `chat-entry chat-event ${WORKED}`;
    row.append(document.createElement('summary'));
    row.addEventListener('toggle', () => {
      if (row.open) unfolded.add(key);
      else unfolded.delete(key);
      arrange(last.entries, last.drawn);
    });
    workedRows.set(key, row);
    return row;
  }

  function arrange(entries: readonly ChatEntry[], drawn: readonly DrawnEntry[]): void {
    last = { entries, drawn };
    const elements = new Map(drawn.map(({ entry, element }) => [entry, element]));
    const turns = turnsOf(entries, []).filter((item): item is Turn => item.kind === 'turn');
    const summary = summaryRows(drawn.map(({ entry }) => entry), turns, open);
    const kept = new Set<HTMLElement>();
    standIns = new Map();
    rows = summary.map((row) => {
      if (row.kind === 'entry') return elements.get(row.entry) as HTMLElement;
      const work = row.turn.work.flatMap((entry) => elements.get(entry) ?? []);
      const element = workedRow(turnKey(row.turn));
      element.open = row.open;
      const line = element.querySelector('summary');
      if (line) line.textContent = workedLine(row.turn);
      if (element.nextElementSibling !== work[0]) log.insertBefore(element, work[0]);
      standIns.set(element, work[0]);
      for (const each of work) standIns.set(each, element);
      kept.add(element);
      return element;
    });
    const shown = new Set(rows);
    for (const { element } of drawn) element.classList.toggle(FOLDED, !shown.has(element));
    for (const [key, element] of workedRows) {
      if (kept.has(element)) continue;
      element.remove();
      workedRows.delete(key);
    }
  }

  const inSummary = (): boolean => log.classList.contains(SUMMARY);

  function topRow(): HTMLElement | null {
    const top = log.getBoundingClientRect().top;
    return current().find((element) => element.getBoundingClientRect().bottom > top) ?? null;
  }

  function current(): HTMLElement[] {
    return inSummary() ? rows : last.drawn.map(({ element }) => element);
  }

  const standIn = (row: HTMLElement | null): HTMLElement | null => standingFor(row, current(), standIns);

  return {
    arrange,
    rows: current,
    standIn,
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
      for (const element of workedRows.values()) element.remove();
      workedRows.clear();
      unfolded.delete(OPENING_LESS);
      rows = [];
      standIns = new Map();
      last = { entries: [], drawn: [] };
    },
  };
}
