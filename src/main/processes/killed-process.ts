import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { probe } from './launch-scopes';
import { gigabytes } from '../../shared/processes/scope-memory';
import type { Probe } from './scope-support';

// Which process the kernel killed for memory in an agent's scope, for the notice main reads and the
// friction log's `memory-kill` entry (memory-sweep.ts). The kernel's own line names its pid, its name
// and what it held; its command line is gone with it, so the sweep keeps each scope's from its last
// look. The name alone told nobody anything: the two kills of 2026-12-03 and 12-04 were `MainThread`,
// which is what node calls its main thread, and the kernel's task list showed each was the vitest an
// agent's `npx vitest` had started. docs/processes/README.md, "Out of memory".

export type KilledProcess = { pid: number; name: string; residentKb: number };

// The processes the kernel killed in `unit`, oldest first, from the kernel log's text: its `oom-kill:`
// line names the scope (`task_memcg=…/<unit>`) and the pid, the `Killed process` line after it what the
// pid held.
export function killedIn(kernel: string, unit: string): KilledProcess[] {
  const inUnit = new Set<number>();
  const killed: KilledProcess[] = [];
  for (const line of kernel.split('\n')) {
    const chosen = /task_memcg=[^,]*\/([^/,]+),task=.*,pid=(\d+),/.exec(line);
    if (chosen !== null && chosen[1] === unit) inUnit.add(Number(chosen[2]));
    const done = /Killed process (\d+) \((.*)\) total-vm:\d+kB, anon-rss:(\d+)kB/.exec(line);
    if (done !== null && inUnit.has(Number(done[1]))) killed.push({ pid: Number(done[1]), name: done[2], residentKb: Number(done[3]) });
  }
  return killed;
}

const LONGEST_SHOWN = 300;

// What the notice adds: each process killed, by pid, name and size, with its command line from the
// sweep's last look at its scope. '' when the kernel log could not be read.
export function killedText(killed: readonly KilledProcess[], commandLines: ReadonlyMap<number, string> | undefined): string {
  return killed.map(({ pid, name, residentKb }) => {
    const line = commandLines?.get(pid);
    const what = name === 'MainThread' ? 'MainThread, a node process' : name;
    const shown = line === undefined ? 'started and killed between two looks, so its command line was not seen'
      : line.length > LONGEST_SHOWN ? `${line.slice(0, LONGEST_SHOWN)}…` : line;
    return ` It killed pid ${pid} (${what}, ${gigabytes(residentKb / 2 ** 20)}): ${shown}.`;
  }).join('');
}

// What the sweep reads of the machine for it, passed in so a test can stand in for it.
export type KilledMachine = {
  // The kernel log since `sinceMs`, or null where it cannot be read.
  kernel(sinceMs: number): Promise<string | null>;
  // A process's command line, or null once it has gone.
  commandLine(pid: number): Promise<string | null>;
};

export const killedMachine = (journal: Probe = probe): KilledMachine => ({
  kernel: (sinceMs) => journal('journalctl', ['-k', '--quiet', '--no-pager', '--output=cat', `--since=@${Math.floor(sinceMs / 1000)}`]),
  commandLine: (pid) => readFile(`/proc/${pid}/cmdline`, 'utf8').then((text) => text.split('\0').filter((word) => word !== '').join(' '), () => null),
});

// The command line of every process in the scope's cgroup folder now, by pid, read only for a pid not
// in `known`, the last look's: a sweep every few seconds reads one file a scope and the new processes.
export async function scopeCommandLines(
  folder: string, known: ReadonlyMap<number, string> | undefined, machine: KilledMachine,
): Promise<Map<number, string>> {
  const procs = await readFile(path.join(folder, 'cgroup.procs'), 'utf8').catch(() => '');
  const pids = procs.split('\n').filter((line) => line.trim() !== '').map(Number);
  const read = await Promise.all(pids.map(async (pid) => [pid, known?.get(pid) ?? await machine.commandLine(pid)] as const));
  return new Map(read.filter((entry): entry is readonly [number, string] => entry[1] !== null));
}
