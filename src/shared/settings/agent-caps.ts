// What one agent's scope may hold, as settings.json's `agents` section holds it and a project's
// `agents` entry in projects.yaml overrides it field by field (docs/processes, processes-decision-1):
// the memory the kernel kills its largest process at, and how many tasks (processes and threads) the
// scope may run. Read when a scope starts, so a change applies to the next agent started, never to one
// running.

// memoryMaxGigabytes: MemoryMax, at which the kernel kills the largest process in the scope. The scope
// has no MemoryHigh and no swap (processes-decision-11): it is killed there, never slowed below it.
// tasksMax: TasksMax, past which a fork or a new thread fails.
export type AgentCaps = { memoryMaxGigabytes: number; tasksMax: number };

// Measured on 2026-11-30 (research d3662716): a light pane holds 0.5-1G, about 2G in new-crm where
// Claude Code's tsserver alone is 1.7G, so 4G leaves a commit's pre-commit tsc room before a kill.
// The busiest scope peaked at 681 tasks.
export const DEFAULT_AGENT_CAPS: AgentCaps = { memoryMaxGigabytes: 4, tasksMax: 1024 };

export type AgentCapField = keyof AgentCaps;

export const AGENT_CAP_FIELDS = Object.keys(DEFAULT_AGENT_CAPS) as AgentCapField[];

// The field settings and projects.yaml took before the scopes lost MemoryHigh (processes-decision-11):
// still read, so a file written then stays readable, and never used.
export const RETIRED_AGENT_CAP_FIELD = 'memoryHighGigabytes';

// A stored value as its field takes it: the memory a number of gigabytes above 0, the tasks a whole
// number from 1. Undefined for anything else, which reads as the value under it.
export function agentCap(field: AgentCapField, stored: unknown): number | undefined {
  if (typeof stored !== 'number' || !Number.isFinite(stored) || stored <= 0) return undefined;
  return field === 'tasksMax' && !Number.isInteger(stored) ? undefined : stored;
}

// settings.json's section over the defaults, field by field.
export function parseAgentCaps(stored: Record<string, unknown>): AgentCaps {
  const read = (field: AgentCapField) => agentCap(field, stored[field]) ?? DEFAULT_AGENT_CAPS[field];
  return { memoryMaxGigabytes: read('memoryMaxGigabytes'), tasksMax: read('tasksMax') };
}

// What the settings screen's row and projects.yaml's reader say a field takes, for their refusals.
export const AGENT_CAP_TAKES: Record<AgentCapField, string> = {
  memoryMaxGigabytes: 'a number of gigabytes above 0',
  tasksMax: 'a whole number from 1',
};
