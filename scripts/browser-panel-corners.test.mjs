import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
// The page is a native view, which no stylesheet can clip to a rounded corner.
it("the browser's panel has square bottom corners, as the web page over them has", () => {
  const styles = readFileSync('src/renderer/app/index.css', 'utf8');
  const [, rule] = /^\.sides > \.view\.view-browser:not\(\.view-terminals\) \{([^}]*)\}/m.exec(styles) ?? [];
  expect(rule).toMatch(/border-radius: \S+ \S+ 0 0;/);
});

it("the manager's Browser tab has square bottom corners, as the web page over them has", () => {
  const styles = readFileSync('src/renderer/manager/manager-page.css', 'utf8');
  const [, rule] = /^\.page-manager > \.view\.view-browser \{([^}]*)\}/m.exec(styles) ?? [];
  expect(rule ?? 'no rule of its own, so round on every corner').toMatch(/border-radius: \S+ \S+ 0 0;/);
});
