import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { project, readyRequests } from './session-requests-fixture';
import { REPORT_SETTLE_MS } from './stop-notices';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

// What an agent of the runner's asks of the pool, and what it hears of the workers it started.
const asker = { session: 's1', place: 5 };
const AGENT_KEY = 1005;

describe('an agent of the runner\'s that starts a worker', () => {
  it('has its worker set up its own worktree, and hears of it in the main\'s place', async () => {
    const world = project({
      makeWorktree: async (_projectPath, _title, _from, leavesSetUp) => ({ worktreePath: '/work/api.worktrees/new', ...(leavesSetUp && { toSetUp: 'pnpm install --frozen-lockfile' }) }),
      agentHearing: () => AGENT_KEY,
    });
    const answer = readyRequests(world.ports);
    const reply = await answer({ directory: '/work/api', args: ['start', '--agent', '--worktree', 'fix the login'], asker });
    expect(reply.ok).toBe(true);
    expect(world.started).toMatchObject([{ as: 'agent', asker, directory: '/work/api.worktrees/new' }]);
    expect(world.started[0].prompt).toContain('Before you run anything of the project: `pnpm install --frozen-lockfile`');
    expect(answer.ended(world.started[0].id, 'it broke')).toBe(true);
    vi.advanceTimersByTime(REPORT_SETTLE_MS);
    expect(world.told.map((line) => Number.parseInt(line))).toEqual([AGENT_KEY]);
  });
});
