import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// The left side of a `margin` or `padding` shorthand, in px.
function leftOf(rule, property) {
  const [, value] = new RegExp(`(?:^|[\\s;])${property}: ([^;]+);`).exec(rule);
  const [top, right = top, , left = right] = value.split(' ');
  return Number.parseFloat(left);
}

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
it("the empty worktree list's text starts where its heading does", () => {
  const dialogs = readFileSync('src/renderer/app/dialogs.css', 'utf8');
  const worktrees = readFileSync('src/renderer/ship/worktrees.css', 'utf8');
  const [, list] = /^\.dialog-body > ul \{([^}]*)\}/m.exec(dialogs) ?? [];
  const [, empty] = /^\.worktrees-empty \{([^}]*)\}/m.exec(worktrees) ?? [];
  // The list is pulled out past the heading's edge, so the text has to come back in by as much.
  expect(leftOf(list, 'margin') + leftOf(list, 'padding') + leftOf(empty, 'margin') + leftOf(empty, 'padding')).toBe(0);
});
