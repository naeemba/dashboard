// The heap every node process in a capped scope may grow to, so node and the cgroup agree on what a
// process may hold (processes-decision-10). Left to its default, node aborts near 2G whatever its
// scope allows: new-crm's tsc died of the heap at 2.2G in a job capped at 8G, on 2026-11-30.

// The share of a scope's MemoryMax one process's heap may take: the rest is the process's memory
// outside the heap, and the scope's other processes. 0.6 keeps a job's 6144M of 10G, the heap new-crm's
// tsc was measured to need.
const HEAP_SHARE = 0.6;

// Names the heap flag a scope set, so a scope started from inside another (a job asked from an
// agent's pane, which hands the job its whole environment) replaces the outer scope's flag rather
// than reading it as the asker's own.
export const HEAP_MARK = 'DASHBOARD_NODE_HEAP';

export type Environment = Readonly<Record<string, string | undefined>>;

// The heap flag a scope with this MemoryMax sets.
export const nodeHeapFlag = (maxGigabytes: number) => `--max-old-space-size=${Math.floor(maxGigabytes * 1024 * HEAP_SHARE)}`;

// The vitest workers a scope with this MemoryMax runs: one per 2G, at least one, as a 4G agent's run
// of a few files forked 4 of up to 877M beside Claude and was killed at its cap (scope.ts).
export const testWorkers = (maxGigabytes: number) => Math.max(1, Math.floor(maxGigabytes / 2));

// What a scope with this MemoryMax starts its command with: the heap flag first in NODE_OPTIONS,
// so a --max-old-space-size the environment already carries, later in it, wins; an outer scope's
// flag, named by HEAP_MARK, dropped.
export function nodeHeapEnvironment(maxGigabytes: number, environment: Environment): Record<string, string> {
  const flag = nodeHeapFlag(maxGigabytes);
  const words = (environment.NODE_OPTIONS ?? '').split(' ');
  const inherited = environment[HEAP_MARK] === undefined ? -1 : words.indexOf(environment[HEAP_MARK]);
  const own = words.filter((_, index) => index !== inherited).join(' ').trim();
  return { NODE_OPTIONS: own === '' ? flag : `${flag} ${own}`, [HEAP_MARK]: flag };
}
