import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyRequests, project } from './session-requests-fixture';
import { REPORT_SETTLE_MS } from './stop-notices';

// The pane's finished mark follows the verdict main's stop notice is told on (panes-decision-9).
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('a worker\'s finished mark', () => {
  it('marks main\'s worker finished only on its notice\'s verdict, never on a stop paused on its own work', async () => {
    const { ports, marked } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer({ directory: '/work/api', args: ['run', '2:1', 'go'] });
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'] });
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(marked).toEqual(['2:1 running']);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    expect(marked).toEqual(['2:1 running']);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(marked).toEqual(['2:1 running', '2:1 reported']);
  });

  it('marks a worker no main dispatched finished on a stop that waits on nothing, never on a pause', async () => {
    const { ports, marked, open, agents } = project();
    open.push(1);
    agents.add('2:1');
    const answer = readyRequests(ports);
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'] });
    expect(marked).not.toContain('2:1 done');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'] });
    expect(marked).toContain('2:1 done');
  });
});
