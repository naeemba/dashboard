import { describe, expect, it } from 'vitest';
import { HEAP_MARK, nodeHeapEnvironment, testWorkers } from './node-heap';

describe('nodeHeapEnvironment', () => {
  it("gives node 60% of the scope's MemoryMax, in megabytes", () => {
    expect(nodeHeapEnvironment(10, {})).toEqual({ NODE_OPTIONS: '--max-old-space-size=6144', [HEAP_MARK]: '--max-old-space-size=6144' });
    expect(nodeHeapEnvironment(4, {}).NODE_OPTIONS).toBe('--max-old-space-size=2457');
    expect(nodeHeapEnvironment(6656 / 1024, {}).NODE_OPTIONS).toBe('--max-old-space-size=3993');
  });

  // Node takes the last of a repeated flag, so the asker's own, after the scope's, is the one used.
  it("keeps the environment's NODE_OPTIONS after the flag, so the asker's own heap wins", () => {
    expect(nodeHeapEnvironment(10, { NODE_OPTIONS: '--max-old-space-size=12000 --enable-source-maps' }).NODE_OPTIONS)
      .toBe('--max-old-space-size=6144 --max-old-space-size=12000 --enable-source-maps');
  });

  it("replaces an outer scope's flag, so a job asked from an agent's pane gets the job's heap", () => {
    const agent = nodeHeapEnvironment(4, { NODE_OPTIONS: '--enable-source-maps' });
    expect(nodeHeapEnvironment(10, agent)).toEqual({
      NODE_OPTIONS: '--max-old-space-size=6144 --enable-source-maps', [HEAP_MARK]: '--max-old-space-size=6144',
    });
  });

  it("keeps a flag the asker added after the outer scope's", () => {
    const asker = { NODE_OPTIONS: '--max-old-space-size=2304 --max-old-space-size=9000', [HEAP_MARK]: '--max-old-space-size=2304' };
    expect(nodeHeapEnvironment(10, asker).NODE_OPTIONS).toBe('--max-old-space-size=6144 --max-old-space-size=9000');
  });
});

describe('testWorkers', () => {
  it('runs one vitest worker per 2G of the cap, at least one', () => {
    expect([1, 2, 4, 6.5, 12].map(testWorkers)).toEqual([1, 1, 2, 3, 6]);
  });
});
