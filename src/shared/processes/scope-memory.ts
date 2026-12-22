import { formatSize } from '../ship/git-worktrees';

// What each pane's and session's systemd scope holds in memory, as main reads it from the scope's
// memory.current (src/main/processes/memory-sweep.ts) and the manager's rows and the status bar print
// it. docs/processes/README.md says which scopes count toward which pane.

// `bytes` is every recorded scope of the pane added up: a worker screen's hidden shell and its
// session. `cap` is the MemoryMax of the one capped among them, or null when none is capped (a user's
// shell, the editor). `nearSince` is when a sweep first found it near its cap (nearCap), by main's
// clock, kept while it stays near: the manager's Needs you ages the pane from it.
export type PaneMemory = { bytes: number; cap: number | null; nearSince?: number };

// By terminal id (`<slot>:<index>`, main's session at index 0). A pane with no scope recorded (a mac,
// Windows, a pane host from before scopes) is not in it.
export type MemorySnapshot = Record<string, PaneMemory>;

// How close to MemoryMax counts as near: at it the kernel kills the scope's largest process
// (processes-decision-11), so the mark goes up while there is still room to act on it.
const NEAR_CAP = 0.8;

export function nearCap(memory: PaneMemory | undefined): memory is PaneMemory & { cap: number } {
  return memory !== undefined && memory.cap !== null && memory.bytes >= memory.cap * NEAR_CAP;
}

// The snapshot with each pane near its cap stamped with when it first was, from the sweep before. A
// pane that drops below loses the stamp, so one that climbs back is stamped anew.
export function withNearSince(previous: MemorySnapshot, snapshot: MemorySnapshot, now: number): MemorySnapshot {
  return Object.fromEntries(Object.entries(snapshot).map(([id, memory]) => (
    [id, nearCap(memory) ? { ...memory, nearSince: previous[id]?.nearSince ?? now } : memory]
  )));
}

// What the window draws of a snapshot, so a sweep that moved nothing on screen sends nothing. Sorted
// by id, since the sweep fills the snapshot in whatever order its reads finish.
export function drawnMemory(snapshot: MemorySnapshot): string {
  return JSON.stringify(Object.entries(snapshot).sort(([left], [right]) => left.localeCompare(right)).map(([id, memory]) => [id, memoryText(memory), nearCap(memory)]));
}

// A figure of gigabytes as a notice names it: `6G`, `3.1G`. The job queue's and the memory cap's.
export const gigabytes = (value: number) => `${Number(value.toFixed(1))}G`;

// What a row or the status bar prints: the figure in the worktree Size column's spelling, and the cap
// beside it once it is near (`5.1 GB of 6.0 GB`), so the mark says how close rather than only that it is.
export function memoryText(memory: PaneMemory | undefined): string {
  if (memory === undefined) return '';
  const figure = formatSize(memory.bytes);
  return nearCap(memory) ? `${figure} of ${formatSize(memory.cap)}` : figure;
}
