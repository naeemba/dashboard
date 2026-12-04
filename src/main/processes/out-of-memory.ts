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
// kernel log's pid would tell them apart (killed-process.ts reads it for the memory sweep's notice).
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

// One of a scope's cgroup files (`memory.max`, `memory.events`), trimmed, or null where it cannot be
// read: a scope that has ended.
export async function cgroupFile(folder: string, file: string): Promise<string | null> {
  return readFile(path.join(folder, file), 'utf8').then((text) => text.trim(), () => null);
}

// A scope's memory.events counts: `kills` (oom_kill) counts every process killed in it for memory,
// whichever limit was reached, the agents slice's or the machine's included; `atCap` (oom) counts only
// the scope's own memory.max being reached. Both are in memory.events on every cgroup v2 kernel.
export type KillCounts = { kills: number; atCap: number };

// The counts in a scope's memory.events text, or null where it could not be read.
export function killCounts(events: string | null): KillCounts | null {
  const [kills, atCap] = ['oom_kill', 'oom'].map((field) => new RegExp(`^${field} (\\d+)$`, 'm').exec(events ?? '')?.[1]);
  return kills === undefined || atCap === undefined ? null : { kills: Number(kills), atCap: Number(atCap) };
}

// Why an end that was not clean ended, when it was memory, or null. A clean end (exit code 0, a session
// that ended without an error) never asks the journal: a plain `exit` costs no journalctl, and a /exit a
// minute after a killed `tsc` is no death from memory. The one rule for every pane and screen that ends.
export async function memoryEnding(clean: boolean, unit: string | null, endedAt: number, journal?: Probe): Promise<string | null> {
  return clean ? null : outOfMemoryEnding(unit, endedAt, journal).catch(() => null);
}

// What was `said` of an end, with the memory after it when memoryEnding found one. The CLI's own error
// says only that it was killed.
export function withEnding(said: string, ending: string | null): string {
  return ending === null ? said : `${said} (${ending})`;
}
