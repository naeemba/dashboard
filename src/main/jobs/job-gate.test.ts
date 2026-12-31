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

// The longest the event loop waited for a turn while `work` ran, in milliseconds.
async function longestHold(work: () => Promise<unknown>): Promise<number> {
  let longest = 0;
  let last = performance.now();
  let working = true;
  const turn = () => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
    if (working) setImmediate(turn);
  };
  setImmediate(turn);
  await work();
  await new Promise((resolve) => { setImmediate(resolve); });
  working = false;
  return longest;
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
  it('holds the event loop for under 10 ms with 500 processes', async () => {
    const holds: number[] = [];
    // The best of 10: a busy machine lengthens one look, never shortens it.
    for (let look = 0; look < 10; look += 1) holds.push(await longestHold(() => readMachine(new Set())));
    expect(Math.min(...holds)).toBeLessThan(10);
  });
});
