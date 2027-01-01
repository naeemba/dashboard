import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Here and not beside the stylesheets: a renderer test may not read a file, and vitest empties a .css import.
const rules = ['index.css', 'frame-v3.css'].flatMap((file) => {
  const styles = readFileSync(`src/renderer/app/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
});

it.each([
  ['handwriting', '.ink-surface'],
  ["pen's swatch", '.ink-swatch'],
])("the %s has the theme's own text colour", (_part, selector) => {
  const body = rules.find((rule) => rule.selector === selector)?.body;
  expect(/(?:^|[\s;])color:\s*([^;]+);/.exec(body)?.[1]).toBe('var(--text)');
});

it("the notes page does not give the theme's text colour the look's value", () => {
  const renamed = rules.filter(({ body }) => /(?:^|[\s;])--text:/.test(body)).map(({ selector }) => selector);
  expect(renamed.length).toBeGreaterThan(0);
  expect(renamed.filter((selector) => /\.(?:view-notes|ink-)/.test(selector))).toEqual([]);
});
