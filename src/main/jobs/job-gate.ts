import os from 'node:os';
import { commandProgram, runsHeavy, shownCommand } from '../workflow/heavy-runs';
import type { RunningProcess } from '../workflow/running-app-guard';
import { parentOf, procProcessesInTurns, terminalOf } from '../processes/process-table';
import type { MachineReading, OutsideRun } from './jobs';

// What the job queue's gate reads of the machine at one look (jobs.ts's machineHold decides on it): the
// cores, the 1-minute load, the memory available, and the heavy runs going outside the queue, read off
// /proc by the same rule the guard refuses one by (heavy-runs.ts's runsHeavy). A run outside the queue
// is a terminal of your own, a git hook's typecheck, an agent of a session the app did not start.

// What the reading reads, passed in so a test can stand in for it.
export type ProcessReading = {
  listProcesses(): readonly RunningProcess[] | null;
  parent(pid: number): number | null;
  // The terminal a process reads its input from, or null for none.
  terminal(pid: number): string | null;
};

// How far up a process's parents the reading walks before it gives up: deeper than any real tree.
const DEEPEST = 64;

// Bare `vitest`, `vitest watch` or `vitest dev` on a terminal is watch mode with no flag saying so, and
// never ends; with no terminal it runs once. Its terminal is answered, so the package manager that
// started it there (`pnpm test` for a `"test": "vitest"` script) is read as the same watch.
function watchTerminal(process: RunningProcess, reading: ProcessReading): string | null {
  const program = commandProgram(process.argv);
  if (program?.name !== 'vitest' || program.rest.some((word) => word !== 'watch' && word !== 'dev')) return null;
  if (program.after.some((word) => word === '--run' || word === '--watch=false')) return null;
  return reading.terminal(process.pid);
}

// The heavy runs going outside the queue, one per run: a process that runs heavy, and is neither a job's
// (`jobPids`, each job's shell, and everything under it) nor under another heavy process, which is the
// same run (`pnpm check` and the tsc and vitest it starts). A watch on a terminal is no run.
export function outsideRuns(reading: ProcessReading, jobPids: ReadonlySet<number>): OutsideRun[] {
  const processes = reading.listProcesses() ?? [];
  const watching = new Set(processes.map((process) => watchTerminal(process, reading)).filter((terminal) => terminal !== null));
  const heavy = processes.filter((process) => runsHeavy(process.argv) && !watching.has(reading.terminal(process.pid) ?? ''));
  const heavyPids = new Set(heavy.map((process) => process.pid));
  const underRun = (pid: number): boolean => {
    let at = reading.parent(pid);
    for (let depth = 0; at !== null && at > 1 && depth < DEEPEST; depth += 1) {
      if (jobPids.has(at) || heavyPids.has(at)) return true;
      at = reading.parent(at);
    }
    return false;
  };
  return heavy
    .filter((process) => !jobPids.has(process.pid) && !underRun(process.pid))
    .map((process) => ({ pid: process.pid, command: shownCommand(process) }));
}

// The machine now. os.freemem() is MemAvailable on Linux, what the kernel can give without swapping.
// ponytail: off Linux there is no /proc, so only the queue's own jobs take slots there.
export async function readMachine(jobPids: ReadonlySet<number>): Promise<MachineReading> {
  const processes = await procProcessesInTurns();
  return {
    cores: os.availableParallelism(),
    load: os.loadavg()[0],
    availableGigabytes: os.freemem() / 1024 ** 3,
    outside: outsideRuns({ listProcesses: () => processes, parent: parentOf, terminal: terminalOf }, jobPids),
  };
}
