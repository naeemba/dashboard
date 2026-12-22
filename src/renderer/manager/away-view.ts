import { paneAge, type ManagerLine, type ManagerRow } from '../../shared/manager/manager';
import {
  awayCounts, awayEvents, awayHeading, awayPartText, parseSeen, seenAt, type AwayPart,
} from '../../shared/manager/away';
import type { ManagerReads } from './manager-reads';

// The "while you were away" line under the projects (manager-decision-6). Its parts and the events of
// the one opened are lines of the manager's one list, so the arrows walk them like any other row;
// this file holds the mark, the open part and their elements, manager-view.ts the walking.

type AwayLine = Extract<ManagerLine, { kind: 'away' | 'away-event' }>;

export type Away = {
  element: HTMLElement;
  // A draw of the page, which is what "on screen" is measured by: a hidden window draws nothing seen.
  // True when it moved the mark, which changes every count on the line.
  noteSeen(): boolean;
  lines(rows: readonly ManagerRow[]): ManagerLine[];
  toggle(part: AwayPart): void;
  lineElement(line: AwayLine): HTMLElement;
  // The elements of the away lines, in their order: the parts go on the line, the events under it.
  // `shown` is false while no project is open.
  draw(items: readonly HTMLElement[], lines: readonly ManagerLine[], shown: boolean): void;
};

// The window's own storage, which outlives a restart, as the snoozes are kept.
const SEEN_KEY = 'manager-last-seen';

export function isAwayLine(line: ManagerLine): line is AwayLine {
  return line.kind === 'away' || line.kind === 'away-event';
}

export function createAway(reads: ManagerReads): Away {
  const element = document.createElement('section');
  element.className = 'manager-panel manager-away';
  const line = document.createElement('div');
  line.className = 'manager-away-line';
  const events = document.createElement('ul');
  events.className = 'manager-list manager-away-events';
  element.append(line, events);
  let seen = parseSeen(localStorage.getItem(SEEN_KEY));
  let open: AwayPart | null = null;
  // When the look was last written down: a draw can come many times a second, and the mark only needs
  // the look's end to within the half-minute the page is redrawn at.
  let storedAt = 0;

  return {
    element,
    noteSeen() {
      if (document.visibilityState !== 'visible') return false;
      const before = seen;
      seen = seenAt(seen, Date.now());
      if (seen.shownAt !== before.shownAt || (seen.lastAt ?? 0) - storedAt >= 30_000) {
        storedAt = seen.lastAt ?? 0;
        localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
      }
      return seen.mark !== before.mark;
    },
    lines(rows) {
      if (seen.mark === null) return [];
      const all = awayEvents(rows, reads.boardOf, reads.pullRequestsOf, seen.mark);
      const counts = awayCounts(all);
      if (!counts.some(({ part }) => part === open)) open = null;
      return [
        ...counts.map(({ part, count }): ManagerLine => ({ kind: 'away', part, count, open: part === open })),
        ...all.filter((event) => event.part === open).map((event): ManagerLine => ({ kind: 'away-event', event })),
      ];
    },
    toggle(part) {
      open = open === part ? null : part;
    },
    lineElement(away) {
      if (away.kind === 'away') {
        const part = document.createElement('span');
        part.className = 'manager-away-part';
        part.classList.toggle('open', away.open);
        part.textContent = awayPartText(away.part, away.count);
        return part;
      }
      const item = document.createElement('li');
      item.className = 'manager-away-event';
      const cells: [string, string][] = [
        ['manager-need-subject', away.event.subject],
        ['manager-need-project', away.event.project],
        ['manager-age', paneAge(away.event.at)],
      ];
      item.append(...cells.map(([className, text]) => {
        const cell = document.createElement('span');
        cell.className = className;
        cell.textContent = text;
        return cell;
      }));
      return item;
    },
    draw(items, lines, shown) {
      element.hidden = seen.mark === null || !shown;
      if (seen.mark === null) return;
      const heading = document.createElement('span');
      heading.className = 'manager-away-heading';
      heading.textContent = `${awayHeading(seen.mark, Date.now())}:${lines.length === 0 ? ' nothing new' : ''}`;
      line.replaceChildren(heading, ...items.filter((_, index) => lines[index].kind === 'away'));
      events.replaceChildren(...items.filter((_, index) => lines[index].kind === 'away-event'));
    },
  };
}
