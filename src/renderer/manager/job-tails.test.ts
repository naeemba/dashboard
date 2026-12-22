import { describe, expect, it, vi } from 'vitest';
import { JOB_PREVIEW_LINES, jobTails } from './job-tails';

const settle = () => new Promise((resolve) => { setImmediate(resolve); });

describe('jobTails', () => {
  it('reads a job once, answers undefined until it lands, then redraws with its lines', async () => {
    const read = vi.fn(async () => ({ lines: ['FAIL a.test.ts'] }));
    const onRead = vi.fn();
    const tailOf = jobTails(read, onRead);
    expect(tailOf('j1')).toBeUndefined();
    expect(tailOf('j1')).toBeUndefined();
    await settle();
    expect(tailOf('j1')).toEqual({ kind: 'lines', lines: ['FAIL a.test.ts'] });
    expect(read).toHaveBeenCalledTimes(1);
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('keeps only the last lines the column has room for, where a failure is', async () => {
    const lines = Array.from({ length: 30 }, (_, index) => `line ${index + 1}`);
    const tailOf = jobTails(async () => ({ lines }), () => {});
    tailOf('j1');
    await settle();
    expect(tailOf('j1')).toEqual({ kind: 'lines', lines: lines.slice(-JOB_PREVIEW_LINES) });
  });

  it('keeps a job the queue no longer keeps, and a read that failed, without asking again', async () => {
    const read = vi.fn(async (id: string) => {
      if (id === 'j2') throw new Error('no handler');
      return null;
    });
    const onRead = vi.fn();
    const tailOf = jobTails(read, onRead);
    tailOf('j1');
    tailOf('j2');
    await settle();
    expect(onRead).toHaveBeenCalledTimes(2);
    expect(tailOf('j1')).toEqual({ kind: 'gone' });
    expect(tailOf('j2')).toEqual({ kind: 'failed', reason: expect.stringContaining('no handler') });
    expect(read).toHaveBeenCalledTimes(2);
  });
});
