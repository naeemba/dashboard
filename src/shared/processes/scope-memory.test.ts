import { describe, expect, it } from 'vitest';
import { drawnMemory, memoryText, nearCap, withNearSince } from './scope-memory';

const GIB = 1024 ** 3;
const MIB = 1024 ** 2;

describe('nearCap', () => {
  it('marks a capped scope from 80% of its MemoryMax', () => {
    expect(nearCap({ bytes: 4.7 * GIB, cap: 6 * GIB })).toBe(false);
    expect(nearCap({ bytes: 4.9 * GIB, cap: 6 * GIB })).toBe(true);
  });

  it('never marks an uncapped scope, however big', () => {
    expect(nearCap({ bytes: 30 * GIB, cap: null })).toBe(false);
    expect(nearCap(undefined)).toBe(false);
  });
});

describe('memoryText', () => {
  it('names the cap beside the figure once it is near', () => {
    expect(memoryText({ bytes: 2.1 * GIB, cap: 6 * GIB })).toBe('2.1 GB');
    expect(memoryText({ bytes: 640 * MIB, cap: null })).toBe('640 MB');
    expect(memoryText({ bytes: 5.1 * GIB, cap: 6 * GIB })).toBe('5.1 GB of 6.0 GB');
    expect(memoryText(undefined)).toBe('');
  });
});

describe('drawnMemory', () => {
  it('is the same for two readings that draw the same, and differs once a figure moves', () => {
    expect(drawnMemory({ '3:1': { bytes: 2.10 * GIB, cap: null } })).toBe(drawnMemory({ '3:1': { bytes: 2.11 * GIB, cap: null } }));
    expect(drawnMemory({ '3:1': { bytes: 2.1 * GIB, cap: null } })).not.toBe(drawnMemory({ '3:1': { bytes: 2.3 * GIB, cap: null } }));
  });

  it('does not depend on the order the reads finished in', () => {
    const one = { bytes: GIB, cap: null };
    const two = { bytes: 2 * GIB, cap: null };
    expect(drawnMemory({ '3:1': one, '3:2': two })).toBe(drawnMemory({ '3:2': two, '3:1': one }));
  });
});

describe('withNearSince', () => {
  const near = { bytes: 5e9, cap: 6e9 };
  const below = { bytes: 1e9, cap: 6e9 };

  it('stamps a pane when it first goes near its cap and keeps that stamp while it stays near', () => {
    const first = withNearSince({}, { '1:1': near, '1:2': below }, 100);
    expect(first).toEqual({ '1:1': { ...near, nearSince: 100 }, '1:2': below });
    expect(withNearSince(first, { '1:1': near }, 200)['1:1'].nearSince).toBe(100);
  });

  it('stamps it anew when it climbs back after dropping below', () => {
    const dropped = withNearSince(withNearSince({}, { '1:1': near }, 100), { '1:1': below }, 200);
    expect(dropped['1:1'].nearSince).toBeUndefined();
    expect(withNearSince(dropped, { '1:1': near }, 300)['1:1'].nearSince).toBe(300);
  });
});
