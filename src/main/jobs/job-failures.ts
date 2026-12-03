import { stripVTControlCharacters } from 'node:util';

// What a failing job's log says failed, for the head of its result (docs/jobs): its last lines are the
// run's summary, so the files and errors were grepped out of the log by hand. Test files a FAIL line
// names (vitest, jest), tsc's `error TSnnnn` lines and eslint's error lines, each kind counted and
// capped at FAILED_SHOWN.

export const FAILED_SHOWN = 8;

// eslint's stylish report: a file's path on a line of its own, then a `  12:5  error  message  rule`
// line per problem, read with its whitespace collapsed.
const LINT_ERROR = /^(\d+:\d+) error (.*)$/;

function counted(label: string, items: readonly string[]): string[] {
  if (items.length === 0) return [];
  const first = items.length > FAILED_SHOWN ? `, the first ${FAILED_SHOWN}` : '';
  return [`${items.length} ${label}${first}:`, ...items.slice(0, FAILED_SHOWN)];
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
    if (trimmed.startsWith('FAIL ')) tests.add(trimmed);
    else if (/\berror TS\d+:/.test(line)) types.push(trimmed);
    else if (lintError !== null) lint.push(`${file}:${lintError[1]} ${lintError[2]}`);
    else if (/^\S/.test(line)) file = trimmed;
  }
  return [...counted('FAIL lines', [...tests]), ...counted('type errors', types), ...counted('lint errors', lint)];
}
