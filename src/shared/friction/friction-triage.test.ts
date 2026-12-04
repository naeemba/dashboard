import { describe, expect, it } from 'vitest';
import type { FrictionEntry } from './friction-entry';
import {
  entryId, groupedEntries, isTriageState, linkedCard, parseTriageRecords, triageCounts, triageState, withHandled, withLink, type Triage,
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
  const linked = (column: string): Triage => ({ records: { [id]: { card: { id: 'c1', project: '/p' } } }, cards: { c1: { title: 'Fix', column } } });

  it('reads new, linked, handled by a tick, and handled once its card is Done', () => {
    expect(triageState({ records: {}, cards: {} }, id)).toBe('new');
    expect(triageState(linked('Doing'), id)).toBe('linked');
    expect(triageState(linked('done'), id)).toBe('handled');
    expect(triageState({ records: { [id]: { handled: '2026-12-04T00:00:00Z' } }, cards: {} }, id)).toBe('handled');
    // A card no board has stays linked: it may be on a board not open here.
    expect(triageState({ records: { [id]: { card: { id: 'gone', project: '/p' } } }, cards: {} }, id)).toBe('linked');
    expect(triageCounts([id, 'other'], linked('Doing'))).toEqual({ new: 1, linked: 1, handled: 0 });
    expect([isTriageState('new'), isTriageState('done')]).toEqual([true, false]);
  });

  it('links and ticks without losing the other, and drops a record left with nothing', () => {
    const card = { id: 'c1', project: '/p' };
    const ticked = withHandled(withLink({}, id, card), id, '2026-12-04T00:00:00Z');
    expect(ticked).toEqual({ [id]: { card, handled: '2026-12-04T00:00:00Z' } });
    expect(withHandled(ticked, id, null)).toEqual({ [id]: { card } });
    expect(withHandled(withHandled({}, id, '2026-12-04T00:00:00Z'), id, null)).toEqual({});
  });

  it('reads the file back, leaving out what is not a record', () => {
    expect(parseTriageRecords('not json')).toEqual({});
    expect(parseTriageRecords('[1]')).toEqual({});
    expect(parseTriageRecords(JSON.stringify({ a: { card: { id: 'c', project: '/p' }, handled: 'then' }, b: 3, c: { card: { id: 1 } } })))
      .toEqual({ a: { card: { id: 'c', project: '/p' }, handled: 'then' }, c: {} });
  });

  it('finds a card and its column on a board', () => {
    const board = { columns: [{ name: 'Doing', cards: [{ id: 'c1', title: 'Fix', notes: '', priority: 'medium' as const, parent: null }] }] };
    expect(linkedCard(board, 'c1')).toEqual({ title: 'Fix', column: 'Doing' });
    expect(linkedCard(board, 'c2')).toBeUndefined();
    expect(linkedCard(null, 'c1')).toBeUndefined();
  });
});
