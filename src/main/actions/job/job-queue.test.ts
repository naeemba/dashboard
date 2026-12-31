import { basename, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_JOB_SETTINGS } from '../../../shared/settings/job-settings';
import { jobLog } from '../../jobs/job-command';
import type { SavedJobs } from '../../jobs/job-store';
import type { Job, MachineReading } from '../../jobs/jobs';
import { jobQueue, type JobQueuePorts } from './job-queue';
import type { FrictionDraft } from '../../../shared/friction/friction-entry';

const PROJECT = '/work/app';
const idle: MachineReading = { cores: 16, load: 1, availableGigabytes: 20, outside: [] };

// The queue on stand-ins: spawns that answer at once, panes that are live while `alive` has them, and
// every prompt and main notice kept.
function queueWith(saved: SavedJobs = { next: 1, jobs: [] }, overrides: Partial<JobQueuePorts> = {}) {
  const spawned: string[] = [];
  const killed: string[] = [];
  const prompts: [string, string][] = [];
  const mains: [string, string][] = [];
  const alive = new Set(['1:2', '1:3', '1:0']);
  // Each timer the queue set, by when it was asked for: a test fires them by hand.
  const timers: { ms: number; run: () => void }[] = [];
  let latest: SavedJobs = saved;
  let changes = 0;
  const friction: FrictionDraft[] = [];
  const ports: JobQueuePorts = {
    save: (next) => { latest = next; },
    changed: () => { changes += 1; },
    settings: () => DEFAULT_JOB_SETTINGS,
    machine: async () => idle,
    worktreeOf: (folder) => folder.replace(/\/packages\/.*$/, ''),
    worktreeRoots: (projectPath) => [`${projectPath}.worktrees`],
    exists: (folder) => basename(folder) !== 'missing',
    logFolder: '/data/jobs',
    spawn: async (job) => { spawned.push(job.id); return `job-app-${job.id}.scope`; },
    pidOf: () => null,
    kill: (job) => { killed.push(job.id); },
    output: (_log, passed) => ({ lines: ['done in 3s'], failed: passed ? [] : ['1 FAIL lines:', 'FAIL a.test.ts'] }),
    askerPane: (asker) => asker.pane,
    agentIn: (pane) => alive.has(pane),
    prompt: (pane, text) => { prompts.push([pane, text]); return null; },
    tellMain: (projectPath, text) => { mains.push([projectPath, text]); },
    now: () => Date.parse('2026-11-30T10:00:00.000Z'),
    after: (ms, run) => { timers.push({ ms, run }); },
    friction: (draft) => { friction.push(draft); },
    ...overrides,
  };
  const queue = jobQueue(saved, ports);
  const run = (command: string, pane = '1:2', folder = '/work/app') => queue.run.call({ command, folder, environment: { PATH: '/bin' }, pane, paneProject: PROJECT });
  return { queue, run, spawned, killed, prompts, mains, alive, timers, friction, saved: () => latest, changes: () => changes };
}

const settle = () => new Promise((resolve) => { setImmediate(resolve); });

describe('job.run', () => {
  it('starts nothing until the pane host has said what it kept, then starts what the gate allows', async () => {
    const { queue, run, spawned } = queueWith();
    expect(await run('pnpm check')).toEqual({ output: expect.stringMatching(/^registered job j1, queued 1st\. End your turn now/) });
    expect(spawned).toEqual([]);
    queue.ready(new Set(), () => null);
    await settle();
    expect(spawned).toEqual(['j1']);
  });

  it('answers the job already registered for the same command in the same folder, and adds the asker', async () => {
    const { queue, run, saved } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    expect(await run('pnpm check', '1:3', '/work/app/packages/core')).toEqual({ output: expect.stringMatching(/^registered job j2, queued 1st/) });
    expect(await run('pnpm check', '1:3')).toEqual({ output: expect.stringMatching(/^already registered as job j1, running now\./) });
    expect(saved().jobs[0].askers.map((asker) => asker.pane)).toEqual(['1:2', '1:3']);
  });

  it('holds a second job of the same worktree until the first ends', async () => {
    const { queue, run, spawned } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    expect(await run('pnpm build')).toEqual({ output: expect.stringContaining('queued 1st, waiting: j1 runs in this worktree') });
    queue.ended('j1', 0);
    await settle();
    expect(spawned).toEqual(['j1', 'j2']);
  });

  it('does not look at the machine while the only queued job\'s worktree is busy', async () => {
    const machine = vi.fn(async () => idle);
    const { queue, run } = queueWith(undefined, { machine });
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    machine.mockClear();
    await run('pnpm build');
    expect(machine).not.toHaveBeenCalled();
  });

  it('looks at the machine once at a time, and starts no more jobs than the slots, when registrations overlap', async () => {
    const answers: (() => void)[] = [];
    const { queue, run, spawned } = queueWith(undefined, { machine: () => new Promise((resolve) => { answers.push(() => { resolve(idle); }); }) });
    queue.ready(new Set(), () => null);
    const registered = ['/work/a', '/work/b', '/work/c'].map((folder) => run('pnpm check', '1:2', folder));
    for (await settle(); answers.length > 0; await settle()) {
      expect(answers).toHaveLength(1);
      answers.pop()?.();
    }
    await Promise.all(registered);
    expect(spawned).toEqual(['j1', 'j2']);
  });

  it('refuses a call from no pane, or with no command', async () => {
    const { queue } = queueWith();
    expect(await queue.run.call({ command: 'pnpm check', folder: '/w', environment: {} })).toEqual({ refused: 'job run runs only in a pane the app opened' });
    expect(await queue.run.call({ command: ' ', folder: '/w', environment: {}, pane: '1:2', paneProject: PROJECT })).toMatchObject({ refused: expect.stringContaining('needs a command') });
    expect(await queue.run.call({ folder: '/w', environment: {}, pane: '1:2', paneProject: PROJECT })).toMatchObject({ refused: expect.stringContaining('needs a command') });
  });
});

describe('job.run --wait', () => {
  const wait = (queue: ReturnType<typeof queueWith>['queue'], command: string, pane = '1:2') => queue.run.call({ command, folder: '/work/app', environment: {}, pane, paneProject: PROJECT, wait: true });

  it('answers with the result once the job ends, and types nothing into the pane', async () => {
    const { queue, prompts, mains, saved } = queueWith();
    queue.ready(new Set(), () => null);
    const answer = wait(queue, 'pnpm check');
    await settle();
    expect(queue.waitingFor('1:2')).toEqual([]);
    queue.ended('j1', 1);
    expect(await answer).toEqual({ output: `job j1 \`pnpm check\` in /work/app: exit 1 after 0s. Failed:\n1 FAIL lines:\nFAIL a.test.ts\nLast 1 lines:\ndone in 3s\nFull log: ${jobLog('/data/jobs', 'j1')}\njob j1: exit 1 after 0s` });
    expect(prompts).toEqual([]);
    expect(mains).toEqual([]);
    expect(saved().jobs[0].askers).toEqual([{ pane: '1:2', paneProject: PROJECT, gone: false }]);
  });

  it('answers a wait the cap cut with the result of the job that ended before the same line came again', async () => {
    const { queue, timers, spawned } = queueWith();
    queue.ready(new Set(), () => null);
    const first = wait(queue, 'pnpm check');
    await settle();
    timers.find((timer) => timer.ms === 9 * 60_000)?.run();
    await first;
    queue.ended('j1', 0);
    expect(await wait(queue, 'pnpm check')).toEqual({ output: expect.stringContaining('job j1 `pnpm check` in /work/app: exit 0 after') });
    expect(spawned).toEqual(['j1']);
    // Answered once: the next wait is a new run.
    void wait(queue, 'pnpm check');
    await settle();
    expect(spawned).toEqual(['j1', 'j2']);
  });

  it('runs a cut wait anew once the job that ended meanwhile is more than 5 minutes old', async () => {
    let now = Date.parse('2026-11-30T10:00:00.000Z');
    const { queue, timers, spawned } = queueWith(undefined, { now: () => now });
    queue.ready(new Set(), () => null);
    const first = wait(queue, 'pnpm check');
    await settle();
    timers.find((timer) => timer.ms === 9 * 60_000)?.run();
    await first;
    queue.ended('j1', 0);
    now += 5 * 60_000 + 1;
    void wait(queue, 'pnpm check');
    await settle();
    expect(spawned).toEqual(['j1', 'j2']);
  });

  it('marks a wait\'s asker gone once its pane is forgotten', async () => {
    const { queue, saved } = queueWith();
    queue.ready(new Set(), () => null);
    void wait(queue, 'pnpm check');
    await settle();
    queue.forget('1:2');
    expect(saved().jobs[0].askers).toEqual([{ pane: '1:2', paneProject: PROJECT, gone: true, waits: true }]);
  });

  it('answers still going at the cap, and a second wait joins the same job', async () => {
    const { queue, timers } = queueWith();
    queue.ready(new Set(), () => null);
    const first = wait(queue, 'pnpm check');
    await settle();
    timers.find((timer) => timer.ms === 9 * 60_000)?.run();
    expect(await first).toEqual({ output: expect.stringContaining('job j1 `pnpm check` is still running after 9 minutes. Run the same job run --wait line again') });
    const second = wait(queue, 'pnpm check');
    queue.ended('j1', 0);
    expect(await second).toEqual({ output: expect.stringContaining('job j1 `pnpm check` in /work/app: exit 0 after') });
  });

  it('types the result in as well once the pane itself registers the job a waiter holds', async () => {
    const { queue, run, prompts } = queueWith();
    queue.ready(new Set(), () => null);
    const answer = wait(queue, 'pnpm check');
    await run('pnpm check');
    expect(queue.waitingFor('1:2')).toEqual(['job j1 (pnpm check)']);
    queue.ended('j1', 0);
    await answer;
    expect(prompts.map(([pane]) => pane)).toEqual(['1:2']);
  });
});

describe('a job ending', () => {
  it('types its result into the pane that asked while its agent is there', async () => {
    const { queue, run, prompts, mains } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await settle();
    queue.ended('j1', 1);
    // The log's path as the platform joins it: backslashes on Windows.
    expect(prompts).toEqual([['1:2', `job j1 \`pnpm check\` in /work/app: exit 1 after 0s. Failed:\n1 FAIL lines:\nFAIL a.test.ts\nLast 1 lines:\ndone in 3s\nFull log: ${jobLog('/data/jobs', 'j1')}\njob j1: exit 1 after 0s`]]);
    expect(mains).toEqual([]);
  });

  it('tells the project\'s main once the pane is another agent\'s, or has none', async () => {
    const { queue, run, prompts, mains, alive } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await run('pnpm check', '1:3');
    expect(queue.waitingFor('1:2')).toEqual(['job j1 (pnpm check)']);
    queue.forget('1:2');
    alive.delete('1:3');
    expect(queue.waitingFor('1:2')).toEqual([]);
    queue.ended('j1', 0);
    expect(prompts).toEqual([]);
    expect(mains).toEqual([[PROJECT, expect.stringContaining('(registered from pane 1:2, which is no longer that agent\'s): exit 0')]]);
    expect(mains[0][1]).not.toContain('Failed:');
  });

  it('says a job that could not start did not, and goes on to the next', async () => {
    const { queue, run, prompts } = queueWith(undefined, { spawn: () => Promise.reject(new Error('no shell')) });
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await settle();
    expect(prompts).toEqual([['1:2', 'job j1 `pnpm check` in /work/app: did not start: no shell.']]);
  });
});

describe('the friction log', () => {
  it('records a refused registration and a job stopped at the ceiling, never one that exited', async () => {
    const { queue, run, timers, friction } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm dev');
    await run('pnpm test');
    queue.ended('j1', 1);
    await run('pnpm check');
    timers.at(-1)?.run();
    queue.ended('j2', 143);
    expect(friction).toEqual([
      expect.objectContaining({ kind: 'job-refused', command: 'pnpm dev', pane: '1:2', project: PROJECT, folder: '/work/app' }),
      expect.objectContaining({ kind: 'job-failed', command: 'pnpm check', pane: '1:2', text: expect.stringContaining('ceiling') }),
    ]);
  });
});

describe('the run-time ceiling', () => {
  it('stops a job still running at it, and says so to the pane that asked', async () => {
    const { queue, run, killed, prompts, timers } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    expect(timers.map((timer) => timer.ms)).toEqual([60 * 60_000]);
    timers[0].run();
    expect(killed).toEqual(['j1']);
    queue.ended('j1', 143);
    expect(prompts).toEqual([['1:2', expect.stringContaining(': stopped at the ceiling of 60 minutes (settings jobs.ceilingMinutes), still running. Failed:')]]);
  });

  it('does nothing to a job that ended first', async () => {
    const { queue, run, killed, timers } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    queue.ended('j1', 0);
    timers[0].run();
    expect(killed).toEqual([]);
  });

  it('refuses a run that never ends, before it is queued', async () => {
    const { queue, saved } = queueWith();
    for (const command of ['pnpm dev', 'next dev', 'vitest --watch', 'docker compose up --build']) {
      expect(await queue.run.call({ command, folder: '/work/app', environment: {}, pane: '1:2', paneProject: PROJECT })).toEqual({ refused: expect.stringContaining('job run takes a run that ends') });
    }
    expect(saved().jobs).toEqual([]);
  });

  // Auto mode judged the call that registered it (jobs-decision-16).
  it.each(['codegraph index .', 'pnpm check && git push --force origin main', 'python3 tech_news.py --check'])('registers %s, no check it knows', async (command) => {
    const { run, saved } = queueWith();
    expect(await run(command)).toEqual({ output: expect.stringMatching(/^registered job j1/) });
    expect(saved().jobs.map((job) => job.command)).toEqual([command]);
  });

  // Refused by job run on 2026-12-06, a chain four times in 71 s and `vitest related` twice: a targeted
  // run the agent chose to queue is taken, alone or beside a whole one (jobs-decision-14).
  it.each(['npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx', 'npx eslint src/a.ts src/b.ts src/c.ts',
    'pnpm lint src/main && cd ../backend && npx eslint src/a.ts src/b.ts', 'npx vitest related --run src/a.ts src/b.ts'])('registers %s', async (command) => {
    const { run } = queueWith();
    expect(await run(command)).toEqual({ output: expect.stringMatching(/^registered job j1/) });
  });

  it('refuses a cd to a folder that is not there from where it was registered, rather than a job that ends at once', async () => {
    const { run, saved } = queueWith();
    expect(await run('cd missing && npm run type-check')).toEqual({ refused: expect.stringContaining(`its cd finds no ${resolve('/work/app/missing')}`) });
    expect(saved().jobs).toEqual([]);
    expect(await run('cd backend && npm run type-check')).toEqual({ output: expect.stringMatching(/^registered job j1/) });
  });

  it('starts a cd that finds no folder from a subfolder at the top of its worktree, where it does', async () => {
    const { run, saved } = queueWith(undefined, { exists: (folder) => folder === resolve('/work/app/backend') });
    expect(await run('cd backend && npm run type-check', '1:2', '/work/app/packages/core')).toEqual({ output: expect.stringMatching(/^registered job j1/) });
    expect(saved().jobs[0].folder).toBe('/work/app');
    expect(await run('cd lib && npm run type-check', '1:2', '/work/app/packages/core'))
      .toEqual({ refused: expect.stringContaining(`finds no ${resolve('/work/app/packages/core/lib')}, nor from /work/app, the top of its worktree`) });
  });

  it('drops a NODE_OPTIONS that sets only a heap, and refuses a line that held nothing else', async () => {
    const { run, saved } = queueWith();
    await run('export NODE_OPTIONS=--max-old-space-size=6144 && pnpm check');
    await run("cd web && NODE_OPTIONS='--max-old-space-size=12288' npx tsc --noEmit");
    expect(saved().jobs.map((job) => job.command)).toEqual(['pnpm check', 'cd web && npx tsc --noEmit']);
    expect(await run('export NODE_OPTIONS=--max-old-space-size=6144')).toMatchObject({ refused: expect.stringContaining('needs a command') });
  });
});

describe('a job of an agent in the sandbox', () => {
  it('is no other session\'s, and none of a call outside: each has a sandbox of its own', async () => {
    const { queue, run, saved } = queueWith();
    const from = (session: string) => queue.run.call({ command: 'pnpm check', folder: '/work/app', environment: {}, pane: '1:3', paneProject: PROJECT, session });
    await run('pnpm check');
    expect([await from('s1'), await from('s1'), await from('s2')]).toEqual([
      { output: expect.stringContaining('registered job j2') }, { output: expect.stringContaining('already registered as job j2') }, { output: expect.stringContaining('registered job j3') },
    ]);
    expect(saved().jobs.map(({ session }) => session)).toEqual([undefined, 's1', 's2']);
    expect(await queue.run.call({ command: 'pnpm check', folder: '/work/app', environment: {}, pane: '1:3', paneProject: PROJECT, session: 7 })).toHaveProperty('refused');
  });

  it('is cancelled by its own session, which cancels no other', async () => {
    const { queue, run } = queueWith();
    await run('pnpm build');
    await queue.run.call({ command: 'pnpm check', folder: '/work/app', environment: {}, pane: '1:3', paneProject: PROJECT, session: 's1' });
    const cancel = (id: string) => queue.cancel.call({ id, pane: '1:3', paneProject: PROJECT, session: 's1' });
    expect([await cancel('j1'), await cancel('j2')]).toEqual([{ refused: 'j1 is not a job of this session' }, { output: 'withdrew j2' }]);
  });
});

describe('job.cancel', () => {
  it('withdraws a queued job, telling every other pane that asked', async () => {
    const { queue, run, prompts } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await run('pnpm build');
    await run('pnpm build', '1:3');
    expect(await queue.cancel.call({ id: 'j2', pane: '1:3', paneProject: PROJECT })).toEqual({ output: 'withdrew j2' });
    expect(prompts).toEqual([['1:2', 'job j2 `pnpm build` in /work/app: cancelled by pane 1:3 before it started.']]);
  });

  it('stops a running one, whose end is told as cancelled', async () => {
    const { queue, run, killed, prompts } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    expect(await queue.cancel.call({ id: 'j1', pane: '1:0', paneProject: PROJECT })).toMatchObject({ output: expect.stringContaining('stopping j1') });
    expect(killed).toEqual(['j1']);
    queue.ended('j1', 129);
    expect(prompts).toEqual([['1:2', expect.stringContaining(': cancelled by pane 1:0.')]]);
  });

  it('takes any project\'s job from you on the manager, telling every pane that asked', async () => {
    const { queue, run, prompts } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await run('pnpm build');
    expect(await queue.cancel.call({ id: 'j2', source: 'user' })).toEqual({ output: 'withdrew j2' });
    expect(prompts).toEqual([['1:2', 'job j2 `pnpm build` in /work/app: cancelled by you on the manager before it started.']]);
    expect(queue.listed().map((job) => [job.id, job.state, job.ended])).toEqual([
      ['j1', 'running', null], ['j2', 'done', 'cancelled by you on the manager before it started'],
    ]);
  });

  it('refuses another project\'s job, and one that is over', async () => {
    const { queue, run } = queueWith();
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    expect(await queue.cancel.call({ id: 'j1', pane: '2:1', paneProject: '/work/other' })).toEqual({ refused: 'j1 was registered in another project' });
    queue.ended('j1', 0);
    expect(await queue.cancel.call({ id: 'j1', pane: '1:2', paneProject: PROJECT })).toEqual({ refused: 'no job j1 is queued or running' });
  });
});

describe('a restart', () => {
  const running = (id: string): Job => ({
    id, command: 'pnpm check', folder: `/work/${id}`, worktree: `/work/${id}`, environment: {}, askers: [{ pane: '1:2', paneProject: PROJECT, gone: false }],
    queuedAt: '2026-11-30T09:00:00.000Z', log: `/data/jobs/${id}.log`, state: 'running', startedAt: '2026-11-30T09:00:00.000Z',
  });

  it('keeps a job the pane host kept, and ends one it did not with the code its exit file holds', async () => {
    const { queue, prompts, saved, timers } = queueWith({ next: 3, jobs: [running('j1'), running('j2')] });
    queue.ready(new Set(['j1']), (job) => (job.id === 'j2' ? 0 : null));
    // The kept job's ceiling runs from its own start, an hour before now: it is due at once.
    expect(timers.map((timer) => timer.ms)).toEqual([0]);
    expect(saved().jobs.map((job) => [job.id, job.state, job.exitCode])).toEqual([['j1', 'running', undefined], ['j2', 'done', 0]]);
    expect(prompts).toEqual([['1:2', expect.stringContaining('job j2 `pnpm check` in /work/j2: exit 0')]]);
  });
});

describe('job.list', () => {
  it('lists the queue with why each job waits', async () => {
    const { queue, run } = queueWith(undefined, { machine: async () => ({ ...idle, outside: [{ pid: 9, command: 'pnpm test' }, { pid: 10, command: 'tsc' }] }) });
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    expect(await queue.list.call({})).toEqual({ output: 'j1 queued 1st, pane 1:2 in /work/app: pnpm check (waits: all 2 slots taken: pid 9 outside the queue (pnpm test), pid 10 outside the queue (tsc))' });
  });

  it('numbers each queued job for the queues screen, with why it waits', async () => {
    const { queue, run } = queueWith(undefined, { machine: async () => ({ ...idle, outside: [{ pid: 9, command: 'pnpm test' }] }) });
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await run('pnpm build');
    await run('pnpm check', '1:3', '/work/other');
    expect(queue.listed().map((job) => [job.id, job.state, job.place, job.waits])).toEqual([
      ['j1', 'running', null, null],
      ['j2', 'queued', '1st', 'j1 runs in this worktree'],
      ['j3', 'queued', '2nd', 'all 2 slots taken: j1, pid 9 outside the queue (pnpm test)'],
    ]);
  });

  it('lists each job with its project\'s worktree folders, read once per project', async () => {
    const asked: string[] = [];
    const { queue, run } = queueWith(undefined, { worktreeRoots: (projectPath) => { asked.push(projectPath); return [`${projectPath}.worktrees`]; } });
    queue.ready(new Set(), () => null);
    await run('pnpm check');
    await run('pnpm build');
    expect(queue.listed().map((job) => job.worktreeRoots)).toEqual([[`${PROJECT}.worktrees`], [`${PROJECT}.worktrees`]]);
    expect(asked).toEqual([PROJECT]);
  });

  it('tells the screen on a timed look only when why a job waits changed', async () => {
    vi.useFakeTimers({ toFake: ['setInterval'] });
    try {
      let outside = [{ pid: 9, command: 'pnpm test' }, { pid: 10, command: 'tsc' }];
      const { queue, run, changes } = queueWith(undefined, { machine: async () => ({ ...idle, outside }) });
      queue.ready(new Set(), () => null);
      await run('pnpm check');
      const before = changes();
      vi.advanceTimersByTime(5_000);
      await settle();
      expect(changes()).toBe(before);
      outside = [{ pid: 9, command: 'pnpm test' }, { pid: 11, command: 'eslint' }];
      vi.advanceTimersByTime(5_000);
      await settle();
      expect(changes()).toBe(before + 1);
    } finally {
      vi.useRealTimers();
    }
  });
});
