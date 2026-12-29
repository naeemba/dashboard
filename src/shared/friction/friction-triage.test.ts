import { describe, expect, it } from 'vitest';
import { newColumn } from '../board/board';
import type { FrictionEntry } from './friction-entry';
import {
  entryId, groupedEntries, handledAt, handledByCard, linkedCard, seenAgain, parseTriageRecords, triageCounts, triageState, withHandled, withLink, type Triage,
} from './friction-triage';

const refusal = (time: string, project = '/work/dashboard'): FrictionEntry => ({
  time, level: 'warn', kind: 'heavy-run', text: 'Nothing ran', command: 'pnpm check', project,
});
const wish: FrictionEntry = { time: '2026-12-03T09:00:00.000Z', level: 'info', kind: 'feedback', text: 'a job log key' };

describe('an entry id', () => {
  it('is the same for the same kind and call, whatever else differs, and eight hex digits', () => {
    expect(entryId(refusal('2026-12-01T00:00:00Z'))).toBe(entryId(refusal('2026-12-04T00:00:00Z', '/work/shop')));
    expect(entryId(refusal('2026-12-01T00:00:00Z'))).toMatch(/^[0-9a-f]{8}$/);
    expect(entryId({ ...refusal('2026-12-01T00:00:00Z'), command: 'pnpm test' })).not.toBe(entryId(refusal('2026-12-01T00:00:00Z')));
    expect(entryId({ ...refusal('2026-12-01T00:00:00Z'), kind: 'board' })).not.toBe(entryId(refusal('2026-12-01T00:00:00Z')));
    // With no call, the words: two agents saying the same thing are one row.
    expect(entryId({ ...wish, time: '2026-12-04T00:00:00Z' })).toBe(entryId(wish));
  });
});

describe('groups', () => {
  it('puts repeats in one row at the newest one\'s time, newest row first', () => {
    const old = refusal('2026-12-01T00:00:00.000Z');
    const latest = refusal('2026-12-04T00:00:00.000Z');
    const groups = groupedEntries([old, wish, latest]);
    expect(groups.map((group) => [group.time, group.entries.length])).toEqual([[latest.time, 2], [wish.time, 1]]);
    expect(groups[0].latest).toBe(latest);
    expect(groups[0].entries).toEqual([latest, old]);
  });
});

describe('triage', () => {
  const id = entryId(wish);
  const [group] = groupedEntries([wish]);
  const linked = (column: string, finished = false): Triage => ({
    records: { [id]: { card: { id: 'c1', project: '/p' } } }, cards: { c1: { title: 'Fix', column, finished } },
  });

  it('reads new, linked, handled by a tick, and handled once its card is finished, whatever its column is called', () => {
    expect(triageState({ records: {}, cards: {} }, group)).toBe('new');
    expect(triageState(linked('Doing'), group)).toBe('linked');
    expect(triageState(linked('Shipped', true), group)).toBe('handled');
    expect(triageState({ records: { [id]: { handled: '2026-12-04T00:00:00Z' } }, cards: {} }, group)).toBe('handled');
    // A card no board has stays linked: it may be on a board not open here.
    expect(triageState({ records: { [id]: { card: { id: 'gone', project: '/p' } } }, cards: {} }, group)).toBe('linked');
    const [other] = groupedEntries([refusal('2026-12-01T00:00:00Z')]);
    expect(triageCounts([group, other], linked('Doing'))).toEqual({ new: 1, linked: 1, handled: 0 });
  });

  it('is new again when it happens after it was handled, counting the repeats since', () => {
    const before = refusal('2026-12-02T00:00:00.000Z');
    const [once] = groupedEntries([before]);
    const [again] = groupedEntries([before, refusal('2026-12-04T00:00:00.000Z'), refusal('2026-12-05T00:00:00.000Z')]);
    const ticked: Triage = { records: { [once.id]: { handled: '2026-12-03T00:00:00.000Z' } }, cards: {} };
    expect([triageState(ticked, once), seenAgain(ticked, once)]).toEqual(['handled', 0]);
    expect([triageState(ticked, again), seenAgain(ticked, again)]).toEqual(['new', 2]);
    // Its card moved to Done is the moment, the later of that and a tick.
    const done = (updatedAt?: string): Triage => ({
      records: { [once.id]: { card: { id: 'c1', project: '/p' }, handled: '2026-12-01T00:00:00.000Z' } },
      cards: { c1: { title: 'Fix', column: 'Done', finished: true, ...(updatedAt === undefined ? {} : { updatedAt }) } },
    });
    expect(handledAt(done('2026-12-04T12:00:00.000Z'), once.id)).toBe('2026-12-04T12:00:00.000Z');
    expect(seenAgain(done('2026-12-04T12:00:00.000Z'), again)).toBe(1);
    expect(handledAt(ticked, again.id)).toBe('2026-12-03T00:00:00.000Z');
    // A Done card with no time on it: handled, with no moment a repeat can come after.
    const undated: Triage = { records: { [once.id]: { card: { id: 'c1', project: '/p' } } }, cards: { c1: { title: 'Fix', column: 'Done', finished: true } } };
    expect(triageState(undated, again)).toBe('handled');
    expect(handledAt({ records: {}, cards: {} }, once.id)).toBeNull();
  });

  it('ticks a link without losing it, and drops a record left with nothing', () => {
    const card = { id: 'c1', project: '/p' };
    const ticked = withHandled(withLink({}, id, card), id, '2026-12-04T00:00:00Z');
    expect(ticked).toEqual({ [id]: { card, handled: '2026-12-04T00:00:00Z' } });
    expect(withHandled(ticked, id, null)).toEqual({ [id]: { card } });
    expect(withHandled(withHandled({}, id, '2026-12-04T00:00:00Z'), id, null)).toEqual({});
  });

  it('reads linked once a group ticked and seen again is linked: the link replaces the tick', () => {
    const [again] = groupedEntries([refusal('2026-12-04T00:00:00.000Z')]);
    const records = withLink({ [again.id]: { handled: '2026-12-03T00:00:00.000Z' } }, again.id, { id: 'c1', project: '/p' });
    expect(triageState({ records, cards: { c1: { title: 'Fix', column: 'Doing', finished: false } } }, again)).toBe('linked');
  });

  it('says H cannot untick a group its card in Done handles, tick or none', () => {
    expect(handledByCard(linked('Done', true), group)).toBe(true);
    const ticked = { ...linked('Done', true), records: { [id]: { card: { id: 'c1', project: '/p' }, handled: '2026-12-04T00:00:00Z' } } };
    expect(handledByCard(ticked, group)).toBe(true);
    expect(handledByCard(linked('Doing'), group)).toBe(false);
    expect(handledByCard({ records: { [id]: { handled: '2026-12-04T00:00:00Z' } }, cards: {} }, group)).toBe(false);
  });

  it('lets H untick a group its Done card stopped handling: seen again after Done, then ticked', () => {
    const [again] = groupedEntries([refusal('2026-12-04T12:00:00.000Z')]);
    const triage: Triage = {
      records: { [again.id]: { card: { id: 'c1', project: '/p' }, handled: '2026-12-04T13:00:00.000Z' } },
      cards: { c1: { title: 'Fix the guard', column: 'Done', finished: true, updatedAt: '2026-12-04T11:00:00.000Z' } },
    };
    expect(triageState(triage, again)).toBe('handled');
    expect(handledByCard(triage, again)).toBe(false);
  });

  it('reads the file back, leaving out what is not a record', () => {
    expect(parseTriageRecords('not json')).toEqual({});
    expect(parseTriageRecords('[1]')).toEqual({});
    expect(parseTriageRecords(JSON.stringify({ a: { card: { id: 'c', project: '/p' }, handled: 'then' }, b: 3, c: { card: { id: 1 } } })))
      .toEqual({ a: { card: { id: 'c', project: '/p' }, handled: 'then' }, c: {} });
  });

  it('finds a card, its column and whether that is a finished one on a board', () => {
    const board = { columns: [newColumn('Doing', [{ id: 'c1', title: 'Fix', notes: '', priority: 'medium' as const, parent: null, updatedAt: 'then' }])] };
    expect(linkedCard(board, 'c1')).toEqual({ title: 'Fix', column: 'Doing', finished: false, updatedAt: 'then' });
    expect(linkedCard({ columns: [newColumn('Shipped', [{ ...board.columns[0].cards[0], updatedAt: undefined }], { type: 'finished' })] }, 'c1')).toEqual({ title: 'Fix', column: 'Shipped', finished: true });
    expect(linkedCard(board, 'c2')).toBeUndefined();
    expect(linkedCard(null, 'c1')).toBeUndefined();
  });
});
