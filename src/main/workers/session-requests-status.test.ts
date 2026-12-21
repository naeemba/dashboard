import { describe, expect, it } from 'vitest';
import { project, readyRequests } from './session-requests-fixture';

describe('sessionRequests statusOf', () => {
  // The drawer's session dots ask of any pane's agent, main's worker or one a person opened by hand.
  it('is idle for an agent opened with no prompt, until its first turn', () => {
    const { ports, agents } = project();
    const answer = readyRequests(ports);
    agents.add('2:1');
    expect(answer.statusOf('2:1')).toBe('idle');
  });

  it('says how any pane\'s agent stands, main\'s worker or not, and idle once it ends', async () => {
    const { ports, agents } = project();
    const turning = new Set<string>();
    ports.inTurn = (id) => turning.has(id);
    const answer = readyRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    agents.add('2:1');
    expect(answer.workers()).toEqual([]);
    expect(answer.statusOf('2:1')).toBe('idle');
    turning.add('2:1');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running'] });
    expect(answer.statusOf('2:1')).toBe('working');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'blocked'] });
    expect(answer.statusOf('2:1')).toBe('blocked');
    agents.delete('2:1');
    expect(answer.statusOf('2:1')).toBe('idle');
  });

  // An interrupted turn runs no Stop hook: the screen is the only word that it ended.
  it('is idle once the screen shows no turn after a running hook with no hook since', async () => {
    const { ports, agents } = project();
    const turning = new Set(['2:1']);
    ports.inTurn = (id) => turning.has(id);
    const answer = readyRequests(ports);
    agents.add('2:1');
    await answer({ directory: '/anywhere', args: ['notify', '2:1', 'running'] });
    expect(answer.statusOf('2:1')).toBe('working');
    turning.delete('2:1');
    expect(answer.statusOf('2:1')).toBe('idle');
  });
});
