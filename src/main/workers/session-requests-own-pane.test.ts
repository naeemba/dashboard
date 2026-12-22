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
    const reply = await answer({ directory: '/work/api', args: ['notify', '3:1', 'blocked'], paneProject: '/work/api' });
    expect(reply.ok).toBe(true);
    expect(marked).toEqual(['2:1 blocked']);
  });
});

// web is open in slot 0 and api, inside it, in slot 2: a folder in api is in both, its pane is api's.
describe('a hook from a pane of a project nested in another', () => {
  it('marks the pane of the project it was spawned in, not of the one around it', async () => {
    const { ports, marked } = project({
      slotOf: (directory) => (directory.startsWith('/work/web') ? 0 : -1),
      slotOfProject: (projectPath) => ({ '/work/web': 0, '/work/web/packages/api': 2 })[projectPath] ?? -1,
      projectPath: (slot) => (slot === 2 ? '/work/web/packages/api' : slot === 0 ? '/work/web' : undefined),
    });
    const answer = sessionRequests(ports);
    await answer({ directory: '/work/web/packages/api', args: ['claim'] });
    const reply = await answer({ directory: '/work/web/packages/api', args: ['notify', '2:1', 'blocked'], paneProject: '/work/web/packages/api' });
    expect(reply.ok).toBe(true);
    expect(marked).toEqual(['2:1 blocked']);
  });
});
