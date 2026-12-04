// The lines of a run's output that say what failed, one set for both readers of them: `pnpm check`'s
// reasons under a FAIL line (scripts/check.mjs) and a failed job's `Failed:` block
// (main/jobs/job-failures.ts). Plain JavaScript, because scripts/ runs under node without a build;
// failure-matchers.d.mts gives src/ its types.

// vitest's `FAIL  file > test` and jest's `FAIL file (5.1 s)`: the rest of the line, file first.
export const FAILING_TEST = /^\s*FAIL\s+(.+)$/;

// One tsc error: `src/a.ts(1,7): error TS2322: …`.
export const TYPE_ERROR = /\berror TS\d+:/;

// eslint's stylish report: a file's path on a line of its own (LINT_FILE, never its `✖ N problems`
// total), then an indented `12:5  error  message  rule` line per problem, its position and the rest.
export const LINT_FILE = /^[^\s✖]/;
export const LINT_PROBLEM = /^\s+(\d+:\d+)\s+(.+)$/;
