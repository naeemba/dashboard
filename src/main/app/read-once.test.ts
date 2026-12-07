import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';
import { readOnce, readUntilAnswered } from './read-once';

describe('readOnce', () => {
  it('runs the reader once, on the first ask, for concurrent and later callers', async () => {
    let runs = 0;
    const read = readOnce(() => Promise.resolve(`/bin:${++runs}`));
    expect(runs).toBe(0);
    expect(await Promise.all([read(), read()])).toEqual(['/bin:1', '/bin:1']);
    expect(await read()).toBe('/bin:1');
    expect(runs).toBe(1);
  });

  // A promise kept for the life of the app is readOnce's job. The in-flight shares that clear on settle
  // (`| null`, reset in a `finally`) are a different job and pass.
  it('is the only promise kept once and for all in src/main', () => {
    const memo = /let \w+: Promise<.*> \| undefined/;
    const copies = sourceFiles('src/main').filter((file) => file !== 'src/main/app/read-once.ts' && memo.test(codeOf(file)));
    expect(copies).toEqual([]);
  });
});

describe('readUntilAnswered', () => {
  it('reads again after a failed answer', async () => {
    let runs = 0;
    const read = readUntilAnswered(() => Promise.resolve({ ok: ++runs > 1, output: `${runs}` }));
    expect(await read()).toEqual({ ok: false, output: '1' });
    expect(await read()).toEqual({ ok: true, output: '2' });
  });

  it('keeps an ok answer for every caller after', async () => {
    let runs = 0;
    const read = readUntilAnswered(() => Promise.resolve({ ok: true, output: `${++runs}` }));
    expect(await read()).toEqual({ ok: true, output: '1' });
    expect(await read()).toEqual({ ok: true, output: '1' });
    expect(runs).toBe(1);
  });
});
