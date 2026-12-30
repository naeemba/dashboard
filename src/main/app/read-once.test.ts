import { describe, expect, it } from 'vitest';
import { codeOf, sourceFiles } from '../testing/source-files';
import { readKept, readOnce, readUntilAnswered, readWithCoolDown } from './read-once';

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

  it('shares a read under way between the callers that ask during it', async () => {
    let runs = 0;
    const read = readUntilAnswered(() => Promise.resolve({ ok: false, output: `${++runs}` }));
    expect(await Promise.all([read(), read()])).toEqual([{ ok: false, output: '1' }, { ok: false, output: '1' }]);
    expect(await read()).toEqual({ ok: false, output: '2' });
  });
});

describe('readWithCoolDown', () => {
  it('answers a failed read at once, reading again behind it at most once per cool-down', async () => {
    let runs = 0;
    let clock = 0;
    const read = readWithCoolDown(() => Promise.resolve({ ok: ++runs > 2, output: `${runs}` }), 60_000, () => clock);
    expect(await read()).toEqual({ ok: false, output: '1' });
    expect(await read()).toEqual({ ok: false, output: '1' });
    expect(runs).toBe(1);
    clock = 60_000;
    expect(await read()).toEqual({ ok: false, output: '1' });
    expect(runs).toBe(2);
    expect(await read()).toEqual({ ok: false, output: '2' });
    clock = 120_000;
    await read();
    expect(await read()).toEqual({ ok: true, output: '3' });
    clock = 999_999;
    expect(await read()).toEqual({ ok: true, output: '3' });
    expect(runs).toBe(3);
  });

  it('has the callers asking during the first read share it', async () => {
    let runs = 0;
    const read = readWithCoolDown(() => Promise.resolve({ ok: true, output: `${++runs}` }), 60_000);
    expect(await Promise.all([read(), read()])).toEqual([{ ok: true, output: '1' }, { ok: true, output: '1' }]);
    expect(runs).toBe(1);
  });
});

describe('readKept', () => {
  it('keeps each key\'s answer for the time given, then reads it again', async () => {
    let runs = 0;
    let clock = 0;
    const read = readKept((key) => Promise.resolve(`${key}:${++runs}`), 60_000, () => clock);
    expect(await Promise.all([read.of('/a'), read.of('/a'), read.of('/b')])).toEqual(['/a:1', '/a:1', '/b:2']);
    clock = 59_999;
    expect(await read.of('/a')).toBe('/a:1');
    clock = 60_000;
    expect(await read.of('/a')).toBe('/a:3');
  });

  it('reads again after a read that failed or found nothing', async () => {
    const answers = [() => Promise.reject(new Error('no git')), () => Promise.resolve(undefined), () => Promise.resolve('Ada')];
    const read = readKept<string | undefined>(() => answers.shift()!(), 60_000, () => 0);
    await expect(read.of('/a')).rejects.toThrow('no git');
    expect(await read.of('/a')).toBeUndefined();
    expect(await read.of('/a')).toBe('Ada');
  });
});
