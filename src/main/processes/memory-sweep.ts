import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { MAIN_INDEX, paneFromId, terminalId } from '../../shared/panes/terminals';
import { drawnMemory, type MemorySnapshot } from '../../shared/processes/scope-memory';
import { AGENTS_SLICE, sliceOf } from './scope';
import { capShown, cgroupFile } from './out-of-memory';

// The memory each recorded scope holds, read from its memory.current every few seconds and handed to
// the window by terminal id, and each agent scope's kills for memory (memory.events), told to its
// project's main. Small files per scope (memory.current, memory.high, memory.events); a scope that has
// ended, or that a pane host from an older build never started, has no file and is left out.
// docs/processes/README.md.

const MEMORY_SWEEP_MS = 5_000;

// Where the user's manager keeps its cgroups: `user@<uid>.service` under the user's slice.
export function userServiceCgroup(uid: number): string {
  return `/sys/fs/cgroup/user.slice/user-${uid}.slice/user@${uid}.service`;
}

// Every recorded scope of an open project, by the terminal id the window draws it on: a pane's shell
// under its own id, a worker screen's session under its pane's, a page's main session under the page's
// main (`<slot>:0`). `paneOf` is the worker screen running under a session's key, if any.
export function recordedUnits(
  paneUnits: Iterable<[string, string]>, sessionUnits: Iterable<[number, string]>,
  paneOf: (key: number) => string | undefined, isOpen: (slot: number) => boolean,
): [string, string][] {
  const sessions = [...sessionUnits].map(([key, unit]): [string, string] => [paneOf(key) ?? terminalId(key, MAIN_INDEX), unit]);
  return [...paneUnits, ...sessions].filter(([id]) => isOpen(paneFromId(id).slot));
}

// The scope of every session running now, by slot or screen key. One with no unit (unscoped, or
// kept by a screen host from before units were sent) and one whose start failed are left out.
export async function runningUnits(sessions: Iterable<[number, Promise<{ unit: string | null }>]>): Promise<[number, string][]> {
  const running = await Promise.all([...sessions].map(async ([key, session]) => [key, (await session.catch(() => null))?.unit] as const));
  return running.filter((entry): entry is [number, string] => entry[1] != null);
}

// `units` is every scope recorded for an open project's panes and sessions, by terminal id: a pane
// can have two (a worker screen's shell and its session), and they are added up.
export async function readMemory(root: string, units: Iterable<[string, string]>): Promise<MemorySnapshot> {
  const snapshot: MemorySnapshot = {};
  await Promise.all([...units].map(async ([id, unit]) => {
    const slice = sliceOf(unit);
    if (slice === null) return;
    const folder = path.join(root, slice, unit);
    let bytes: number;
    let high: number | null;
    try {
      // memory.high is the cap the kernel holds the scope to now, `max` for none.
      const [current, cap] = await Promise.all(['memory.current', 'memory.high'].map(async (file) => (await readFile(path.join(folder, file), 'utf8')).trim()));
      bytes = Number(current);
      high = cap === 'max' ? null : Number(cap);
    } catch {
      return;
    }
    if (!Number.isFinite(bytes)) return;
    const before = snapshot[id];
    snapshot[id] = { bytes: (before?.bytes ?? 0) + bytes, high: before?.high ?? (Number.isFinite(high) ? high : null) };
  }));
  return snapshot;
}

// A scope's memory.events counts: `kills` (oom_kill) counts every process killed in it for memory,
// whichever limit was reached, the agents slice's or the machine's included; `atCap` (oom) counts only
// the scope's own memory.max being reached.
export type KillCounts = { kills: number; atCap: number };

// What the sweep last read of each agent scope's kills, by unit.
type KillsSeen = Map<string, KillCounts>;

// A scope the kernel killed in since the last sweep: how many kills, and whether its own cap was reached.
export type RisenKill = { id: string; unit: string; kills: number; atCap: boolean };

// The agent scopes the kernel has killed in since the last sweep, from `counts` (terminal id, unit,
// counts now), and `counts` as the next sweep's `seen`. A scope seen for the first time is its
// starting count, not a rise: a launch that adopts a kept pane would otherwise report its old kills again.
// ponytail: a kill while the app was closed is never told; the journal holds it (out-of-memory.ts).
export function risenKills(seen: KillsSeen, counts: readonly [string, string, KillCounts][]): { risen: RisenKill[]; seen: KillsSeen } {
  const risen = counts.flatMap(([id, unit, now]): RisenKill[] => {
    const earlier = seen.get(unit);
    return earlier !== undefined && now.kills > earlier.kills ? [{ id, unit, kills: now.kills - earlier.kills, atCap: now.atCap > earlier.atCap }] : [];
  });
  return { risen, seen: new Map(counts.map(([, unit, now]) => [unit, now])) };
}

// What main reads when the kernel kills in one of its project's agent scopes: whose, how many, at its
// `cap` or, for null, under it with the agents slice full, and what the agent was or was not told
// (killed-at-cap.ts tells a Bash call it killed).
export function capKillText(id: string, unit: string, kills: number, cap: string | null): string {
  const whose = paneFromId(id).index === MAIN_INDEX ? 'your own scope' : `pane ${id}'s scope`;
  const where = cap === null ? 'under its own cap: the agents together filled the memory they share, so fewer busy panes'
    + ' at once makes room' : `at its ${cap} cap`;
  return `Memory: the kernel killed ${kills === 1 ? 'a process' : `${kills} processes`} in ${whose} (${unit}) ${where}.`
    + ' A Bash call it killed was told to send a whole suite, build or typecheck to the job queue;'
    + ' if what it killed was the agent\'s own (Claude, an MCP server, its language server), the agent may have stopped or lost a tool.';
}

// The scope's memory.events counts, or null where they cannot be read: a scope that has ended.
async function killCounts(folder: string): Promise<KillCounts | null> {
  const events = await cgroupFile(folder, 'memory.events');
  const [kills, atCap] = ['oom_kill', 'oom'].map((field) => new RegExp(`^${field} (\\d+)$`, 'm').exec(events ?? '')?.[1]);
  return kills === undefined || atCap === undefined ? null : { kills: Number(kills), atCap: Number(atCap) };
}

// Each agent scope's kills since `seen`, told to its project's main; answers the next sweep's `seen`.
// Only agents.slice's scopes are capped; a shell's is not, and a job reports its own end.
async function tellKills(root: string, units: readonly [string, string][], seen: KillsSeen, tell: MemorySweepPorts['killed']): Promise<KillsSeen> {
  const folder = (unit: string) => path.join(root, AGENTS_SLICE, unit);
  const agents = units.filter(([, unit]) => sliceOf(unit) === AGENTS_SLICE);
  const counts = await Promise.all(agents.map(async ([id, unit]) => [id, unit, await killCounts(folder(unit))] as const));
  const next = risenKills(seen, counts.filter((entry): entry is [string, string, KillCounts] => entry[2] !== null));
  for (const { id, unit, kills, atCap } of next.risen) {
    tell(id, capKillText(id, unit, kills, atCap ? capShown(await cgroupFile(folder(unit), 'memory.max')) ?? 'memory' : null));
  }
  return next.seen;
}

export type MemorySweepPorts = {
  root: string;
  units(): Promise<[string, string][]>;
  // Tell the window. Called only for a sweep that moved something on screen.
  publish(snapshot: MemorySnapshot): void;
  // Tell the main of the page the terminal id is on that the kernel killed in that pane's scope.
  killed(id: string, text: string): void;
  // A sweep that threw, held on the bar the way the token sweep's is (main.ts).
  sweepFailed(error: unknown): void;
};

function sweepLater(tick: () => void): void {
  setTimeout(tick, MEMORY_SWEEP_MS).unref();
}

// The sweep: nothing at all off Linux, where no scope is ever recorded. Published only when what the
// window draws of it changed, so an idle machine sends nothing; what it returns is the window's first read,
// so a window that opens after the last change still has every figure. A test passes its own platform
// and runs `later`'s tick by hand.
export function memorySweep(ports: MemorySweepPorts, platform: NodeJS.Platform = process.platform, later = sweepLater): () => MemorySnapshot {
  let latest: MemorySnapshot = {};
  if (platform !== 'linux') return () => latest;
  let drawn = drawnMemory(latest);
  let kills: KillsSeen = new Map();
  const tick = (): Promise<void> => ports.units().then(async (units) => {
    const [snapshot, seen] = await Promise.all([readMemory(ports.root, units), tellKills(ports.root, units, kills, ports.killed)]);
    kills = seen;
    return snapshot;
  }).then((snapshot) => {
    latest = snapshot;
    const next = drawnMemory(snapshot);
    if (next === drawn) return;
    drawn = next;
    ports.publish(snapshot);
  }).catch(ports.sweepFailed).finally(() => { later(() => void tick()); });
  void tick();
  return () => latest;
}
