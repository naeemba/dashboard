import { describe, expect, it } from 'vitest';
import type { Need } from './needs-you';
import { applySnoozes, parseSnoozes, SNOOZE_MS, storedSnoozes, withSnoozed } from './snooze';

const NOW = Date.parse('2026-12-21T12:00:00Z');

const need = (since: number, cardId = 'a'): Need => ({
  kind: 'failed', slot: 0, project: 'api', projectPath: '/api', subject: `#1 Card ${cardId}`, since,
  target: { kind: 'pull-request', cardId, url: 'https://example.com/1', pane: null },
});

describe('applySnoozes', () => {
  it('hides a snoozed need while its state holds and the hour is not up', () => {
    const snoozes = withSnoozed({}, need(100), NOW);
    const result = applySnoozes(snoozes, [need(100), need(100, 'b')], NOW + SNOOZE_MS - 1);
    expect(result.shown.map((shown) => shown.target)).toEqual([need(100, 'b').target]);
    expect(result.hidden).toBe(1);
  });

  it('wakes it once the hour is up, and forgets the snooze', () => {
    const result = applySnoozes(withSnoozed({}, need(100), NOW), [need(100)], NOW + SNOOZE_MS);
    expect(result.shown).toHaveLength(1);
    expect(result.snoozes).toEqual({});
  });

  it('wakes it the moment its state changes', () => {
    const result = applySnoozes(withSnoozed({}, need(100), NOW), [need(200)], NOW + 1);
    expect(result.shown).toHaveLength(1);
    expect(result.hidden).toBe(0);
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
});

describe('parseSnoozes', () => {
  it('reads nothing from a missing or broken value', () => {
    expect(parseSnoozes(null)).toEqual({});
    expect(parseSnoozes('not json')).toEqual({});
    expect(parseSnoozes('{"a": "soon", "b": 5}')).toEqual({ b: { since: null, until: 5 } });
  });
});
