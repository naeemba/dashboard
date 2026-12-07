// What `pr wait` and `pr land` print for a failed check, in place of gh's watch, which reprints the
// whole status table every refresh: seen, the table about six times, then "a check failed", and seven
// calls and a wrong-folder test run to find a flaky test the diff never touched. So each failing check
// is named with its link, its job's failed lines that name a test or an assertion, and whether the
// test files those lines name are in the pull request's diff. The lines under a `failed:` line are a
// log's words, never the command's.

import { isNetworkError, lines, type GitHubPorts, retried } from './gh-answer';
import { readOnce } from '../app/read-once';
import { changedFilesWords, type PullRequestPlace } from './pull-request-head';

// The most lines kept of one job's log: the failure, not the run.
export const FAILURE_LINES = 20;

// An Actions job's link, whose id `gh run view --job` takes; a check from elsewhere has none.
const JOB = /\/actions\/runs\/\d+\/job\/(\d+)/;
// A log is text the pull request's author writes, printed into a terminal and read by a session: every
// escape sequence goes (colour and the rest of CSI, OSC up to its end, and the caret text some logs carry
// for colour), then every control character left, and a line is cut at FAILURE_LINE_LENGTH.
const ESCAPE = String.fromCharCode(27);
const BELL = String.fromCharCode(7);
const SEQUENCES = new RegExp(`${ESCAPE}\\][^${BELL}${ESCAPE}]*(?:${BELL}|${ESCAPE}\\\\)?|${ESCAPE}\\[[0-?]*[ -/]*[@-~]|\\^\\[\\[[0-9;]*m`, 'g');
const CONTROLS = new RegExp(`[${String.fromCharCode(0)}-${String.fromCharCode(31)}${String.fromCharCode(127)}-${String.fromCharCode(159)}]`, 'g');
export const FAILURE_LINE_LENGTH = 300;
// What is printed of anything GitHub or a log said: a check's name, its link, a log line.
const printable = (text: string) => text.replace(SEQUENCES, '').replace(CONTROLS, ' ').trim().slice(0, FAILURE_LINE_LENGTH);

// gh's `<job>\t<step>\t<timestamp> ` before each log line; the annotations GitHub repeats at the end
// have no timestamp.
const LOG_PREFIX = /^[^\t]*\t[^\t]*\t\uFEFF?(?:\d{4}-\d\d-\d\dT\S+Z ?)?/;
// A line naming a failed test or what it asserted, in the words of vitest, jest, node:test, mocha and
// pytest, and GitHub's own error annotations. Generic `Error:` lines are left out: passing tests log
// those on purpose, and a run of them buried the one that failed.
const TELLING = [
  /^\s*(?:FAIL|FAILED|✗|×|✕|not ok)\s/,
  /AssertionError|AssertError/,
  /^\s*[-+]?\s*(?:Expected|Received)\b/,
  /This error originated in|The last test to run before this error was/,
  /^##\[error\]/,
  /❯ .*\.(?:test|spec)\.[cm]?[jt]sx?:\d+/,
];
const TEST_FILE = /[\w@./-]+\.(?:test|spec)\.[cm]?[jt]sx?|[\w@./-]*test_\w+\.py|[\w@./-]+_test\.(?:py|go)/g;

// The lines of a failed job's log worth reading, prefix and colour taken off, each once, at most FAILURE_LINES.
export function failureLines(log: string): string[] {
  const kept = new Set<string>();
  for (const raw of log.split('\n')) {
    const line = printable(raw.replace(LOG_PREFIX, ''));
    if (TELLING.some((pattern) => pattern.test(line))) kept.add(line);
    if (kept.size === FAILURE_LINES) break;
  }
  return [...kept];
}

// The test files the failure lines name, each once.
export const testFiles = (found: readonly string[]): string[] => [...new Set(found.flatMap((line) => line.match(TEST_FILE) ?? []))];

// Whether a file a log names is one the diff changes: a log may name it from the checkout's root or a
// folder above, so either end matching counts.
const inDiff = (file: string, changed: readonly string[]) => changed.some((each) => each === file || each.endsWith(`/${file}`) || file.endsWith(`/${each}`));

// The lines for the failing checks, or undefined when gh could not list them, so the caller prints
// gh's own output as before. A log that cannot be read leaves its check's name and link alone.
export async function failedChecks(ports: GitHubPorts, pull: PullRequestPlace, target: string): Promise<string | undefined> {
  const listed = await retried(ports, ['pr', 'checks', target, '--json', 'name,bucket,link', '-q', '.[] | select(.bucket == "fail") | .name + "\t" + .link']);
  // gh pr checks exits 8 while some are pending, with the list printed all the same.
  const failing = lines(listed.output).map((line) => line.split('\t')).filter((row) => row.length === 2);
  if (isNetworkError(listed) || failing.length === 0) return undefined;
  // Asked only once a log names a test file.
  const changed = readOnce(() => retried(ports, changedFilesWords(pull)).then((answer) => answer.ok ? lines(answer.output) : undefined));
  const said: string[] = [];
  for (const [name, link] of failing) {
    said.push(`failed: ${printable(name)} ${printable(link)}`);
    const job = JOB.exec(link)?.[1];
    if (job === undefined) continue;
    const log = await retried(ports, ['run', 'view', '--repo', `${pull.host}/${pull.name}`, '--job', job, '--log-failed']);
    if (!log.ok) continue;
    const found = failureLines(log.output);
    said.push(...found.map((line) => `  ${line}`));
    for (const file of testFiles(found)) {
      const diff = await changed();
      said.push(`  ${file}: ${diff === undefined ? 'gh could not list the diff' : inDiff(file, diff) ? 'in the diff' : 'not in the diff'}`);
    }
  }
  return said.join('\n');
}
