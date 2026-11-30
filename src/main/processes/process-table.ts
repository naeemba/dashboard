import { readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { runningProcess, type RunningProcess } from '../workflow/running-app-guard';

// The machine's processes as /proc shows them, for the guards a hook runs (guard-program.ts) and the
// job queue's gate (jobs/job-gate.ts). Each reading answers null, or leaves a process out, where /proc
// has nothing to say: a mac has no /proc, and a process can end while it is read.

// Every process /proc shows, or null where there is no /proc (a mac).
// ponytail: a mac has no /proc, so there a kill is judged by the names it carries, and the job gate
// counts only its own jobs.
export function procProcesses(): RunningProcess[] | null {
  let pids: string[];
  try {
    pids = readdirSync('/proc').filter((name) => /^\d+$/.test(name));
  } catch {
    return null;
  }
  return pids.flatMap((pid) => {
    try {
      const argv = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').filter(Boolean);
      return [runningProcess(Number(pid), readFileSync(`/proc/${pid}/comm`, 'utf8').trim(), argv)];
    } catch {
      return [];
    }
  });
}

// The terminal a process reads its input from (`/dev/pts/3`), or null for none or where /proc hides it.
export function terminalOf(pid: number): string | null {
  try {
    const input = readlinkSync(`/proc/${pid}/fd/0`);
    return /^\/dev\/(?:pts\/|tty)/.test(input) ? input : null;
  } catch {
    return null;
  }
}

// A process's parent, or null where /proc hides it. The fourth field of `stat`, read past the command
// name in parentheses, which may itself hold spaces and parentheses.
export function parentOf(pid: number): number | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
    return Number.isInteger(parent) ? parent : null;
  } catch {
    return null;
  }
}

// A process's environment, `NAME=value` each, or none where /proc hides it (another user's, or one
// ended while read).
export function environmentOf(pid: number): string[] {
  try {
    return readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').filter(Boolean);
  } catch {
    return [];
  }
}
