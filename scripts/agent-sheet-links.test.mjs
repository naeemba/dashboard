import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
const styles = readFileSync('src/renderer/chat/chat.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function colourOf(selector) {
  const [, , body] = [...styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .find(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector)) ?? [];
  return /(?:^|[\s;])color:\s*([^;]+);/.exec(body)?.[1];
}

it.each([
  ['a link', '.chat-agent-dialog a', 'var(--blue)'],
  ['a link pointed at', '.chat-agent-dialog a:hover', 'var(--brightBlue)'],
])("%s in an agent's sheet has the theme's colour, not the browser's", (_link, selector, colour) => {
  expect(colourOf(selector)).toBe(colour);
});
