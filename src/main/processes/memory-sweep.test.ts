import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import type { MemorySnapshot } from '../../shared/processes/scope-memory';
import { capKillText, memorySweep, readMemory, recordedUnits, risenKills, runningUnits, userServiceCgroup } from './memory-sweep';
import type { KilledProcessMachine } from './killed-process';

const AGENT_CAP = 6 * 1024 ** 3;
// A machine whose kernel log cannot be read, as on one without journal access.
const noKernel: KilledProcessMachine = { kernel: async () => null, commandLine: async () => null };

// A user service's cgroup folder with these scopes in it, each holding the bytes given under its cap
// (memory.max's `max` for none).
function cgroups(scopes: Record<string, [number, number | 'max']>): string {
  const root = temporaryFolder('memory-sweep-');
  for (const [where, [bytes, cap]] of Object.entries(scopes)) {
    mkdirSync(path.join(root, where), { recursive: true });
    writeFileSync(path.join(root, where, 'memory.current'), `${bytes}\n`);
    writeFileSync(path.join(root, where, 'memory.max'), `${cap}\n`);
  }
  return root;
}

describe('userServiceCgroup', () => {
  it('is the user manager’s folder under the user’s slice', () => {
    expect(userServiceCgroup(1000)).toBe('/sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service');
  });
});

describe('readMemory', () => {
  it('reads each scope under its own slice, with the cap the kernel holds it to', async () => {
    const root = cgroups({ 'agents.slice/agent-shop-3-k4f2.scope': [2048, AGENT_CAP], 'panes.slice/pane-shop-1-a1b2.scope': [1024, 'max'] });
    expect(await readMemory(root, [['3:3', 'agent-shop-3-k4f2.scope'], ['3:1', 'pane-shop-1-a1b2.scope']])).toEqual({
      '3:3': { bytes: 2048, cap: AGENT_CAP },
      '3:1': { bytes: 1024, cap: null },
    });
  });

  it('adds a worker screen’s shell and session up under its pane, keeping the session’s cap', async () => {
    const root = cgroups({ 'panes.slice/pane-shop-2-a1b2.scope': [1000, 'max'], 'agents.slice/agent-worker-x9q0.scope': [5000, AGENT_CAP] });
    expect(await readMemory(root, [['3:2', 'pane-shop-2-a1b2.scope'], ['3:2', 'agent-worker-x9q0.scope']])).toEqual({
      '3:2': { bytes: 6000, cap: AGENT_CAP },
    });
  });

  it('leaves out a scope that has ended and a name it never handed out', async () => {
    const root = cgroups({});
    expect(await readMemory(root, [['3:1', 'pane-shop-1-gone.scope'], ['3:2', 'app-dashboard-12.scope']])).toEqual({});
  });
});

describe('recordedUnits', () => {
  const paneOf = (key: number) => (key === 1_000_002 ? '3:2' : undefined);

  it('puts a worker screen’s session on its pane and a page’s main on the page’s main', () => {
    expect(recordedUnits([['3:1', 'pane-a']], [[1_000_002, 'agent-w'], [3, 'agent-main']], paneOf, () => true))
      .toEqual([['3:1', 'pane-a'], ['3:2', 'agent-w'], ['3:0', 'agent-main']]);
  });

  it('keeps only open projects', () => {
    expect(recordedUnits([['3:1', 'pane-a'], ['4:1', 'pane-b']], [[4, 'agent-main']], paneOf, (slot) => slot === 3))
      .toEqual([['3:1', 'pane-a']]);
  });
});

describe('runningUnits', () => {
  it('leaves out a session with no unit and one whose start failed', async () => {
    const sessions: [number, Promise<{ unit: string | null }>][] = [
      [1, Promise.resolve({ unit: 'agent-a.scope' })], [2, Promise.resolve({ unit: null })], [3, Promise.reject(new Error('no claude'))],
    ];
    expect(await runningUnits(sessions)).toEqual([[1, 'agent-a.scope']]);
  });
});

describe('memorySweep', () => {
  // A sweep over one scope, with its ticks run by hand. Each tick waits for the next to be scheduled.
  function sweep(root: string, units: () => Promise<[string, string][]>, platform: NodeJS.Platform = 'linux', machine: KilledProcessMachine = noKernel) {
    const published: MemorySnapshot[] = [];
    const told: [string, string][] = [];
    const failures: unknown[] = [];
    let next: (() => void) | undefined;
    let scheduled: () => void = () => undefined;
    const later = (tick: () => void): void => { next = tick; scheduled(); };
    const ticked = (): Promise<void> => new Promise((resolve) => { scheduled = resolve; });
    const first = ticked();
    const latest = memorySweep({
      root, units, publish: (snapshot) => published.push(snapshot), killed: (id, text) => told.push([id, text]), sweepFailed: (error) => failures.push(error), machine,
    }, platform, later);
    const tick = async (): Promise<void> => { const done = ticked(); next?.(); await done; };
    return { published, told, failures, latest, first, tick };
  }

  it("tells main of a kill in an agent's scope since the last sweep, never one from before it first looked", async () => {
    const root = cgroups({ 'agents.slice/agent-shop-3-k4f2.scope': [2048, AGENT_CAP], 'panes.slice/pane-shop-1-a1b2.scope': [1024, 'max'] });
    const agent = path.join(root, 'agents.slice/agent-shop-3-k4f2.scope');
    writeFileSync(path.join(agent, 'memory.events'), 'low 0\nhigh 9\nmax 3\noom 1\noom_kill 1\n');
    writeFileSync(path.join(agent, 'memory.max'), `${4 * 1024 ** 3}\n`);
    writeFileSync(path.join(root, 'panes.slice/pane-shop-1-a1b2.scope/memory.events'), 'oom 0\noom_kill 0\n');
    const run = sweep(root, async () => [['3:3', 'agent-shop-3-k4f2.scope'], ['3:1', 'pane-shop-1-a1b2.scope']]);
    await run.first;
    writeFileSync(path.join(agent, 'memory.events'), 'oom 2\noom_kill 2\n');
    writeFileSync(path.join(root, 'panes.slice/pane-shop-1-a1b2.scope/memory.events'), 'oom 5\noom_kill 5\n');
    await run.tick();
    expect(run.told).toEqual([['3:3', capKillText('3:3', 'agent-shop-3-k4f2.scope', 1, '4G')]]);
    // oom_kill rose with oom still: the agents slice's own limit, not the pane's, was reached.
    writeFileSync(path.join(agent, 'memory.events'), 'oom 2\noom_kill 3\n');
    await run.tick();
    expect(run.told.at(-1)).toEqual(['3:3', capKillText('3:3', 'agent-shop-3-k4f2.scope', 1, null)]);
  });

  it('names the process a kill took, with its command line from the look before', async () => {
    const root = cgroups({ 'agents.slice/agent-shop-3-k4f2.scope': [2048, AGENT_CAP] });
    const agent = path.join(root, 'agents.slice/agent-shop-3-k4f2.scope');
    writeFileSync(path.join(agent, 'memory.events'), 'oom 0\noom_kill 0\n');
    writeFileSync(path.join(agent, 'cgroup.procs'), '100\n200\n');
    const commandLines: Record<number, string> = { 100: 'claude', 200: 'node /w/node_modules/vitest/vitest.mjs run src/a.test.ts' };
    const machine: KilledProcessMachine = {
      kernel: async () => [
        'oom-kill:constraint=CONSTRAINT_MEMCG,task_memcg=/user.slice/agents.slice/agent-shop-3-k4f2.scope,task=MainThread,pid=200,uid=1000',
        'Memory cgroup out of memory: Killed process 200 (MainThread) total-vm:23327984kB, anon-rss:3600696kB, file-rss:83872kB, shmem-rss:0kB',
      ].join('\n'),
      commandLine: async (pid) => commandLines[pid] ?? null,
    };
    const run = sweep(root, async () => [['3:3', 'agent-shop-3-k4f2.scope']], 'linux', machine);
    await run.first;
    writeFileSync(path.join(agent, 'memory.events'), 'oom 1\noom_kill 1\n');
    writeFileSync(path.join(agent, 'cgroup.procs'), '100\n');
    await run.tick();
    expect(run.told).toEqual([['3:3', `${capKillText('3:3', 'agent-shop-3-k4f2.scope', 1, '6G')} It killed pid 200 (MainThread, a node process, 3.4G):`
      + ' node /w/node_modules/vitest/vitest.mjs run src/a.test.ts.']]);
  });

  it('publishes a reading once, not again while nothing on screen moved, and answers the first read with it', async () => {
    const root = cgroups({ 'panes.slice/pane-shop-1-a1b2.scope': [1024, 'max'] });
    const run = sweep(root, async () => [['3:1', 'pane-shop-1-a1b2.scope']]);
    await run.first;
    await run.tick();
    expect(run.published).toEqual([{ '3:1': { bytes: 1024, cap: null } }]);
    expect(run.latest()).toEqual({ '3:1': { bytes: 1024, cap: null } });
  });

  it('holds a sweep that threw and still sweeps again', async () => {
    let calls = 0;
    const run = sweep(cgroups({}), async () => { calls += 1; throw new Error('bad id'); });
    await run.first;
    await run.tick();
    expect(run.failures).toHaveLength(2);
    expect(calls).toBe(2);
  });

  it('reads nothing off Linux', () => {
    let calls = 0;
    const run = sweep(cgroups({}), async () => { calls += 1; return []; }, 'darwin');
    expect(calls).toBe(0);
    expect(run.latest()).toEqual({});
  });
});

describe('risenKills', () => {
  it('is each scope whose count rose since it was last seen, and forgets one that has gone', () => {
    const counts = (kills: number, atCap = kills) => ({ kills, atCap });
    const now: [string, string, { kills: number; atCap: number }][] = [['3:1', 'agent-a', counts(3)], ['3:2', 'agent-new', counts(2)], ['3:3', 'agent-b', counts(2, 0)]];
    const first = risenKills(new Map([['agent-a', counts(1)], ['agent-gone', counts(4)], ['agent-b', counts(0)]]), now);
    expect(first.risen).toEqual([{ id: '3:1', unit: 'agent-a', kills: 2, atCap: true }, { id: '3:3', unit: 'agent-b', kills: 2, atCap: false }]);
    expect([...first.seen.keys()]).toEqual(['agent-a', 'agent-new', 'agent-b']);
    expect(risenKills(first.seen, now).risen).toEqual([]);
  });

  // A sweep between the kernel raising `oom` and raising `oom_kill` sees the cap reached with no kill yet.
  it('tells a kill at the cap whose oom was read a sweep before its oom_kill', () => {
    const between = risenKills(new Map([['agent-a', { kills: 0, atCap: 0 }]]), [['3:1', 'agent-a', { kills: 0, atCap: 1 }]]);
    expect(between.risen).toEqual([]);
    expect(risenKills(between.seen, [['3:1', 'agent-a', { kills: 1, atCap: 1 }]]).risen).toEqual([{ id: '3:1', unit: 'agent-a', kills: 1, atCap: true }]);
  });
});

describe('capKillText', () => {
  it("names a worker's pane, or main's own scope, and the cap", () => {
    expect(capKillText('3:2', 'agent-shop-2-k4f2.scope', 1, '4G')).toMatch(/^Memory: the kernel killed a process in pane 3:2's scope \(agent-shop-2-k4f2.scope\) at its 4G cap\./);
    expect(capKillText('3:0', 'agent-main-shop-k4f2.scope', 2, 'memory')).toMatch(/^Memory: the kernel killed 2 processes in your own scope \(agent-main-shop-k4f2.scope\) at its memory cap\./);
    expect(capKillText('3:2', 'agent-shop-2-k4f2.scope', 1, null)).toMatch(/\(agent-shop-2-k4f2.scope\) under its own cap: the agents together filled/);
  });
});
