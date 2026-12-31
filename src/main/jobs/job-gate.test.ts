import { describe, expect, it, vi } from 'vitest';
import { runningProcess } from '../workflow/running-app-guard';
import { outsideRuns, readMachine, type ProcessReading } from './job-gate';

// A machine of 500 processes: this one's own, repeated or cut, each still read from the real /proc.
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return {
    ...actual,
    readdirSync: (folder: string) => {
      const pids = actual.readdirSync(folder).filter((name) => /^\d+$/.test(name));
      return Array.from({ length: 500 }, (_, at) => pids[at % pids.length]);
    },
  };
});

// How many turns the event loop took while `work` ran.
async function turnsDuring(work: () => Promise<unknown>): Promise<number> {
  let turns = 0;
  let working = true;
  const turn = () => {
    if (!working) return;
    turns += 1;
    setImmediate(turn);
  };
  setImmediate(turn);
  await work();
  working = false;
  return turns;
}

// A process table: pid, parent, argv, and the terminal it reads from, if any.
function table(rows: [number, number, string[], string?][]): ProcessReading {
  return {
    listProcesses: () => rows.map(([pid, , argv]) => runningProcess(pid, 'node', argv)),
    parent: (pid) => rows.find((row) => row[0] === pid)?.[1] ?? null,
    terminal: (pid) => rows.find((row) => row[0] === pid)?.[3] ?? null,
  };
}

describe('outsideRuns', () => {
  it('counts one run per heavy tree outside the jobs', () => {
    const reading = table([
      [10, 1, ['zsh']],
      [11, 10, ['node', '/n/pnpm.cjs', 'check']],
      [12, 11, ['node', '/n/tsc', '--noEmit']],
      [13, 11, ['node', '/n/vitest.mjs', 'run']],
      [20, 1, ['sh', '-c', 'job']],
      [21, 20, ['node', '/n/pnpm.cjs', 'test']],
      [30, 1, ['node', '/n/vite']],
    ]);
    expect(outsideRuns(reading, new Set([20]))).toEqual([{ pid: 11, command: 'node /n/pnpm.cjs check' }]);
  });

  it('leaves out a vitest watching on a terminal, and the package manager that started it there', () => {
    const reading = table([
      [11, 1, ['node', '/n/pnpm.cjs', 'test'], '/dev/pts/4'],
      [12, 11, ['node', '/n/vitest.mjs'], '/dev/pts/4'],
    ]);
    expect(outsideRuns(reading, new Set())).toEqual([]);
  });

  it('counts nothing where there is no process table', () => {
    expect(outsideRuns({ listProcesses: () => null, parent: () => null, terminal: () => null }, new Set())).toEqual([]);
  });
});

describe.skipIf(process.platform !== 'linux')('readMachine', () => {
  it('gives the event loop several turns while it reads 500 processes', async () => {
    expect(await turnsDuring(() => readMachine(new Set()))).toBeGreaterThanOrEqual(5);
  });
});
