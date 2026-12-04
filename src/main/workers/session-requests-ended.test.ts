import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyRequests, project, rowOf } from './session-requests-fixture';
import { doneReport } from '../../shared/workers/done-report';
import { REPORT_SETTLE_MS, STOP_GRACE_MS } from './stop-notices';

// A worker's Claude ending with no Stop hook (sessionRequests' `ended`): told to main only while at work.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const stayStopped = () => vi.advanceTimersByTime(STOP_GRACE_MS);

describe('sessionRequests ended', () => {
  // A Claude killed for memory runs no Stop hook and leaves nothing to wait on: main hears it at once,
  // with why, and a later turn of the same worker says nothing of it.
  it("tells main within the settle that a worker's Claude ended on its own, and why", async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    expect(answer.ended('2:1', 'out of memory: the kernel killed processes in its scope (agent-api-1-k4f2.scope) at its memory cap')).toBe(true);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'), false, undefined, 'out of memory: the kernel killed processes in its scope (agent-api-1-k4f2.scope) at its memory cap')}`]);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    expect(told.at(-1)).toBe(`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'))}`);
  });

  // With OOMPolicy=continue the kill is usually a tsc the worker carries on past: its Claude exiting
  // after its stop, a /exit typed in the pane, is not told to main as a death from memory.
  it("says nothing of a worker's Claude ending once its stop was heard", async () => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done'] });
    stayStopped();
    const heard = told.length;
    expect(answer.ended('2:1', 'out of memory: the kernel killed processes in its scope (agent-api-1-k4f2.scope) at its memory cap')).toBe(false);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told).toHaveLength(heard);
  });

  // A permission box or a stop that waits on a background job is still at work: main waits on it.
  it.each([
    ['blocked', ['blocked']],
    ['paused', ['done', '--background', '1', '--scheduled', '0']],
  ])("tells main of a %s worker's Claude ending", async (_, said) => {
    const { ports, told } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', ...said] });
    stayStopped();
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    const heard = told.length;
    expect(answer.ended('2:1', 'out of memory')).toBe(true);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(told.slice(heard)).toEqual([`2 ${doneReport('api-terminal-2', '2:1', rowOf('2:1'), false, undefined, 'out of memory')}`]);
  });
});
