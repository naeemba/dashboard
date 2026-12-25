import { describe, expect, it } from 'vitest';
import { keyboardAfterHide } from './panel-keyboard';

describe('keyboardAfterHide', () => {
  it('goes back to what had it, or to the page when that has gone', () => {
    expect(keyboardAfterHide(true, true)).toBe('element');
    expect(keyboardAfterHide(true, false)).toBe('page');
  });

  it('stays where a click outside the panel put it', () => {
    expect(keyboardAfterHide(false, true)).toBe('unmoved');
    expect(keyboardAfterHide(false, false)).toBe('unmoved');
  });
});
