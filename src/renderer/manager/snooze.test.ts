import { describe, expect, it } from 'vitest';
import type { Need } from '../../shared/manager/needs-you';
import { applySnoozes, parseSnoozes, SNOOZE_MS, snoozesAtLaunch, storedSnoozes, withSnoozed } from './snooze';

const NOW = Date.parse('2026-12-21T12:00:00Z');

const need = (since: number, cardId = 'a', slot = 0): Need => ({
  kind: 'failed', slot, project: 'api', projectPath: '/api', subject: `#1 Card ${cardId}`, since,
  target: { kind: 'pull-request', cardId, url: 'https://example.com/1', pane: null },
});

describe('applySnoozes', () => {
  it('hides a snoozed need while its state holds and the hour is not up', () => {
    const snoozes = withSnoozed({}, need(100), NOW);
    const result = applySnoozes(snoozes, [need(100), need(100, 'b')], NOW + SNOOZE_MS - 1);
    expect(result.shown.map((shown) => shown.target)).toEqual([need(100, 'b').target]);
  });

  it('wakes it once the hour is up, and forgets the snooze', () => {
    const result = applySnoozes(withSnoozed({}, need(100), NOW), [need(100)], NOW + SNOOZE_MS);
    expect(result.shown).toHaveLength(1);
    expect(result.snoozes).toEqual({});
  });

  it('wakes it the moment its state changes', () => {
    const result = applySnoozes(withSnoozed({}, need(100), NOW), [need(200)], NOW + 1);
    expect(result.shown).toHaveLength(1);
    expect(result.snoozes).toEqual({});
  });

  it('keeps a snooze whose need is not listed yet, until its hour is up', () => {
    const snoozes = withSnoozed({}, need(100), NOW);
    expect(applySnoozes(snoozes, [], NOW + 1).snoozes).toEqual(snoozes);
    expect(applySnoozes(snoozes, [], NOW + SNOOZE_MS).snoozes).toEqual({});
  });

  it('measures a change after a restart from what the first list shows', () => {
    const restored = parseSnoozes(storedSnoozes(withSnoozed({}, need(100), NOW)));
    const first = applySnoozes(restored, [need(500)], NOW + 1);
    expect(first.shown).toEqual([]);
    expect(applySnoozes(first.snoozes, [need(500)], NOW + 2).shown).toEqual([]);
    expect(applySnoozes(first.snoozes, [need(600)], NOW + 3).shown).toHaveLength(1);
  });

  it('finds a restored snooze when its project has moved to another slot', () => {
    const restored = parseSnoozes(storedSnoozes(withSnoozed({}, need(100, 'a', 2), NOW)));
    expect(applySnoozes(restored, [need(500, 'a', 1)], NOW + 1).shown).toEqual([]);
  });

  it('keeps a pane snooze for this run only', () => {
    const pane: Need = { ...need(100), kind: 'asking', target: { kind: 'pane', index: 1 } };
    const snoozes = withSnoozed({}, pane, NOW);
    expect(applySnoozes(snoozes, [pane], NOW + 1).shown).toEqual([]);
    expect(parseSnoozes(storedSnoozes(snoozes))).toEqual({});
  });
});

describe('parseSnoozes', () => {
  it('reads nothing from a missing or broken value', () => {
    expect(parseSnoozes(null)).toEqual({});
    expect(parseSnoozes([5])).toEqual({});
    expect(parseSnoozes({ a: 'soon', b: 5 })).toEqual({ b: { since: null, until: 5 } });
  });
});

describe('snoozesAtLaunch', () => {
  it('takes what 2.x left in the window\'s storage only while the records hold none', () => {
    expect(snoozesAtLaunch(undefined, '{"card:a": 5}')).toEqual({ 'card:a': { since: null, until: 5 } });
    expect(snoozesAtLaunch({ 'card:b': 6 }, '{"card:a": 5}')).toEqual({ 'card:b': { since: null, until: 6 } });
    // Every one woken since: 2.x's do not come back.
    expect(snoozesAtLaunch({}, '{"card:a": 5}')).toEqual({});
  });

  it('starts with none when the storage is empty or damaged', () => {
    expect(snoozesAtLaunch(undefined, null)).toEqual({});
    expect(snoozesAtLaunch(undefined, 'not json')).toEqual({});
  });
});
