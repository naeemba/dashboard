import { describe, expect, it } from 'vitest';
import { returnsToWebPage, type Screen } from './web-page-keys';

describe('returnsToWebPage', () => {
  const browser: Screen = { slot: 2, mode: 'browser' };

  it('gives the keyboard back after a key that left you where you were', () => {
    // Ctrl+9 with three tabs open.
    expect(returnsToWebPage({ kind: 'project-jump', index: 8 }, browser, browser, false)).toBe(true);
    expect(returnsToWebPage({ kind: 'window-zoom', direction: 'in' }, browser, browser, false)).toBe(true);
  });

  it('leaves it where another tab or another view took it', () => {
    expect(returnsToWebPage({ kind: 'project-jump', index: 0 }, browser, { slot: 1, mode: 'browser' }, false)).toBe(false);
    expect(returnsToWebPage({ kind: 'mode-set', mode: 'board' }, browser, { slot: 2, mode: 'board' }, false)).toBe(false);
  });

  it('leaves it with a dialog, and with a key that sees to the keyboard itself', () => {
    expect(returnsToWebPage({ kind: 'help' }, browser, browser, true)).toBe(false);
    expect(returnsToWebPage({ kind: 'browser', command: 'address' }, browser, browser, false)).toBe(false);
    expect(returnsToWebPage({ kind: 'project-drawer' }, browser, browser, false)).toBe(false);
    expect(returnsToWebPage({ kind: 'panel-toggle' }, browser, browser, false)).toBe(false);
    expect(returnsToWebPage({ kind: 'project-picker' }, browser, browser, false)).toBe(false);
  });
});
