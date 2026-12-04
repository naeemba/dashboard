import { describe, expect, it } from 'vitest';
import { FAILED_SHOWN, failedLines } from './job-failures';

describe('failedLines', () => {
  it('names each failing test file once, however many of its tests failed', () => {
    const vitest = [' FAIL  src/a.test.ts > reads > a', ' FAIL  src/a.test.ts > reads > b', 'x', ' FAIL  src/b.test.ts > c'];
    expect(failedLines(vitest.join('\n'))).toEqual(['2 failing test files:', 'src/a.test.ts', 'src/b.test.ts']);
    // jest: the file's header with its duration, then the summary's bare line.
    expect(failedLines('FAIL src/a.test.ts (5.1 s)\n...\nFAIL src/a.test.ts')).toEqual(['1 failing test file:', 'src/a.test.ts']);
  });

  it('counts tsc errors and shows the first few', () => {
    const errors = Array.from({ length: FAILED_SHOWN + 2 }, (_, index) => `src/a.ts(${index},1): error TS2322: no`);
    const lines = failedLines(['> tsc --noEmit', ...errors].join('\n'));
    expect(lines[0]).toBe(`${FAILED_SHOWN + 2} type errors, the first ${FAILED_SHOWN}:`);
    expect(lines.slice(1)).toEqual(errors.slice(0, FAILED_SHOWN));
  });

  it('names the file of each eslint error, leaving its warnings out', () => {
    const log = ['/w/src/a.ts', '  3:5   error    Unexpected any  @typescript-eslint/no-explicit-any', '  4:1  warning  meh  rule', '',
      '/w/src/b.ts', '  9:2  error  Missing return  rule', '', '✖ 3 problems (2 errors, 1 warning)'].join('\n');
    expect(failedLines(log)).toEqual([
      '2 lint errors:', '/w/src/a.ts:3:5 Unexpected any @typescript-eslint/no-explicit-any', '/w/src/b.ts:9:2 Missing return rule',
    ]);
  });

  it('reads an eslint error from a log with CRLF line endings', () => {
    const log = ['C:\\w\\src\\a.ts', '  3:5  error  Unexpected any  no-explicit-any', ''].join('\r\n');
    expect(failedLines(log)).toEqual(['1 lint error:', 'C:\\w\\src\\a.ts:3:5 Unexpected any no-explicit-any']);
  });

  it('reads through colours a tool forced on', () => {
    expect(failedLines('\u001b[31m FAIL \u001b[39m src/a.test.ts')).toEqual(['1 failing test file:', 'src/a.test.ts']);
  });

  it('is empty for a log that names nothing', () => {
    expect(failedLines('Error: boom\n  at x\n')).toEqual([]);
  });
});
