import { describe, expect, it } from 'vitest';
import { returnsToWebPage } from './web-page-keys';

describe('returnsToWebPage', () => {
  const onManager = (mode: string): boolean => mode !== 'notes';

  it('gives the keyboard back after a zoom, a key of the foot, or the key of a view the page has not', () => {
    expect(returnsToWebPage({ kind: 'window-zoom', direction: 'in' }, onManager)).toBe(true);
    expect(returnsToWebPage({ kind: 'markets-refresh' }, onManager)).toBe(true);
    expect(returnsToWebPage({ kind: 'mode-set', mode: 'notes' }, onManager)).toBe(true);
  });

  it('leaves it where a new screen or a dialog took it', () => {
    expect(returnsToWebPage({ kind: 'mode-set', mode: 'board' }, onManager)).toBe(false);
    expect(returnsToWebPage({ kind: 'help' }, onManager)).toBe(false);
    expect(returnsToWebPage({ kind: 'section-move', direction: 'next' }, onManager)).toBe(false);
  });
});
