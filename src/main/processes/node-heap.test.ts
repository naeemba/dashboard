import { describe, expect, it } from 'vitest';
import { HEAP_MARK, nodeHeapEnvironment } from './node-heap';

describe('nodeHeapEnvironment', () => {
  it("gives node three quarters of the scope's MemoryHigh, in megabytes", () => {
    expect(nodeHeapEnvironment(8, {})).toEqual({ NODE_OPTIONS: '--max-old-space-size=6144', [HEAP_MARK]: '--max-old-space-size=6144' });
    expect(nodeHeapEnvironment(3, {}).NODE_OPTIONS).toBe('--max-old-space-size=2304');
    expect(nodeHeapEnvironment(6656 / 1024, {}).NODE_OPTIONS).toBe('--max-old-space-size=4992');
  });

  // Node takes the last of a repeated flag, so the asker's own, after the scope's, is the one used.
  it("keeps the environment's NODE_OPTIONS after the flag, so the asker's own heap wins", () => {
    expect(nodeHeapEnvironment(8, { NODE_OPTIONS: '--max-old-space-size=12000 --enable-source-maps' }).NODE_OPTIONS)
      .toBe('--max-old-space-size=6144 --max-old-space-size=12000 --enable-source-maps');
  });

  it("replaces an outer scope's flag, so a job asked from an agent's pane gets the job's heap", () => {
    const agent = nodeHeapEnvironment(3, { NODE_OPTIONS: '--enable-source-maps' });
    expect(nodeHeapEnvironment(8, agent)).toEqual({
      NODE_OPTIONS: '--max-old-space-size=6144 --enable-source-maps', [HEAP_MARK]: '--max-old-space-size=6144',
    });
  });

  it("keeps a flag the asker added after the outer scope's", () => {
    const asker = { NODE_OPTIONS: '--max-old-space-size=2304 --max-old-space-size=9000', [HEAP_MARK]: '--max-old-space-size=2304' };
    expect(nodeHeapEnvironment(8, asker).NODE_OPTIONS).toBe('--max-old-space-size=6144 --max-old-space-size=9000');
  });
});
