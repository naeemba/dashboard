import { stripVTControlCharacters } from 'node:util';
import { FAILING_TEST, LINT_FILE, LINT_PROBLEM, TYPE_ERROR } from '../../shared/jobs/failure-matchers.mjs';

// What a failing job's log says failed, for the head of its result (docs/jobs): its last lines are the
// run's summary, so the files and errors were grepped out of the log by hand. The test files FAIL lines
// name, once each (vitest prints one per failing test, jest a duration after the file and the file again
// in its summary), tsc's `error TSnnnn` lines and eslint's error lines, each kind counted and
// capped at FAILED_SHOWN. The matchers are the ones `pnpm check` reads its reasons with.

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
  for (const line of stripVTControlCharacters(log).split('\n')) {
    const trimmed = line.trim().replace(/\s+/g, ' ');
    // A test's name, or jest's duration, follows its file; an eslint problem's severity leads its message.
    const failing = FAILING_TEST.exec(trimmed)?.[1].split(' ')[0];
    const problem = LINT_PROBLEM.exec(line);
    const [severity, ...message] = problem?.[2].trim().split(/\s+/) ?? [];
    if (failing !== undefined) tests.add(failing);
    else if (TYPE_ERROR.test(line)) types.push(trimmed);
    else if (problem !== null && severity === 'error') lint.push(`${file}:${problem[1]} ${message.join(' ')}`);
    else if (LINT_FILE.test(line)) file = trimmed;
  }
  return [...counted('failing test file', [...tests]), ...counted('type error', types), ...counted('lint error', lint)];
}
