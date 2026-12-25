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

  it('has a card worked on that has no worktree yet, in one made for it', async () => {
    const world = project();
    const answer = readyRequests(world.ports);
    const start = (...words: string[]) => answer({ directory: '/work/api', args: ['start', ...words, 'fix it'], asker });
    expect(await start('--agent', '--card', 'card-7')).toMatchObject({ ok: true });
    expect(world.started).toMatchObject([{ as: 'agent', cardId: 'card-7', directory: '/work/api.worktrees/card-7', prompt: expect.stringContaining('`pnpm install`') as string }]);
    expect(await start('--agent', '--card', 'card-9')).toEqual({ ok: false, output: 'card card-9 is not on the board' });
    expect((await answer({ directory: '/work/api', args: ['start', '--card', 'card-8', 'fix it'] })).output).toContain('moving it to Ship makes one');
  });

  // Refused before anything is made: a worktree for another kind is set up with the person's full rights.
  it('starts no other kind of worker, and hands its name on from run too', async () => {
    const made: string[] = [];
    const world = project({ makeWorktree: async (_projectPath, title) => { made.push(title); return { worktreePath: '/work/api.worktrees/new' }; } });
    const answer = readyRequests(world.ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    for (const words of [['start', '--worktree', 'go'], ['run', '2:1', '--worktree', '--screen', 'go']]) {
      expect(await answer({ directory: '/work/api', args: words, asker })).toEqual({ ok: false, output: 'an agent in the sandbox starts only agents in the sandbox' });
    }
    expect([made, world.started]).toEqual([[], []]);
    expect(await answer({ directory: '/work/api', args: ['run', '2:1', '--agent', 'go'], asker })).toMatchObject({ ok: true });
    expect(world.started).toMatchObject([{ as: 'agent', asker }]);
  });
});
