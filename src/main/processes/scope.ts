import { slug } from '../../shared/app/slug';
import type { AgentCaps } from '../../shared/settings/agent-caps';
import { nodeHeapEnvironment, nodeHeapFlag, testWorkers, type Environment } from './node-heap';
import { SCOPE_RUNNER } from './scope-runner';

// Which systemd scope a process the app starts runs in, as a command: the decision only, nothing
// spawned or asked here. docs/processes/README.md says why each pane and agent gets a scope of its
// own, and processes-decision-1 why the per-scope caps are what they are. Every scope the app starts
// is made here, so an agent's caps are read here and nowhere else.

// An agent is a Claude the app started (in a pane's terminal, or a session): it goes under
// agents.slice, capped on its own by its project's caps (agent-caps.ts). A task is one of the manager's
// commands across projects (builds, tests): under agents.slice, named `task-*` so it reads apart from a
// session, with the larger caps a build needs. A
// shell is the user's own pane or the editor: under panes.slice, uncapped. A main is a project's main
// session, an agent whose scope also says which launch started it and stops with the app
// (main-scopes.ts). A job is one heavy run of the job queue (jobs/), under jobs.slice with caps of its
// own, larger than an agent's: a whole suite or a typecheck is what it is for.
export type ScopeKind = 'agent' | 'main' | 'task' | 'shell' | 'job';

// What a capped scope runs with: an agent's caps (agent-caps.ts), its tasks ceiling optional. The
// slice's own caps are in its unit file (install-slices.ts), where a drop-in tunes them.
type Caps = Omit<AgentCaps, 'tasksMax'> & Partial<Pick<AgentCaps, 'tasksMax'>>;
// A job's: new-crm's tsc held 3.6G and the worst agent scope peaked at 6.4G on 2026-11-30, so a
// whole suite has room under 10G (jobs-decision-3).
const JOB_CAPS: Caps = { memoryMaxGigabytes: 10 };
// The heap every node of a job grows to, on Linux where the job runs in a scope:
// the job run door names it when it refuses a NODE_OPTIONS.
export const JOB_HEAP_FLAG = nodeHeapFlag(JOB_CAPS.memoryMaxGigabytes);
// A task's: the manager's build or test, heavy by design and started by you, keeps what every agent had
// before agents were boxed for light work (processes-decision-1).
const TASK_CAPS: Caps = { memoryMaxGigabytes: 8 };

// A figure of gigabytes as systemd reads a size: whole ones as written, a fraction in megabytes.
const size = (gigabytes: number) => (Number.isInteger(gigabytes) ? `${gigabytes}G` : `${Math.round(gigabytes * 1024)}M`);

// An agent's or a main's: the caps of the project it works in, and a ceiling on its tasks. A shell's:
// none.
function capsOf(request: ScopeRequest, support: ScopeSupport): Caps | null {
  if (request.kind === 'agent' || request.kind === 'main') return support.agentCaps(request.projectPath);
  return { task: TASK_CAPS, job: JOB_CAPS, shell: null }[request.kind];
}

// MemorySwapMax=0 and no MemoryHigh: a scope that reaches its cap has its largest process killed
// there, at once, rather than swapped and slowed between a high mark and the cap on the disk every
// scope shares (processes-decision-11). OOMPolicy=continue: that process is the one killed and the
// rest go on; systemd's default, stop, ended the whole scope with it, Claude included, when one tsc
// reached MemoryMax (processes-decision-7). Its node processes get a heap that fits the cap
// (node-heap.ts), set by systemd-run as it starts the command.
function cappedProperties(caps: Caps | null, environment: Environment): string[] {
  if (caps === null) return [];
  return [
    '-p', `MemoryMax=${size(caps.memoryMaxGigabytes)}`, '-p', 'MemorySwapMax=0', '-p', 'OOMPolicy=continue',
    ...(caps.tasksMax === undefined ? [] : ['-p', `TasksMax=${caps.tasksMax}`]),
    ...Object.entries(nodeHeapEnvironment(caps.memoryMaxGigabytes, environment)).map(([name, value]) => `--setenv=${name}=${value}`),
  ];
}

// vitest's workers in an agent's scope, each a node of its own, as many as its cap holds (testWorkers):
// a run of a few files is light by its words and not by its memory. `vitest run lib/journal` forked 9
// workers at 400-450M and a 5-file run 4 at up to 877M, both killed at the 4G cap (2026-12-02). A job,
// the whole suite with room for it, clears the count the asking agent's environment hands it, so vitest
// picks its own; vitest reads an empty one as unset, and a VITEST_MAX_WORKERS= on the job's own line
// still wins. Jest has no such variable.
function workerProperties(kind: ScopeKind, caps: Caps | null): string[] {
  if (kind === 'job') return ['--setenv=VITEST_MAX_WORKERS='];
  if ((kind !== 'agent' && kind !== 'main') || caps === null) return [];
  return [`--setenv=VITEST_MAX_WORKERS=${testWorkers(caps.memoryMaxGigabytes)}`];
}

// The slice every capped agent scope runs under: a worker's, a main's, a task's.
export const AGENTS_SLICE = 'agents.slice';

const SLICES: Record<ScopeKind, string> = { agent: AGENTS_SLICE, main: AGENTS_SLICE, task: AGENTS_SLICE, shell: 'panes.slice', job: 'jobs.slice' };
const PREFIXES: Record<ScopeKind, string> = { agent: 'agent', main: 'agent', task: 'task', shell: 'pane', job: 'job' };

// What the edge knows: whether scopes work on this machine at all, a fresh random suffix, and
// whether a unit name is already in use. `main` is what a main's scope carries, once known: its
// description, and the app's own unit it is bound to, or null for none. `agentDescription` is what
// every other agent's scope carries, so no agent scope this build starts keeps systemd-run's default.
// `agentCaps` is what an agent or a main working in a project folder may hold: settings.json's
// `agents`, under that project's entry in projects.yaml.
export type ScopeSupport = {
  available: boolean;
  suffix(): string;
  taken(unit: string): boolean;
  agentCaps(projectPath: string): AgentCaps;
  main?: { description: string; boundTo: string | null };
  agentDescription?: string;
};

// `id` names the scope in systemd-cgtop and `systemctl --user status 'agent-*'`: a pane's project
// and number, a session's id. `projectPath` is the project the process works for, whose caps an agent's
// scope takes: every door names it, so none can start an agent under another project's caps.
// `environment` is the one the process starts with, whose NODE_OPTIONS the scope's heap flag goes
// before: every door names it too, so none starts node with a heap its scope cannot hold.
export type ScopeRequest = { kind: ScopeKind; id: string; projectPath: string; file: string; args: readonly string[]; environment: Environment };

// What to start. `unit` is the scope's full name (`agent-dashboard-3-k4f2.scope`), the one to stop
// or read later, or null when the command runs as it was asked, outside any scope.
export type ScopedCommand = { file: string; args: string[]; unit: string | null };

export function scopedCommand(request: ScopeRequest, support: ScopeSupport): ScopedCommand {
  const unchanged = { file: request.file, args: [...request.args], unit: null };
  if (!support.available) return unchanged;
  const unit = freeUnit(request, support);
  if (unit === null) return unchanged;
  const caps = capsOf(request, support);
  return {
    file: SCOPE_RUNNER,
    args: [
      '--user', '--scope', '--collect', '--quiet', `--slice=${SLICES[request.kind]}`, `--unit=${unit}`,
      ...cappedProperties(caps, request.environment),
      ...workerProperties(request.kind, caps),
      ...(request.kind === 'main' ? mainProperties(support.main) : []),
      ...(request.kind === 'agent' && support.agentDescription !== undefined ? [`--description=${support.agentDescription}`] : []),
      '--', request.file, ...request.args,
    ],
    unit,
  };
}

// BindsTo stops the scope when the app's unit stops, the app killed included; After orders that stop.
function mainProperties(main: ScopeSupport['main']): string[] {
  if (main === undefined) return [];
  const bound = main.boundTo === null ? [] : ['-p', `BindsTo=${main.boundTo}`, '-p', `After=${main.boundTo}`];
  return [`--description=${main.description}`, ...bound];
}

// A name not in use, on the second try at most. Two misses in a row mean something other than chance
// is holding the names, and the process runs unscoped rather than not at all.
function freeUnit(request: ScopeRequest, support: ScopeSupport): string | null {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const unit = `${unitPrefix(request.kind, request.id)}${support.suffix()}.scope`;
    if (!support.taken(unit)) return unit;
  }
  return null;
}

// What every unit this file names for `kind` and `id` starts with, before its random suffix.
export function unitPrefix(kind: ScopeKind, id: string): string {
  return `${PREFIXES[kind]}-${scopeSlug(id)}-`;
}

// The same scope running another command: systemd-run's own options up to its `--`, then `file` and
// `args`. For a command known only once something else builds it (the Agent SDK's, claude-process.ts).
export function retargeted(scope: ScopedCommand, file: string, args: readonly string[]): ScopedCommand {
  if (scope.unit === null) return { file, args: [...args], unit: null };
  return { file: scope.file, args: [...scope.args.slice(0, scope.args.indexOf('--') + 1), file, ...args], unit: scope.unit };
}

// The slice a unit this file named runs under, read back off its prefix; null for a name this file
// never hands out. The memory readout reads the scope's cgroup files under it.
export function sliceOf(unit: string): string | null {
  const kind = (Object.keys(PREFIXES) as ScopeKind[]).find((each) => unit.startsWith(`${PREFIXES[each]}-`) && unit.endsWith('.scope'));
  return kind === undefined ? null : SLICES[kind];
}

const SLUG_LIMIT = 40;

// The id as a unit name can carry it: slug's letters, digits and dashes, cut to SLUG_LIMIT.
// `dashboard:3` and `Dashboard 3` both come out `dashboard-3`.
export function scopeSlug(id: string): string {
  return slug(id).slice(0, SLUG_LIMIT).replace(/-+$/, '') || 'unnamed';
}
