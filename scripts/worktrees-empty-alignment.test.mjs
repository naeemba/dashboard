import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Here and not beside the stylesheet: a renderer test may not read a file, and vitest empties a .css import.
it("the empty worktree list's text starts where its heading does", () => {
  const dialogs = readFileSync('src/renderer/app/dialogs.css', 'utf8');
  const worktrees = readFileSync('src/renderer/ship/worktrees.css', 'utf8');
  const [, pulledOut] = /^\.dialog-body > ul \{[^}]*margin: 0 -(\d+px);/m.exec(dialogs) ?? [];
  const [, broughtIn] = /^\.worktrees-empty \{[^}]*padding: \S+ (\d+px);/m.exec(worktrees) ?? [];
  // The list is pulled out past the heading's edge, so the text has to come back in by as much.
  expect(pulledOut).toBeDefined();
  expect(broughtIn).toBe(pulledOut);
});
