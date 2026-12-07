import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { failedChecks, failureLines, FAILURE_LINE_LENGTH, FAILURE_LINES, testFiles } from './failed-checks';

const place = { host: 'github.com', name: 'acme/api', number: '12' };
const ESCAPE = String.fromCharCode(27);
// A vitest failure as `gh run view --log-failed` prints it: job, step and timestamp before each line,
// colour codes, a passing test's logged error, and GitHub's annotations repeated without a timestamp.
const log = [
  'test\tRun pnpm test\t2026-12-07T14:03:13.9822362Z Error: sweep threw',
  `test\tRun pnpm test\t2026-12-07T14:04:20.1Z ${ESCAPE}[31m FAIL ${ESCAPE}[39m src/a/flaky.test.ts > waits > ends on time`,
  'test\tRun pnpm test\t2026-12-07T14:04:20.2Z AssertionError: expected 2 to be 1 // Object.is equality',
  'test\tRun pnpm test\t2026-12-07T14:04:20.3Z - Expected',
  'test\tRun pnpm test\t2026-12-07T14:04:20.4Z  ^[[36m ^[[2m❯^[[22m src/a/flaky.test.ts:93:39',
  'test\tRun pnpm test\t2026-12-07T14:04:20.5Z ##[error]Process completed with exit code 1.',
  'test\tRun pnpm test\t##[error]Process completed with exit code 1.',
].join('\n');

describe('failureLines', () => {
  it('keeps the lines naming a failed test or an assertion, bare and once, and no logged error', () => {
    expect(failureLines(log)).toEqual([
      'FAIL  src/a/flaky.test.ts > waits > ends on time',
      'AssertionError: expected 2 to be 1 // Object.is equality',
      '- Expected',
      '❯ src/a/flaky.test.ts:93:39',
      '##[error]Process completed with exit code 1.',
    ]);
    expect(testFiles(failureLines(log))).toEqual(['src/a/flaky.test.ts']);
  });

  // A log is the pull request author's text: nothing in it reaches the terminal as a sequence.
  it('prints no escape sequence or control character of a log, and cuts a long line', () => {
    const bell = String.fromCharCode(7);
    const hostile = `j\ts\t2026-12-07T00:00:00Z FAIL ${ESCAPE}]0;title${bell}a${ESCAPE}[2Jb${ESCAPE}]8;;http://x${ESCAPE}\\c\r${'d'.repeat(FAILURE_LINE_LENGTH)}`;
    const [line] = failureLines(hostile);
    expect(line.startsWith('FAIL abc d')).toBe(true);
    expect(line).toHaveLength(FAILURE_LINE_LENGTH);
  });

  it('keeps at most FAILURE_LINES', () => {
    const many = Array.from({ length: FAILURE_LINES * 2 }, (_, index) => `j\ts\t2026-12-07T00:00:00Z FAIL test ${index}`).join('\n');
    expect(failureLines(many)).toHaveLength(FAILURE_LINES);
  });
});

describe('failedChecks', () => {
  const failing = { ok: false, output: 'test\thttps://github.com/acme/api/actions/runs/7/job/99\nlint\thttps://ci.example.com/build/3' };

  it('names each failing check, its job\'s failure lines and whether their test files are in the diff', async () => {
    const github = fakeGitHub({ 'pr checks': [failing], 'api --hostname': [{ ok: true, output: 'src/b/changed.ts' }], 'run view': [{ ok: true, output: log }] });
    expect(await failedChecks(github.ports, place, '12')).toBe([
      'failed: test https://github.com/acme/api/actions/runs/7/job/99',
      '  FAIL  src/a/flaky.test.ts > waits > ends on time',
      '  AssertionError: expected 2 to be 1 // Object.is equality',
      '  - Expected',
      '  ❯ src/a/flaky.test.ts:93:39',
      '  ##[error]Process completed with exit code 1.',
      '  src/a/flaky.test.ts: not in the diff',
      'failed: lint https://ci.example.com/build/3',
    ].join('\n'));
    expect(github.asked).toContain('run view --repo github.com/acme/api --job 99 --log-failed');
  });

  it('says a test file the diff changes is in it', async () => {
    const github = fakeGitHub({ 'pr checks': [failing], 'api --hostname': [{ ok: true, output: 'src/a/flaky.test.ts' }], 'run view': [{ ok: true, output: log }] });
    expect(await failedChecks(github.ports, place, '12')).toContain('src/a/flaky.test.ts: in the diff');
  });

  it('leaves a check at its name and link when its log cannot be read, and says so when the diff cannot be listed', async () => {
    const unread = fakeGitHub({ 'pr checks': [failing], 'run view': [{ ok: false, output: 'HTTP 410' }] });
    expect(await failedChecks(unread.ports, place, '12')).toBe('failed: test https://github.com/acme/api/actions/runs/7/job/99\nfailed: lint https://ci.example.com/build/3');
    const unlisted = fakeGitHub({ 'pr checks': [failing], 'api --hostname': [{ ok: false, output: 'HTTP 403' }], 'run view': [{ ok: true, output: log }] });
    expect(await failedChecks(unlisted.ports, place, '12')).toContain('src/a/flaky.test.ts: gh could not list the diff');
  });

  // A commit status with no target url is a row ending at its tab.
  it('names a failing check that has no link beside one that has', async () => {
    const github = fakeGitHub({ 'pr checks': [{ ok: false, output: 'lint\thttps://ci.example.com/build/3\ndeploy-preview\t\n' }] });
    expect(await failedChecks(github.ports, place, '12')).toBe('failed: lint https://ci.example.com/build/3\nfailed: deploy-preview');
  });

  it('answers nothing when gh lists no failing check, so gh\'s own output is printed', async () => {
    const github = fakeGitHub({ 'pr checks': [{ ok: false, output: 'HTTP 403' }] });
    expect(await failedChecks(github.ports, place, '12')).toBeUndefined();
  });
});
