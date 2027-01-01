---
id: 4c9ff5a6-49aa-449a-8fa4-4037f1513065
title: '[Bug] pnpm check fails on a branch that changes a file with "-token" in its name'
column: Backlog
order: 157
priority: medium
parent: null
createdAt: 2027-01-01T11:17:35.854Z
updatedAt: 2027-01-01T11:17:35.854Z
---

- What happens, and what should happen: `pnpm check` fails on any branch that changes a file with "-token" in its name, such as src/renderer/app/theme-tokens.ts. Two tests fail though no token leaked. They should pass whatever the changed files are called.
- Why: scripts/check-step.mjs:17 puts the changed files' names in `CHECK_COVERAGE`. The tests' agent shell inherits it, and both tests look for "-token" in all of that shell's environment.
- How to see it: `CHECK_COVERAGE='{"include":["src/renderer/app/theme-tokens.ts"]}' pnpm vitest run src/main/door/door-gh.test.ts src/main/door/door-glab.test.ts` gives 2 failed, 17 passed. Without the variable all 19 pass.
- Where: src/main/door/door-gh.test.ts:48 and src/main/door/door-glab.test.ts:71
- Likely fix: search for the two planted values (`the-token`, `another-token`), not "-token".
- Done when: the command above passes.
- Found in: https://github.com/naeemba/dashboard/pull/889, while fixing its review comments (card d9a14654-ce8a-458f-a829-1f59828a350c). That change did not cause it.
