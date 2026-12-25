import { describe, expect, it } from 'vitest';
import { workHanded } from './work-handed';

describe('workHanded', () => {
  it('starts over when the worker is handed work, but a finished card keeps its work in', () => {
    const { handedWork, reportRead, hasReported, keepWithWorkIn, workIn } = workHanded((id) => (id === '2:2' ? 'Done' : null));
    expect([hasReported('2:1'), workIn('2:1')]).toEqual([false, false]);
    reportRead('2:1');
    keepWithWorkIn('2:1');
    expect([hasReported('2:1'), workIn('2:1')]).toEqual([true, true]);
    handedWork('2:1');
    expect([hasReported('2:1'), workIn('2:1')]).toEqual([false, false]);
    handedWork('2:2');
    expect(workIn('2:2')).toBe(true);
  });
});
