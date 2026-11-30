import { describe, expect, it } from 'vitest';
import { runningProcess } from '../workflow/running-app-guard';
import { outsideRuns, type ProcessReading } from './job-gate';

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
