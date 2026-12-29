import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../board/board';
import type { PullRequestShown } from '../board/pull-request-status';
import type { ManagerRow, PaneSummary } from './manager';
import { NO_TOTALS } from '../usage/usage';
import {
  LONG_LOOK_MS, NEVER_SEEN, SHOWING_GAP_MS, STORE_EVERY_MS, awayCounts, awayEvents, awayHeading, awayPartText, parseSeen,
  seenAt, shouldStore,
} from './away';

const MINUTE = 60_000;
const START = new Date(2026, 11, 22, 13, 0).getTime();

// The page drawn every half minute from `from` for `minutes`.
function look(seen: typeof NEVER_SEEN, from: number, minutes: number) {
  let next = seen;
  for (let at = from; at <= from + minutes * MINUTE; at += 30_000) next = seenAt(next, at);
  return next;
}

describe('seenAt', () => {
  it('moves the mark to the end of a look of five minutes or more, once the page is next drawn', () => {
    const looked = look(NEVER_SEEN, START, 6);
    expect(looked.mark).toBeNull();
    expect(seenAt(looked, START + 60 * MINUTE).mark).toBe(START + 6 * MINUTE);
  });

  it('leaves the mark where it was after a glance', () => {
    const long = seenAt(look(NEVER_SEEN, START, 10), START + 30 * MINUTE);
    const glanced = seenAt(look(long, START + 30 * MINUTE, 2), START + 60 * MINUTE);
    expect(glanced.mark).toBe(START + 10 * MINUTE);
  });

  it('keeps one look across draws closer together than the gap, and ends it after a longer one', () => {
    const first = look(NEVER_SEEN, START, 4);
    const after = seenAt(first, START + 4 * MINUTE + SHOWING_GAP_MS);
    expect(after.shownAt).toBe(START);
    const left = seenAt(after, START + 4 * MINUTE + 3 * SHOWING_GAP_MS);
    expect(left.shownAt).toBe(START + 4 * MINUTE + 3 * SHOWING_GAP_MS);
    expect(left.mark).toBe(START + 4 * MINUTE + SHOWING_GAP_MS);
  });

  it('moves the mark after a look of exactly the long look, and not one draw shorter', () => {
    const later = START + 60 * MINUTE;
    expect(seenAt(look(NEVER_SEEN, START, LONG_LOOK_MS / MINUTE), later).mark).toBe(START + LONG_LOOK_MS);
    expect(seenAt(look(NEVER_SEEN, START, LONG_LOOK_MS / MINUTE - 0.5), later).mark).toBeNull();
  });

  it('ends a look the app quit in, from what was stored', () => {
    const stored = JSON.stringify(look(NEVER_SEEN, START, 8));
    expect(seenAt(parseSeen(stored), START + 120 * MINUTE).mark).toBe(START + 8 * MINUTE);
  });

  it('reads anything that is not a stored mark as never seen', () => {
    expect(parseSeen(null)).toEqual(NEVER_SEEN);
    expect(parseSeen('{oops')).toEqual(NEVER_SEEN);
    expect(parseSeen('{"mark":"soon"}')).toEqual(NEVER_SEEN);
  });
});

const pane = (index: number, state: PaneSummary['state'], lastPrintedAt: number): PaneSummary => ({
  index, name: `terminal ${index + 1}`, state, answers: 'character', lastPrintedAt, silentSince: null, worker: null,
  tokens: 0, memory: undefined, tail: () => [],
});
const card = (id: string, minutes: number, pullRequest?: number): Card => ({
  id, title: `Card ${id}`, notes: '', priority: 'medium', parent: null,
  updatedAt: new Date(START + minutes * MINUTE).toISOString(), pullRequest,
});
const row = (panes: PaneSummary[]): ManagerRow => ({ slot: 1, name: 'api', path: '/api', panes, tokens: NO_TOTALS, worktrees: [] });
const board: Board = {
  columns: [
    newColumn('Doing', [card('red', 0, 7), card('old-red', 0, 8)]),
    newColumn('Done', [card('landed', 20, 5), card('closed', 30), card('before', -20, 4)]),
  ],
};
const pulls: Record<string, PullRequestShown> = {
  red: { status: 'failed', url: 'https://example.test/7', since: START + 25 * MINUTE, turned: true },
  // Red when the app started: found at the first sweep, so not news.
  'old-red': { status: 'failed', url: 'https://example.test/8', since: START + 25 * MINUTE, turned: false },
};

describe('shouldStore', () => {
  const looking = { mark: null, shownAt: START, lastAt: START };

  it('writes the look down when one starts', () => {
    expect(shouldStore(NEVER_SEEN, looking, 0)).toBe(true);
  });

  it('writes it again only once half a minute has passed since the last write', () => {
    const at = (lastAt: number) => ({ ...looking, lastAt });
    expect(shouldStore(looking, at(START + STORE_EVERY_MS - 1), START)).toBe(false);
    expect(shouldStore(looking, at(START + STORE_EVERY_MS), START)).toBe(true);
  });
});

describe('awayEvents', () => {
  const events = awayEvents(
    [row([pane(0, 'waiting', START + 40 * MINUTE), pane(1, 'waiting', START - MINUTE), pane(2, 'quiet', START + 40 * MINUTE)])],
    () => board, () => pulls, START,
  );

  it('counts what happened since the mark, a merged card both merged and Done', () => {
    expect(awayCounts(events)).toEqual([
      { part: 'merged', count: 1 }, { part: 'failed', count: 1 }, { part: 'asked', count: 1 }, { part: 'done', count: 2 },
    ]);
  });

  it('lists them newest first, each with where Enter goes', () => {
    expect(events.map((event) => [event.part, event.subject])).toEqual([
      ['asked', 'terminal 1'], ['done', 'Card closed'], ['failed', '#7 Card red'], ['merged', '#5 Card landed'], ['done', '#5 Card landed'],
    ]);
    expect(events[0].target).toEqual({ kind: 'pane', index: 0 });
    expect(events[2].target).toEqual({ kind: 'pull-request', cardId: 'red', url: 'https://example.test/7', pane: null });
    expect(events[3].target).toEqual({ kind: 'card', cardId: 'landed' });
  });

  it('sends a CI failed event to the pane working its card, as Needs you does', () => {
    const working = {
      ...row([]),
      worktrees: [{ cardId: 'red', pane: 3 } as ManagerRow['worktrees'][number]],
    };
    const failed = awayEvents([working], () => board, () => pulls, START).find((event) => event.part === 'failed');
    expect(failed?.target).toEqual({ kind: 'pull-request', cardId: 'red', url: 'https://example.test/7', pane: 3 });
  });

  it('counts a card in a finished column of any name as done', () => {
    const shipped = { columns: [newColumn('Shipped', [card('landed', 20)], { type: 'finished' })] };
    expect(awayCounts(awayEvents([row([])], () => shipped, () => ({}), START))).toEqual([{ part: 'done', count: 1 }]);
  });

  it('leaves a part with nothing in it off the line', () => {
    expect(awayCounts(awayEvents([row([])], () => undefined, () => ({}), START))).toEqual([]);
  });
});

describe('the words', () => {
  it('says each part the way the line reads', () => {
    expect(['merged', 'failed', 'asked'].map((part) => awayPartText(part as 'merged', 3))).toEqual(['3 merged', '3 CI failed', '3 asked']);
    expect([awayPartText('done', 1), awayPartText('done', 4)]).toEqual(['1 card finished', '4 cards finished']);
  });

  it('names the time of the mark, and its day when that was not today', () => {
    expect(awayHeading(START + 5 * MINUTE, START + 60 * MINUTE)).toBe('While you were away (since 13:05)');
    expect(awayHeading(START - 24 * 60 * MINUTE, START)).toBe('While you were away (since 21 Dec 13:00)');
  });
});
