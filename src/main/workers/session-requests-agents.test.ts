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

  // Its push to the base is refused, so main would wait for a commit that cannot come.
  it('has its worker name its branch and leave the base to main, who is told so', async () => {
    const world = project();
    const answer = readyRequests(world.ports);
    const start = (task: string) => answer({ directory: '/work/api', args: ['start', '--agent', '--worktree', task], asker });
    await start('dedupe the feed');
    const handOver = 'Leave the project\'s base branch to main: when you commit, tell main your branch and its last commit.';
    expect((await start('fix the avatar')).output).toContain('(dedupe the feed); told to leave the base to you and name its branch and last commit)');
    expect(world.started.map(({ prompt }) => prompt)).toEqual([
      expect.stringContaining(`dedupe the feed\n\n${handOver}`),
      expect.stringMatching(/^fix the avatar\n\nOthers in worktrees of this project: .*\(dedupe the feed\)\. Leave the project's base/),
    ]);
    for (const { prompt } of world.started) expect(prompt).not.toMatch(/push/i);
  });

  it('has a card worked on that has no worktree yet, in one made for it', async () => {
    const world = project();
    const answer = readyRequests(world.ports);
    const start = (...words: string[]) => answer({ directory: '/work/api', args: ['start', ...words, 'fix it'], asker });
    expect(await start('--agent', '--card', 'card-7')).toMatchObject({ ok: true });
    expect(world.started).toMatchObject([{ as: 'agent', cardId: 'card-7', directory: '/work/api.worktrees/card-7', prompt: expect.stringContaining('`pnpm install`') as string }]);
    expect(await start('--agent', '--card', 'card-9')).toEqual({ ok: false, output: 'card card-9 is not on the board' });
    expect((await answer({ directory: '/work/api', args: ['start', '--card', 'card-8', 'fix it'] })).output).toContain('dashboard board ship card-8 makes one');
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

  it('is what a main\'s worker runs on where the rules name one, unless the start says otherwise', async () => {
    const world = project({ workerAgent: (projectPath) => (projectPath === '/work/api' ? 'other' : null) });
    const answer = readyRequests(world.ports);
    const start = (...words: string[]) => answer({ directory: '/work/api', args: ['start', ...words, 'fix it'] });
    expect(await start('--card', 'card-7')).toMatchObject({ ok: true });
    expect(await start('--screen', '--model', 'opus')).toMatchObject({ ok: true });
    expect(world.started).toMatchObject([{ as: 'agent', directory: '/work/api.worktrees/card-7', dispatcherPath: '/work/api' }, { as: 'screen', choice: { model: 'opus' } }]);
    await answer({ directory: '/work/api', args: ['claim'] });
    for (const reply of [await start('--model', 'opus'), await answer({ directory: '/work/api', args: ['run', '2:3', '--model', 'opus', 'fix it'] })]) {
      expect(reply).toEqual({ ok: false, output: expect.stringContaining('takes no --model') as string });
    }
    expect(world.started).toHaveLength(2);
  });

  it('takes a shipped card, in a pane of the project\'s and on its main\'s books', async () => {
    const world = project();
    const answer = readyRequests(world.ports);
    expect(await answer.startAgentOnCard('/work/api', 'card-7', 'work the card')).toMatchObject({ output: expect.stringContaining('started api-terminal-2') as string });
    expect(world.started).toMatchObject([{ as: 'agent', cardId: 'card-7', dispatcherPath: '/work/api', prompt: expect.stringMatching(/^work the card/) as string }]);
    const pick = { agent: 'other', model: 'large' };
    await answer.startAgentOnCard('/work/api', 'card-7', 'check the card', pick);
    expect(world.started.at(-1)).toMatchObject({ as: 'agent', pick });
    expect(await answer.startAgentOnCard('/work/api', 'card-9', 'work the card')).toEqual({ refused: 'card card-9 is not on the board' });
  });

  it('takes no choice with a ship, and says so before the ship is queued', async () => {
    const world = project({ workerAgent: () => 'other' });
    const ship = { projectPath: '/work/api', cardId: 'card-7', after: null, first: false, returnTo: null, askedFrom: null };
    const choice = { model: 'opus', effort: null, mode: null };
    expect(await readyRequests(world.ports).startCard({ ...ship, work: { kind: 'ship', title: 'C', choice } })).toEqual({ refused: expect.stringContaining('takes no --model') as string });
  });

  it('tells the next one in a card\'s worktree that nothing may be installed there, and a worker outside not', async () => {
    const world = project({ setUpLeft: () => 'pnpm install' });
    const answer = readyRequests(world.ports);
    for (const words of [['--agent', '--card', 'card-1'], ['--card', 'card-3']]) expect(await answer({ directory: '/work/api', args: ['start', ...words, 'fix it'] })).toMatchObject({ ok: true });
    expect(world.started.map(({ prompt }) => prompt)).toEqual([expect.stringContaining('If nothing is installed, before you run anything of the project: `pnpm install`'), 'fix it']);
  });

  it('hears what became of a start that waited for a slot, or the page\'s main when no agent sits there any more', async () => {
    let isThere = true;
    const asked: unknown[] = [];
    const world = project({ agentAt: (dispatcherPath, who) => { asked.push([dispatcherPath, who]); return isThere ? AGENT_KEY : undefined; } });
    let cap = 0;
    let isRefused = false;
    world.ports.pool = { ...world.ports.pool, cap: () => ({ project: null, total: cap }) };
    const { startWorker } = world.ports;
    world.ports.startWorker = async (id, start) => (isRefused ? { refused: 'no such agent' } : startWorker(id, start));
    const answer = readyRequests(world.ports);
    const heardOfNext = async () => {
      cap = 0;
      expect((await answer({ directory: '/work/api', args: ['start', '--agent', 'fix it'], asker })).output).toMatch(/^queued/);
      cap = 9;
      answer.pool.drain();
      await vi.advanceTimersByTimeAsync(0);
      return world.told.splice(0);
    };
    expect(await heardOfNext()).toEqual([expect.stringMatching(/^1005 .*started/)]);
    isRefused = true;
    expect(await heardOfNext()).toEqual([expect.stringMatching(/^1005 .*no such agent/)]);
    isThere = false;
    expect(await heardOfNext()).toEqual([expect.stringMatching(/^2 .*no such agent/)]);
    expect(asked[0]).toEqual(['/work/api', asker]);
  });

  it('still hears of a worker the app itself told to go on', async () => {
    const senders: unknown[] = [];
    const world = project({ askerOf: () => asker, agentHearing: () => AGENT_KEY, directoryOf: () => '/work/api.worktrees/fix-the-tests' });
    const { send } = world.ports;
    world.ports.send = (id, text, dispatcherPath, from, by) => { senders.push([text, by]); return send(id, text, dispatcherPath, from, by); };
    const answer = readyRequests(world.ports);
    await answer({ directory: '/work/api', args: ['start', '--agent', '--worktree', 'fix it'], asker });
    const { id } = world.started[0];
    answer.notify(id, 'running', undefined, { promptSource: 'sdk', handed: true });
    for (let minute = 0; minute < 16; minute++) {
      vi.advanceTimersByTime(60_000);
      answer.tellStalls();
    }
    await answer({ directory: '/work/api', args: ['conflicted', 'main', '7'] });
    expect(senders).toEqual([['continue', asker], [expect.stringContaining('Pull request 7 conflicts'), asker]]);
    for (let failure = 0; failure < 5; failure++) await answer({ directory: '/work/api', args: ['failed', id, '--project', '/work/api', '--error', 'server_error'] });
    expect(world.told.map((line) => Number.parseInt(line))).toEqual([AGENT_KEY]);
  });

  // With the other project its place would name whoever sits there on that page.
  it('still hears, on its own page, of a worker another project\'s main told to go on', async () => {
    const senders: unknown[] = [];
    const world = project({ askerOf: () => asker, dispatcherOf: () => '/work/web', directoryOf: () => '/work/api.worktrees/fix-the-tests' });
    const { send } = world.ports;
    world.ports.send = (id, text, dispatcherPath, from, by) => { senders.push([dispatcherPath, by]); return send(id, text, dispatcherPath, from, by); };
    const answer = readyRequests(world.ports);
    await answer({ directory: '/work/api', args: ['start', '--agent', '--worktree', 'fix it'], asker });
    await answer({ directory: '/work/api', args: ['conflicted', 'main', '7'] });
    await answer({ directory: '/work/api', args: ['failed', world.started[0].id, '--project', '/work/api', '--error', 'server_error'] });
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(senders).toEqual([['/work/web', asker], ['/work/web', asker]]);
  });
});
