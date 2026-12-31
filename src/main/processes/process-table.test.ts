import { describe, expect, it } from 'vitest';
import { parentOf, procProcesses, procProcessesInTurns, terminalOf } from './process-table';

// /proc is Linux's: elsewhere every reading answers that it has nothing to say.
describe.skipIf(process.platform !== 'linux')('the process table', () => {
  it('lists this process, its parent and no terminal for a pid that is gone', () => {
    expect(procProcesses()?.some((each) => each.pid === process.pid)).toBe(true);
    expect(parentOf(process.pid)).toBe(process.ppid);
    expect(parentOf(2 ** 30)).toBeNull();
    expect(terminalOf(2 ** 30)).toBeNull();
  });

  it('leaves out no process when it is read in turns', async () => {
    const pids = () => procProcesses()?.map((each) => each.pid) ?? [];
    const before = pids();
    const inTurns = new Set((await procProcessesInTurns())?.map((each) => each.pid));
    // Only a process there both before and after was surely there during the read.
    const after = new Set(pids());
    expect(before.filter((pid) => after.has(pid) && !inTurns.has(pid))).toEqual([]);
  });
});
