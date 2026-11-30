// What one agent's scope may hold, as settings.json's `agents` section holds it and a project's
// `agents` entry in projects.yaml overrides it field by field (docs/processes, processes-decision-1):
// the memory the kernel starts reclaiming at, the memory it kills at, and how many tasks (processes
// and threads) the scope may run. Read when a scope starts, so a change applies to the next agent
// started, never to one running.

// memoryHighGigabytes: MemoryHigh, past which the kernel slows the agent by reclaiming from it.
// memoryMaxGigabytes: MemoryMax, at which the kernel kills the largest process in the scope.
// tasksMax: TasksMax, past which a fork or a new thread fails.
export type AgentCaps = { memoryHighGigabytes: number; memoryMaxGigabytes: number; tasksMax: number };

// Measured on 2026-11-30 (research d3662716): a light pane holds 0.5-1G, about 2G in new-crm where
// Claude Code's tsserver alone is 1.7G, so 3G leaves a commit's pre-commit tsc room before reclaim
// and 4G before a kill. The busiest scope peaked at 681 tasks.
export const DEFAULT_AGENT_CAPS: AgentCaps = { memoryHighGigabytes: 3, memoryMaxGigabytes: 4, tasksMax: 1024 };

export type AgentCapField = keyof AgentCaps;

export const AGENT_CAP_FIELDS = Object.keys(DEFAULT_AGENT_CAPS) as AgentCapField[];

// A stored value as its field takes it: the memory a number of gigabytes above 0, the tasks a whole
// number from 1. Undefined for anything else, which reads as the value under it.
export function agentCap(field: AgentCapField, stored: unknown): number | undefined {
  if (typeof stored !== 'number' || !Number.isFinite(stored) || stored <= 0) return undefined;
  return field === 'tasksMax' && !Number.isInteger(stored) ? undefined : stored;
}

// settings.json's section over the defaults, field by field, a hand-edited high mark above the max
// held to it (underMax), so the settings screen never starts from a pair its rows would refuse.
export function parseAgentCaps(stored: Record<string, unknown>): AgentCaps {
  const read = (field: AgentCapField) => agentCap(field, stored[field]) ?? DEFAULT_AGENT_CAPS[field];
  return underMax({ memoryHighGigabytes: read('memoryHighGigabytes'), memoryMaxGigabytes: read('memoryMaxGigabytes'), tasksMax: read('tasksMax') });
}

// A high mark above the max gives no room: the kernel kills at the max before it would slow the agent.
// The settings screen's rows refuse it; settings.json's section as read, and a project's entry, which
// may give one figure over the settings' other, are held to it by underMax.
export function highAboveMax(caps: AgentCaps): boolean {
  return caps.memoryHighGigabytes > caps.memoryMaxGigabytes;
}

// The caps a scope starts with: a high mark above the max reads as the max (docs/projects/README.md).
export function underMax(caps: AgentCaps): AgentCaps {
  return highAboveMax(caps) ? { ...caps, memoryHighGigabytes: caps.memoryMaxGigabytes } : caps;
}

// What the settings screen's row and projects.yaml's reader say a field takes, for their refusals.
export const AGENT_CAP_TAKES: Record<AgentCapField, string> = {
  memoryHighGigabytes: 'a number of gigabytes above 0',
  memoryMaxGigabytes: 'a number of gigabytes above 0',
  tasksMax: 'a whole number from 1',
};
