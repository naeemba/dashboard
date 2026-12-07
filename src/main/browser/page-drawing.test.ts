import { describe, expect, it } from 'vitest';
import { withDrawingNote } from './page-drawing';

describe('withDrawingNote', () => {
  it('leaves the answer of a tab that drew a frame as it is', () => {
    expect(withDrawingNote('tab 3\'s script answered:\n1', 3, true)).toBe('tab 3\'s script answered:\n1');
    expect(withDrawingNote({ refused: 'x was not true' }, 3, true)).toEqual({ refused: 'x was not true' });
  });

  it('says under an answer or a refusal that the tab drew no frame, and what waits on one', () => {
    expect(withDrawingNote('tab 3\'s script answered:\n1', 3, false)).toMatch(/^tab 3's script answered:\n1\ntab 3 drew no frame in 500 ms: .*scroll events/);
    const refused = withDrawingNote({ refused: 'x was not true in tab 3 in 10 seconds' }, 3, false);
    expect(refused).toEqual({ refused: expect.stringMatching(/^x was not true in tab 3 in 10 seconds\ntab 3 drew no frame/) });
  });
});
