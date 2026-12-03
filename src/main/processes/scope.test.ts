import { describe, expect, it } from 'vitest';
import { DEFAULT_AGENT_CAPS } from '../../shared/settings/agent-caps';
import { retargeted, scopedCommand, scopeSlug, sliceOf, type ScopeKind, type ScopeSupport } from './scope';

// A support that hands out the suffixes given, in order, and calls the names given taken. Every project
// has the default caps but /shop, which raises them.
function support(suffixes: string[], taken: string[] = []): ScopeSupport {
  return {
    available: true, suffix: () => suffixes.shift() ?? 'none', taken: (unit) => taken.includes(unit),
    agentCaps: (projectPath) => (projectPath === '/shop' ? { memoryMaxGigabytes: 6.5, tasksMax: 2048 } : DEFAULT_AGENT_CAPS),
  };
}

const ZSH = { projectPath: '/dashboard', file: '/bin/zsh', args: ['-ilc', 'claude'], environment: {} };
// The heap flag a 4G agent scope sets (node-heap.ts).
const AGENT_HEAP = ['--setenv=NODE_OPTIONS=--max-old-space-size=2457', '--setenv=DASHBOARD_NODE_HEAP=--max-old-space-size=2457'];

describe('scopedCommand', () => {
  it("starts an agent under agents.slice with its project's caps", () => {
    expect(scopedCommand({ kind: 'agent', id: 'dashboard-3', ...ZSH }, support(['k4f2']))).toEqual({
      file: 'systemd-run',
      args: [
        '--user', '--scope', '--collect', '--quiet', '--slice=agents.slice', '--unit=agent-dashboard-3-k4f2.scope',
        '-p', 'MemoryMax=4G', '-p', 'MemorySwapMax=0', '-p', 'OOMPolicy=continue', '-p', 'TasksMax=1024', ...AGENT_HEAP, '--setenv=VITEST_MAX_WORKERS=2', '--', '/bin/zsh', '-ilc', 'claude',
      ],
      unit: 'agent-dashboard-3-k4f2.scope',
    });
  });

  it("starts a manager's task under agents.slice with a build's caps, named apart, whatever its project's", () => {
    const scoped = scopedCommand({ kind: 'task', id: 'shop', projectPath: '/shop', file: '/bin/zsh', args: ['-c', 'pnpm test'], environment: {} }, support(['x9q0']));
    expect(scoped.unit).toBe('task-shop-x9q0.scope');
    expect(scoped.args).toEqual(expect.arrayContaining(['--slice=agents.slice', 'MemoryMax=8G']));
    expect(scoped.args.some((arg) => arg.startsWith('TasksMax'))).toBe(false);
  });

  // The one place an agent's caps are read: a door that starts one names its project, and gets that
  // project's, whichever kind of agent it starts.
  it("gives an agent and a main the caps of the project they work in, a fraction in megabytes", () => {
    for (const kind of ['agent', 'main'] as const) {
      const { args } = scopedCommand({ kind, id: 'shop', ...ZSH, projectPath: '/shop' }, support(['k4f2']));
      expect(args.slice(0, args.indexOf('--'))).toEqual(expect.arrayContaining(['MemoryMax=6656M', 'TasksMax=2048']));
    }
  });

  it('starts a job under jobs.slice with its own, larger caps', () => {
    const scoped = scopedCommand({ kind: 'job', id: 'shop-j3', projectPath: '/shop', file: '/bin/sh', args: ['-c', 'wrapper'], environment: {} }, support(['x9q0']));
    expect(scoped.unit).toBe('job-shop-j3-x9q0.scope');
    expect(scoped.args.slice(0, scoped.args.indexOf('--'))).toEqual(expect.arrayContaining(['--slice=jobs.slice', 'MemoryMax=10G', 'OOMPolicy=continue']));
    expect(sliceOf('job-shop-j3-x9q0.scope')).toBe('jobs.slice');
  });

  // Every kind but a shell is capped, and every capped one fails fast at its cap: a high mark or swap
  // keeps a scope over its share reclaimed on the disk every scope shares, never killed
  // (processes-decision-11); without OOMPolicy=continue the kill stops the whole scope, Claude with it.
  it('kills in every capped scope at its cap, with no high mark and no swap, and the scope outlives the kill', () => {
    const kinds: ScopeKind[] = ['agent', 'main', 'task', 'job', 'shell'];
    const capped = kinds.map((kind) => scopedCommand({ kind, id: 'shop', ...ZSH }, support(['k4f2'])).args)
      .map((args) => args.slice(0, args.indexOf('--')))
      .filter((options) => options.some((option) => option.startsWith('MemoryMax=')));
    expect(capped).toHaveLength(kinds.length - 1);
    for (const options of capped) {
      expect(options).toEqual(expect.arrayContaining(['MemorySwapMax=0', 'OOMPolicy=continue']));
      expect(options.some((option) => option.startsWith('MemoryHigh='))).toBe(false);
    }
  });

  // Every capped door names the environment its process starts with, so none starts node with the
  // default heap, which aborts near 2G whatever the scope allows.
  it("gives every capped scope's node a heap of 60% of its MemoryMax, before the asker's own", () => {
    const heaps = { agent: 2457, main: 2457, task: 4915, job: 6144 } as const;
    for (const kind of ['agent', 'main', 'task', 'job'] as const) {
      const { args } = scopedCommand({ kind, id: 'x', ...ZSH, environment: { NODE_OPTIONS: '--max-old-space-size=9000' } }, support(['k4f2']));
      expect(args.slice(0, args.indexOf('--'))).toContain(`--setenv=NODE_OPTIONS=--max-old-space-size=${heaps[kind]} --max-old-space-size=9000`);
    }
    // A project's own agent caps (/shop's 6.5G, as new-crm's override) size its heap, not the default's.
    for (const kind of ['agent', 'main'] as const) {
      const { args } = scopedCommand({ kind, id: 'x', ...ZSH, projectPath: '/shop' }, support(['k4f2']));
      expect(args).toContain('--setenv=NODE_OPTIONS=--max-old-space-size=3993');
    }
    const shell = scopedCommand({ kind: 'shell', id: 'x', ...ZSH }, support(['k4f2']));
    expect(shell.args.some((arg) => arg.startsWith('--setenv'))).toBe(false);
  });

  it("sets vitest's workers in an agent's or a main's scope, clears them in a job's and leaves a task's or a shell's", () => {
    const workers = (kind: 'agent' | 'main' | 'task' | 'job' | 'shell') => {
      const { args } = scopedCommand({ kind, id: 'x', ...ZSH, environment: {} }, support(['k4f2']));
      return args.slice(0, args.indexOf('--')).filter((arg) => arg.startsWith('--setenv=VITEST_MAX_WORKERS='));
    };
    expect(workers('agent')).toEqual(['--setenv=VITEST_MAX_WORKERS=2']);
    expect(workers('main')).toEqual(['--setenv=VITEST_MAX_WORKERS=2']);
    expect(workers('job')).toEqual(['--setenv=VITEST_MAX_WORKERS=']);
    expect(workers('task')).toEqual([]);
    expect(workers('shell')).toEqual([]);
    // One per 2G of the project's cap: /shop's 6.5G holds 3.
    const shop = scopedCommand({ kind: 'agent', id: 'x', ...ZSH, projectPath: '/shop', environment: {} }, support(['k4f2'])).args;
    expect(shop).toContain('--setenv=VITEST_MAX_WORKERS=3');
  });

  it('starts a shell under panes.slice with no cap of its own', () => {
    expect(scopedCommand({ kind: 'shell', id: 'dashboard-0', projectPath: '/dashboard', file: '/bin/zsh', args: [], environment: {} }, support(['a1b2']))).toEqual({
      file: 'systemd-run',
      args: ['--user', '--scope', '--collect', '--quiet', '--slice=panes.slice', '--unit=pane-dashboard-0-a1b2.scope', '--', '/bin/zsh'],
      unit: 'pane-dashboard-0-a1b2.scope',
    });
  });

  it('leaves the command as it was when scopes are unavailable', () => {
    expect(scopedCommand({ kind: 'agent', id: 'dashboard-3', ...ZSH }, { ...support(['k4f2']), available: false }))
      .toEqual({ file: ZSH.file, args: ZSH.args, unit: null });
  });

  it('describes an agent so it never reads as an older build\'s main, and never a task or shell', () => {
    const described = { ...support(['k4f2', 'x9q0', 'a1b2']), agentDescription: 'Dashboard agent for /x' };
    const agent = scopedCommand({ kind: 'agent', id: 'main-terminal-2', ...ZSH }, described);
    expect(agent.args.filter((arg) => arg.startsWith('--description'))).toEqual(['--description=Dashboard agent for /x']);
    expect(scopedCommand({ kind: 'task', id: 'shop', ...ZSH }, described).args.some((arg) => arg.startsWith('--description'))).toBe(false);
    expect(scopedCommand({ kind: 'shell', id: 'shop', ...ZSH }, described).args.some((arg) => arg.startsWith('--description'))).toBe(false);
  });

  it("starts a main as an agent that names its launch and is bound to the app's unit", () => {
    const main = { description: 'Dashboard main session for /x, launch ab12', boundTo: 'app-dashboard-7.scope' };
    const scoped = scopedCommand({ kind: 'main', id: 'main-shop', projectPath: '/x', file: '/sdk/claude', args: [], environment: {} }, { ...support(['k4f2']), main });
    expect(scoped.unit).toBe('agent-main-shop-k4f2.scope');
    expect(scoped.args.slice(scoped.args.indexOf('--description=Dashboard main session for /x, launch ab12'))).toEqual([
      '--description=Dashboard main session for /x, launch ab12', '-p', 'BindsTo=app-dashboard-7.scope', '-p', 'After=app-dashboard-7.scope',
      '--', '/sdk/claude',
    ]);
    const unbound = scopedCommand({ kind: 'main', id: 'main-shop', projectPath: '/x', file: '/sdk/claude', args: [], environment: {} }, { ...support(['k4f2']), main: { ...main, boundTo: null } });
    expect(unbound.args.filter((arg) => arg.startsWith('BindsTo'))).toEqual([]);
  });

  it('tries a second suffix when the first name is taken', () => {
    expect(scopedCommand({ kind: 'shell', id: 'p-1', ...ZSH }, support(['aaaa', 'bbbb'], ['pane-p-1-aaaa.scope'])).unit)
      .toBe('pane-p-1-bbbb.scope');
  });

  it('runs unscoped when the second name is taken as well', () => {
    const scoped = scopedCommand({ kind: 'shell', id: 'p-1', ...ZSH }, support(['aaaa', 'bbbb', 'cccc'], ['pane-p-1-aaaa.scope', 'pane-p-1-bbbb.scope']));
    expect(scoped).toEqual({ file: ZSH.file, args: ZSH.args, unit: null });
  });
});

describe('retargeted', () => {
  const scope = scopedCommand({ kind: 'agent', id: 'main-shop', projectPath: '/shop', file: '/sdk/claude', args: [], environment: {} }, support(['k4f2']));

  it("runs another command after systemd-run's options, in the same unit", () => {
    expect(retargeted(scope, 'node', ['/sdk/cli.js', '--verbose']).args.slice(-4))
      .toEqual(['--', 'node', '/sdk/cli.js', '--verbose']);
    expect(retargeted(scope, 'node', []).args).toContain('--unit=agent-main-shop-k4f2.scope');
  });

  it('is the command alone when there is no scope', () => {
    expect(retargeted({ file: '/sdk/claude', args: [], unit: null }, 'node', ['cli.js'])).toEqual({ file: 'node', args: ['cli.js'], unit: null });
  });
});

describe('scopeSlug', () => {
  it('keeps letters, digits and dashes, lowercased', () => {
    expect(scopeSlug('Dashboard 3')).toBe('dashboard-3');
    expect(scopeSlug('2:3')).toBe('2-3');
  });

  it('trims what a unit name would show as stray dashes', () => {
    expect(scopeSlug('.my_project!-')).toBe('my-project');
  });

  it('cuts a long id to forty characters', () => {
    expect(scopeSlug('a'.repeat(60))).toHaveLength(40);
  });

  it('names an id with nothing usable in it', () => {
    expect(scopeSlug('日本')).toBe('unnamed');
  });
});

describe('sliceOf', () => {
  it('reads the slice back off a name this file hands out', () => {
    expect(sliceOf('agent-shop-3-k4f2.scope')).toBe('agents.slice');
    expect(sliceOf('task-shop-x9q0.scope')).toBe('agents.slice');
    expect(sliceOf('pane-shop-0-a1b2.scope')).toBe('panes.slice');
  });

  it('knows nothing of a unit it did not name', () => {
    expect(sliceOf('app-dashboard-12.scope')).toBeNull();
    expect(sliceOf('agent-shop.service')).toBeNull();
  });
});
