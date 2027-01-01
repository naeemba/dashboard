import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { themeTokens } from '../src/renderer/app/theme-tokens';
import { THEME } from '../src/shared/app/theme';

const styles = ['src/renderer/app/dialogs.css', 'src/renderer/chat/chat-diagram.css']
  .map((file) => readFileSync(file, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');

function declarations(selector) {
  return [...styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector))
    .flatMap(([, , body]) => [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
it('a diagram opened large has its arrow labels on the colour of the dialog behind them', () => {
  const published = Object.entries({ ...THEME, ...themeTokens(THEME) }).map(([name, value]) => [`--${name}`, value]);
  // From the frame in to the diagram, so the nearest declaration wins as it does on screen.
  const applied = Object.fromEntries([
    ...published,
    ...['.overlay-dialog', '.diagram-viewer-dialog', '.chat-diagram', '.diagram-viewer-dialog .chat-diagram'].flatMap(declarations),
  ]);
  const colour = (value) => {
    const [, name] = /^var\((--[\w-]+)\)$/.exec(value) ?? [];
    return name ? colour(applied[name]) : value;
  };
  expect(colour(applied['--pele-bg'])).toBe(colour(applied.background));
});
