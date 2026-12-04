import { stripVTControlCharacters } from 'node:util';
import { FAILING_TEST, LINT_FILE, LINT_PROBLEM, TYPE_ERROR } from '../../shared/jobs/failure-matchers.mjs';

// What a failing job's log says failed, for the head of its result (docs/jobs): its last lines are the
// run's summary, so the files and errors were grepped out of the log by hand, with the matchers
// `pnpm check` reads its reasons with. The test files named once each (vitest prints a FAIL line per
// failing test, jest the file again in its summary), tsc's errors and eslint's errors, each kind
// counted and capped at FAILED_SHOWN.

export const FAILED_SHOWN = 8;

// `label` is the singular, given an `s` for any count but one.
function counted(label: string, items: readonly string[]): string[] {
  if (items.length === 0) return [];
  const first = items.length > FAILED_SHOWN ? `, the first ${FAILED_SHOWN}` : '';
  return [`${items.length} ${label}${items.length === 1 ? '' : 's'}${first}:`, ...items.slice(0, FAILED_SHOWN)];
}

// The log as written, colours and all when a tool forced them.
export function failedLines(log: string): string[] {
  const tests = new Set<string>();
  const types: string[] = [];
  const lint: string[] = [];
  let file = '';
  for (const line of stripVTControlCharacters(log).split(/\r?\n/)) {
    const trimmed = line.trim().replace(/\s+/g, ' ');
    // A test's name, or jest's duration, follows its file; only an eslint problem's errors are counted.
    const failing = FAILING_TEST.exec(trimmed)?.[1].split(' ')[0];
    const lintError = LINT_PROBLEM.test(line) ? /^(\S+) error (.*)$/.exec(trimmed) : null;
    if (failing !== undefined) tests.add(failing);
    else if (TYPE_ERROR.test(line)) types.push(trimmed);
    else if (lintError !== null) lint.push(`${file}:${lintError[1]} ${lintError[2]}`);
    else if (LINT_FILE.test(line)) file = trimmed;
  }
  return [...counted('failing test file', [...tests]), ...counted('type error', types), ...counted('lint error', lint)];
}
