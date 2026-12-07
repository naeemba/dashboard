import { describe, expect, it } from 'vitest';
import { drewFrame, withDrawingNote } from './page-drawing';

describe('drewFrame', () => {
  const never = new Promise<never>(() => undefined);

  it('says a tab drew no frame only when the page answered false', async () => {
    await expect(drewFrame(Promise.resolve({ value: false }), never)).resolves.toBe(false);
    await expect(drewFrame(Promise.resolve({ value: true }), never)).resolves.toBe(true);
  });

  it('counts a page that threw, or that the protocol gave up on, as drawing', async () => {
    await expect(drewFrame(Promise.resolve({ thrown: 'ReferenceError' }), never)).resolves.toBe(true);
    await expect(drewFrame(Promise.reject(new Error('no answer in 15 seconds')), never)).resolves.toBe(true);
  });

  it('counts a page that has not said by the deadline as drawing', async () => {
    await expect(drewFrame(never, Promise.resolve())).resolves.toBe(true);
  });
});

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
