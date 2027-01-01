import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
// In the order the app loads them, since a tie in specificity goes to the last.
const styles = ['app/index.css', 'app/frame-v3.css', 'browser/browser.css']
  .map((file) => readFileSync(`src/renderer/${file}`, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');

const classesIn = (selector) => [...selector.matchAll(/\.([\w-]+)/g)].map(([, name]) => name);

function matchesBrowserPanel(selector) {
  const classes = ['sides', 'view', 'view-browser'];
  const excluded = [...selector.matchAll(/:not\(([^)]*)\)/g)].flatMap(([, inside]) => classesIn(inside));
  const required = classesIn(selector.replace(/:not\([^)]*\)/g, ''));
  return /\.view(-browser)?(?![\w-])[^\s>]*$/.test(selector)
    && required.every((name) => classes.includes(name))
    && !excluded.some((name) => classes.includes(name));
}

function bottomCorners() {
  const corners = {};
  const rules = [...styles.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selectors, body]) => selectors.split(/,(?![^(]*\))/).map((selector) => [selector.trim(), body]))
    .filter(([selector]) => matchesBrowserPanel(selector))
    .sort(([one], [other]) => classesIn(one).length - classesIn(other).length);
  for (const [, body] of rules) {
    for (const [, name, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) {
      if (name === 'border-radius') {
        const [topLeft, topRight = topLeft, bottomRight = topLeft, bottomLeft = topRight] = value.split(/\s+/);
        Object.assign(corners, { bottomRight, bottomLeft });
      }
      if (name === 'border-bottom-right-radius') corners.bottomRight = value;
      if (name === 'border-bottom-left-radius') corners.bottomLeft = value;
    }
  }
  return corners;
}

// The page is a native view, which no stylesheet can clip to a rounded corner.
it("the browser's panel has square bottom corners, as the web page over them has", () => {
  expect(bottomCorners()).toEqual({ bottomRight: '0', bottomLeft: '0' });
});
