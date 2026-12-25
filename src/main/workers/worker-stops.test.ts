import { describe, expect, it, vi } from 'vitest';
import { paneFromId } from '../../shared/panes/terminals';
import { testState } from '../testing/kept-state';
import { workerStops } from './worker-stops';

const PAUSED = { background: 1, scheduled: 0, tasks: ['pnpm test'] };
const paneAt = (id: string) => ({ projectPath: `/work/${paneFromId(id).slot}`, index: paneFromId(id).index });

describe('workerStops', () => {
  it('hands the next run each stop once, by project and number, without the jobs, which are counted again', () => {
    const kept = testState().value('worker-stops');
    const before = workerStops(kept, paneAt);
    before.set('1:2', { state: 'done', waiting: { background: 2, scheduled: 0 }, left: PAUSED, since: 5, byUser: true });
    before.set('1:3', { state: 'done', since: 5, byUser: false });
    before.set('2:2', { state: 'blocked', since: 5, byUser: false });
    before.delete('1:3');
    const after = workerStops(kept, paneAt);
    expect(after.has('1:2')).toBe(false);
    expect([...after.takeSaved('/work/1')]).toEqual([[2, { projectPath: '/work/1', index: 2, state: 'done', left: PAUSED, since: 5, byUser: true }]]);
    expect(after.takeSaved('/work/1').size).toBe(0);
    // The project not opened in this run keeps its own for the next.
    expect([...workerStops(kept, paneAt).takeSaved('/work/2').keys()]).toEqual([2]);
    expect(workerStops(kept, paneAt).takeSaved('/work/1').size).toBe(0);
  });

  it('keeps whose turn a worker at work is on, written once for each turn, and says no stop of it', () => {
    const kept = testState().value('worker-stops');
    const write = vi.spyOn(kept, 'write');
    const before = workerStops(kept, paneAt);
    for (const byUser of [false, false, true, true]) before.began('1:2', byUser);
    expect(write).toHaveBeenCalledTimes(2);
    expect([before.has('1:2'), before.get('1:2')]).toEqual([false, undefined]);
    expect(workerStops(kept, paneAt).takeSaved('/work/1').get(2)).toMatchObject({ state: 'running', byUser: true });
    before.delete('1:2');
    expect(workerStops(kept, paneAt).takeSaved('/work/1').size).toBe(0);
  });

  it('reads nothing saved, or not its own, as no stop', () => {
    const kept = testState().value('worker-stops');
    expect(workerStops(kept, paneAt).takeSaved('/work/1').size).toBe(0);
    const stop = { projectPath: '/work/1', index: 2, state: 'done', since: 5, byUser: false };
    for (const wrong of [{ not: 'a list' }, [7], [{ ...stop, state: 'gone' }], [{ ...stop, left: { background: 'one' } }], [{ ...stop, left: { ...PAUSED, tasks: [1] } }]]) {
      kept.write(wrong);
      expect(workerStops(kept, paneAt).takeSaved('/work/1').size).toBe(0);
    }
  });
});
