import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { baseTokens } from '../src/renderer/app/theme-tokens';
import { THEME } from '../src/shared/app/theme';

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
describe('the open terminal panel', () => {
  it('draws its edge once', () => {
    const styles = readFileSync('src/renderer/panes/terminal-panel.css', 'utf8');
    const [, rule] = /^#terminal-panel \{([^}]*)\}/m.exec(styles);
    const tokens = baseTokens(THEME);
    const drawn = rule.replace(/var\(--([\w-]+)\)/g, (reference, name) => tokens[name] ?? reference);
    // A border, or a shadow with no offset or blur, which is a line too.
    expect(drawn.match(/border: 1px solid|0 0 0 1px/g)).toHaveLength(1);
  });
});
