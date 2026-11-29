import { describe, expect, it } from 'vitest';
import { readOnce } from './read-once';

describe('readOnce', () => {
  it('runs the reader once, on the first ask, for concurrent and later callers', async () => {
    let runs = 0;
    const read = readOnce(() => Promise.resolve(`/bin:${++runs}`));
    expect(runs).toBe(0);
    expect(await Promise.all([read(), read()])).toEqual(['/bin:1', '/bin:1']);
    expect(await read()).toBe('/bin:1');
    expect(runs).toBe(1);
  });
});
