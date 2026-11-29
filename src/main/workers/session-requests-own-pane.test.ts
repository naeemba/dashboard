import { describe, expect, it } from 'vitest';
import { sessionRequests } from './session-requests';
import { project } from './session-requests-fixture';

// api is slot 2 now; its worker's shell, kept through a restart, was spawned as 3:1 when a project
// before it was still open. The fake has 3:1 open as well, as the next project's pane would be.
describe('a hook from a shell kept through a restart that moved its page', () => {
  it('marks its own pane, not the one its spawn-time id names now', async () => {
    const { ports, marked } = project();
    const answer = sessionRequests(ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    const reply = await answer({ directory: '/work/api', args: ['notify', '3:1', 'done'], paneProject: '/work/api' });
    expect(reply.ok).toBe(true);
    expect(marked).toEqual(['2:1 done']);
  });
});
