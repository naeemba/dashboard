import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { probe } from './launch-scopes';
import { gigabytes } from '../../shared/processes/scope-memory';
import type { Probe } from './scope-support';

// Whether the kernel killed a process in one of the app's scopes for memory, read back from the user
// journal: the scope itself may be gone by the time anyone asks (`--collect`), and its memory.events
// with it, but the line the user manager logs for each kill stays. One function for every asker: an
// agent that died (chat-sessions.ts, a terminal agent pane's death in dead-agent.ts) now, a job killed inside a
// live pane later. docs/processes/README.md, "Out of memory".

// systemd's SD_MESSAGE_UNIT_OUT_OF_MEMORY: "<unit>: The kernel OOM killer killed some processes in this
// unit.", logged with the scope's name in USER_UNIT whatever its OOMPolicy.
export const OUT_OF_MEMORY_MESSAGE = 'fe6faa94e7774663a0da52717891d8ef';

// How long before a death a kill still counts as its cause. The kill and the death are milliseconds
// apart when the agent is the process killed (measured: the line is in the journal by the time
// systemd-run returns).
// ponytail: a tsc killed under a minute before an unrelated crash reads as the crash's cause; the
// kernel log's pid would tell them apart, but only a reader of the kernel log may read it.
const OUT_OF_MEMORY_WINDOW_MS = 60_000;

function outOfMemoryArguments(unit: string, sinceMs: number): string[] {
  return ['--user', '--quiet', '--no-pager', '--output=cat', `--since=@${Math.floor(sinceMs / 1000)}`, `USER_UNIT=${unit}`, `MESSAGE_ID=${OUT_OF_MEMORY_MESSAGE}`];
}

// How many times since `sinceMs` the kernel killed processes in `unit` for memory: 0 for no unit (an
// unscoped process, every one off Linux) and for a journal that would not answer.
export async function outOfMemoryKills(unit: string | null, sinceMs: number, journal: Probe = probe): Promise<number> {
  if (unit === null) return 0;
  const output = await journal('journalctl', outOfMemoryArguments(unit, sinceMs));
  return output === null ? 0 : output.split('\n').filter((line) => line.trim() !== '').length;
}

// Why an agent that has just ended ended, when it was memory: the sentence its screen and its main's
// notice carry, or null.
export async function outOfMemoryEnding(unit: string | null, endedAt: number, journal?: Probe): Promise<string | null> {
  const kills = await outOfMemoryKills(unit, endedAt - OUT_OF_MEMORY_WINDOW_MS, journal);
  return kills === 0 ? null : `out of memory: the kernel killed processes in its scope (${unit}) at its memory cap`;
}

// A scope's memory.max as a notice names it: `4G`, `6.5G`, or null for none.
export function capShown(memoryMax: string | null): string | null {
  const bytes = Number(memoryMax);
  return memoryMax === null || !Number.isFinite(bytes) || bytes <= 0 ? null : gigabytes(bytes / 2 ** 30);
}

// One of a scope's cgroup files (`memory.max`, `memory.peak`), trimmed, or null where it cannot be
// read: a scope that has ended, a kernel without the file.
export async function cgroupFile(folder: string, file: string): Promise<string | null> {
  return readFile(path.join(folder, file), 'utf8').then((text) => text.trim(), () => null);
}

// How near its memory.max a scope's memory.peak counts as having reached it: the kernel reclaims and
// kills when a charge would cross the max, so usage stops a few pages short of it.
const REACHED = 0.98;

// Whether a kill in a scope was its own cap's: its peak reached its max. A kill forced by the agents
// slice's MemoryMax, or a machine-wide one, counts in the scope's journal lines and its oom_kill too,
// with the scope's own usage under its cap.
// ponytail: the peak is the scope's lifetime one, so a slice-full kill after an earlier one at the cap
// still reads as the cap's; a memory.peak reset per call would tell them apart.
export function reachedCap(peak: string | null, memoryMax: string | null): boolean {
  const [held, cap] = [Number(peak), Number(memoryMax)];
  return peak !== null && memoryMax !== null && Number.isFinite(held) && Number.isFinite(cap) && cap > 0 && held >= cap * REACHED;
}

// A session's error as its screen shows it and its main's notice carries it: what it `said`, then the
// memory when the kernel killed in its scope as it ended. The CLI's own error says only that it was
// killed.
export async function endedWith(said: string, unit: string | null, endedAt: number, journal?: Probe): Promise<string> {
  const ending = await outOfMemoryEnding(unit, endedAt, journal);
  return ending === null ? said : `${said} (${ending})`;
}
