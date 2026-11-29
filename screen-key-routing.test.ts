import { describe, expect, it } from 'vitest';
import { codeOf } from './src/main/testing/source-files';

// The renderer sends a screen's keys to its view through screenView (src/renderer/keys/screen-view.ts)
// and names none of their kinds, in a case or an if: a hand list that misses one sends it to the board.
describe('screen key routing', () => {
  it('leaves every board, manager, command and log kind to screenView', () => {
    const renderer = codeOf('src/renderer/renderer.ts');
    expect(renderer).toContain('page[screenView(page.mode)]');
    expect(renderer).not.toMatch(/'(manager|command|log|board|cards)-/);
  });
});
