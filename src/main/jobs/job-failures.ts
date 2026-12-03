import { stripVTControlCharacters } from 'node:util';

// What a failing job's log says failed, for the head of its result (docs/jobs): its last lines are the
// run's summary, so the files and errors were grepped out of the log by hand. The test files FAIL lines
// name, once each (vitest prints one per failing test, jest a duration after the file and the file again
// in its summary), tsc's `error TSnnnn` lines and eslint's error lines, each kind counted and
// capped at FAILED_SHOWN.

export const FAILED_SHOWN = 8;

// eslint's stylish report: a file's path on a line of its own, then a `  12:5  error  message  rule`
// line per problem, read with its whitespace collapsed.
const LINT_ERROR = /^(\d+:\d+) error (.*)$/;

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
    const lintError = /^\s/.test(line) ? LINT_ERROR.exec(trimmed) : null;
    const failing = /^FAIL (\S+)/.exec(trimmed);
    if (failing !== null) tests.add(failing[1]);
    else if (/\berror TS\d+:/.test(line)) types.push(trimmed);
    else if (lintError !== null) lint.push(`${file}:${lintError[1]} ${lintError[2]}`);
    else if (/^\S/.test(line)) file = trimmed;
  }
  return [...counted('failing test file', [...tests]), ...counted('type error', types), ...counted('lint error', lint)];
}
