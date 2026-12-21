import { describe, expect, it } from 'vitest';
import { project, readyRequests } from './session-requests-fixture';

describe('sessionRequests statusOf', () => {
  // The drawer's session dots ask of any pane's agent, main's worker or one a person opened by hand.
  it('says how any pane\'s agent stands, main\'s worker or not, and idle once it ends', async () => {
    const { ports, agents } = project();
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    agents.add('2:1');
    expect(answer.workers()).toEqual([]);
    expect(answer.statusOf('2:1')).toBe('working');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'blocked'] });
    expect(answer.statusOf('2:1')).toBe('blocked');
    agents.delete('2:1');
    expect(answer.statusOf('2:1')).toBe('idle');
  });
});
