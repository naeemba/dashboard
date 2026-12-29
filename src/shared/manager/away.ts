import { timeOf } from '../app/age';
import { allCards, type Board } from '../board/board';
import { ALL_CARDS, milestoneCounts } from '../board/milestones';
import { isRecord } from '../app/is-record';
import type { PullRequestShown } from '../board/pull-request-status';
import { isAlerting, takesAnswer, type ManagerRow } from './manager';
import { cardSubject, failedTarget, type Need } from './needs-you';

// The manager's "while you were away" line (manager-decision-6): what happened since the page was
// last on screen for more than five minutes, counted from what the app holds now.

// The page counts as on screen only while it is drawn with the window visible. The manager is drawn
// at least every half minute while it is in front, so a gap longer than this is the page having been
// left, and the run of draws before it was one look.
export const SHOWING_GAP_MS = 90_000;
// A look shorter than this was a glance: it does not move the mark.
export const LONG_LOOK_MS = 5 * 60_000;

// `mark` is where the line counts from, null until a look has been long enough. `shownAt` and `lastAt`
// are the look under way: when it began and when the page was last drawn in it.
export type Seen = { mark: number | null; shownAt: number | null; lastAt: number | null };

export const NEVER_SEEN: Seen = { mark: null, shownAt: null, lastAt: null };

// A draw of the page at `now`. A draw after the gap ends the look before it, which moves the mark to
// its last moment when it was long enough, and starts a new one. The mark never moves during a look,
// so the counts do not reset under someone reading them.
export function seenAt(seen: Seen, now: number): Seen {
  if (seen.shownAt !== null && seen.lastAt !== null && now - seen.lastAt <= SHOWING_GAP_MS) {
    return { ...seen, lastAt: now };
  }
  const longLook = seen.shownAt !== null && seen.lastAt !== null && seen.lastAt - seen.shownAt >= LONG_LOOK_MS;
  return { mark: longLook ? seen.lastAt : seen.mark, shownAt: now, lastAt: now };
}

// When a draw writes the look down: when a look starts, else once the page has been drawn for half a
// minute since the last write. A draw can come many times a second, and the mark only needs the look's
// end to within the half-minute the page is redrawn at.
export const STORE_EVERY_MS = 30_000;
export function shouldStore(before: Seen, after: Seen, storedAt: number): boolean {
  return after.shownAt !== before.shownAt || (after.lastAt ?? 0) - storedAt >= STORE_EVERY_MS;
}

// Stored as it is: a look the app quit in the middle of is ended by the first draw after the restart,
// which comes long after its last moment.
export function parseSeen(stored: string | null): Seen {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored ?? 'null');
  }
  catch {
    return NEVER_SEEN;
  }
  const time = (value: unknown) => (typeof value === 'number' ? value : null);
  if (!isRecord(parsed)) return NEVER_SEEN;
  const { mark, shownAt, lastAt } = parsed;
  return { mark: time(mark), shownAt: time(shownAt), lastAt: time(lastAt) };
}

// In the order the line says them.
export const AWAY_PARTS = ['merged', 'failed', 'asked', 'done'] as const;
export type AwayPart = typeof AWAY_PARTS[number];

export function awayPartText(part: AwayPart, count: number): string {
  if (part === 'merged') return `${count} merged`;
  if (part === 'failed') return `${count} CI failed`;
  if (part === 'asked') return `${count} asked`;
  return `${count} ${count === 1 ? 'card' : 'cards'} finished`;
}

// One thing that happened, and where Enter on it goes: the same targets a Needs you row has.
export type AwayEvent = Pick<Need, 'slot' | 'project' | 'projectPath' | 'subject' | 'target'> & { part: AwayPart; at: number };

export type AwayCount = { part: AwayPart; count: number };

function projectEvents(
  row: ManagerRow, board: Board | undefined, pulls: Readonly<Record<string, PullRequestShown>>, mark: number,
): AwayEvent[] {
  const base = { slot: row.slot, project: row.name, projectPath: row.path };
  // A pane still asking: one answered since is no longer known to have asked.
  const asked = row.panes.filter((pane) => isAlerting(pane) && takesAnswer(pane) && pane.lastPrintedAt >= mark)
    .map((pane): AwayEvent => ({ ...base, part: 'asked', subject: pane.name, at: pane.lastPrintedAt, target: { kind: 'pane', index: pane.index } }));
  const cards = board ? allCards(board) : [];
  // `turned`: a red found at the first sweep after a restart is old news, not something that happened.
  const failed = cards.flatMap((card): AwayEvent[] => {
    const pull = pulls[card.id];
    if (pull?.status !== 'failed' || pull.turned !== true || pull.since === undefined || pull.since < mark || pull.url === null) return [];
    return [{ ...base, part: 'failed', subject: cardSubject(card), at: pull.since, target: failedTarget(row, card.id, pull.url) }];
  });
  // A finished card's last change is its move there, unless it was edited or commented on after.
  const done = (board ? milestoneCounts(board, ALL_CARDS).done : []).flatMap((card): AwayEvent[] => {
    const at = timeOf(card.updatedAt);
    if (at === undefined || at < mark) return [];
    const event = { ...base, subject: cardSubject(card), at, target: { kind: 'card', cardId: card.id } } as const;
    return card.pullRequest === undefined ? [{ ...event, part: 'done' }] : [{ ...event, part: 'merged' }, { ...event, part: 'done' }];
  });
  return [...asked, ...failed, ...done];
}

// Everything since the mark, newest first.
export function awayEvents(
  rows: readonly ManagerRow[],
  boardOf: (projectPath: string) => Board | undefined,
  pullRequestsOf: (projectPath: string) => Readonly<Record<string, PullRequestShown>>,
  mark: number,
): AwayEvent[] {
  return rows.flatMap((row) => projectEvents(row, boardOf(row.path), pullRequestsOf(row.path), mark))
    .sort((first, second) => second.at - first.at);
}

// The parts with anything in them, in the line's order.
export function awayCounts(events: readonly AwayEvent[]): AwayCount[] {
  return AWAY_PARTS.map((part) => ({ part, count: events.filter((event) => event.part === part).length }))
    .filter(({ count }) => count > 0);
}

const pad = (value: number) => String(value).padStart(2, '0');
// Built once: a formatter negotiates its locale, and the line is drawn on every redraw.
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

// `While you were away (since 13:05)`, with the day in front when the mark is not today's.
export function awayHeading(mark: number, now: number): string {
  const date = new Date(mark);
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const today = new Date(now).toDateString() === date.toDateString();
  const day = today ? '' : `${DAY.format(date)} `;
  return `While you were away (since ${day}${time})`;
}

// What a walked line is called, so the highlight stays on it while the list around it moves.
export function awayEventKey(event: AwayEvent): string {
  const { target } = event;
  const id = target.kind === 'pane' ? `${target.index}` : target.kind === 'job' ? target.id : target.cardId;
  return `away:${event.part}:${event.projectPath}:${id}`;
}
