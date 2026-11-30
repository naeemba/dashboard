import { describe, expect, it } from 'vitest';
import { parentOf, procProcesses, terminalOf } from './process-table';

// /proc is Linux's: elsewhere every reading answers that it has nothing to say.
describe.skipIf(process.platform !== 'linux')('the process table', () => {
  it('lists this process, its parent and no terminal for a pid that is gone', () => {
    expect(procProcesses()?.some((each) => each.pid === process.pid)).toBe(true);
    expect(parentOf(process.pid)).toBe(process.ppid);
    expect(parentOf(2 ** 30)).toBeNull();
    expect(terminalOf(2 ** 30)).toBeNull();
  });
});
