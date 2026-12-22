import { describe, expect, it } from 'vitest';
import { neverWithin } from './until';

describe('neverWithin', () => {
  it('passes a window in which the condition stays false', async () => {
    await expect(neverWithin(20, () => false)).resolves.toBeUndefined();
  });

  it('fails once the condition turns true inside the window', async () => {
    const start = Date.now();
    await expect(neverWithin(1000, () => Date.now() - start > 30)).rejects.toThrow('It happened within 1000 ms');
  });
});
