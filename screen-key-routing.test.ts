import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The renderer sends a screen's keys to its view through screenView (src/renderer/keys/screen-view.ts)
// and names none of their kinds in a case of its own: a hand list that misses one sends it to the board.
describe('screen key routing', () => {
  it('leaves every board, manager, command and log kind to screenView', () => {
    const renderer = readFileSync('src/renderer/renderer.ts', 'utf8');
    expect(renderer).toContain('page[screenView(page.mode)]');
    expect(renderer).not.toMatch(/case '(manager|command|log|board|cards)-/);
  });
});
