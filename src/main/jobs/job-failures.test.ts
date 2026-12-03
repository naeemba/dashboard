import { describe, expect, it } from 'vitest';
import { FAILED_SHOWN, failedLines } from './job-failures';

describe('failedLines', () => {
  it('lists the FAIL lines once each, whitespace collapsed', () => {
    const log = [' FAIL  src/a.test.ts > reads > a', 'x', ' FAIL  src/a.test.ts > reads > a', 'FAIL src/b.test.ts'].join('\n');
    expect(failedLines(log)).toEqual(['2 FAIL lines:', 'FAIL src/a.test.ts > reads > a', 'FAIL src/b.test.ts']);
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

  it('reads through colours a tool forced on', () => {
    expect(failedLines('\u001b[31m FAIL \u001b[39m src/a.test.ts')).toEqual(['1 FAIL lines:', 'FAIL src/a.test.ts']);
  });

  it('is empty for a log that names nothing', () => {
    expect(failedLines('Error: boom\n  at x\n')).toEqual([]);
  });
});
