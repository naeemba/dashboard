import { describe, expect, it } from 'vitest';
import { appFailed, endedText, jobResult, passedEnding, registeredJob, registeredLead, resultText, shortEnding, type EndedJob } from './job-result';

const job = (id: string, fields: Partial<EndedJob> = {}): EndedJob => ({ id, command: 'pnpm check', folder: `/work/${id}`, log: `/data/jobs/${id}.log`, ...fields });
const ended = job('j7', { startedAt: '2026-11-30T10:00:00.000Z', endedAt: '2026-11-30T10:04:12.000Z', exitCode: 1 });

describe('appFailed', () => {
  // What reaches the friction log as job-failed: the app's failures, never a cancel or the run's own exit.
  it.each([
    ['cancelled before it started', { cancelledBy: 'you' }, false],
    ['cancelled while running', { cancelledBy: '2:3', startedAt: '2026-11-30T10:00:00.000Z', exitCode: null }, false],
    ['not started', { failure: 'no such folder' }, true],
    ['the ceiling', { startedAt: '2026-11-30T10:00:00.000Z', ceilingMinutes: 30, exitCode: null }, true],
    ['no exit code', { startedAt: '2026-11-30T10:00:00.000Z', exitCode: null }, true],
    ['exit 1', { startedAt: '2026-11-30T10:00:00.000Z', exitCode: 1 }, false],
  ] as [string, Partial<EndedJob>, boolean][])('%s', (_ending, fields, failed) => {
    expect(appFailed(job('j1', fields))).toBe(failed);
  });
});

describe('resultText', () => {
  it('says how the job ended, its last lines and its log', () => {
    expect(resultText(ended, ['FAIL a.test.ts', '1 failed'])).toBe(
      'job j7 `pnpm check` in /work/j7: exit 1 after 4m12s. Last 2 lines:\nFAIL a.test.ts\n1 failed\nFull log: /data/jobs/j7.log\njob j7: exit 1 after 4m12s',
    );
  });

  it('leads with what failed, when the log named any', () => {
    expect(resultText(ended, ['1 failed'], null, ['1 FAIL lines:', 'FAIL a.test.ts'])).toBe(
      'job j7 `pnpm check` in /work/j7: exit 1 after 4m12s. Failed:\n1 FAIL lines:\nFAIL a.test.ts\nLast 1 lines:\n1 failed\nFull log: /data/jobs/j7.log\njob j7: exit 1 after 4m12s',
    );
  });

  it('names the pane it was for when it reaches main, and says what never ran', () => {
    expect(resultText(ended, [], '1:2')).toContain('(registered from pane 1:2, which is no longer that agent\'s): exit 1 after 4m12s. The log is empty.');
    expect(resultText(job('j8', { cancelledBy: '1:0' }), [])).toBe('job j8 `pnpm check` in /work/j8: cancelled by pane 1:0 before it started.');
    expect(resultText(job('j9', { startedAt: ended.startedAt, failure: 'no shell' }), ['x'])).toBe('job j9 `pnpm check` in /work/j9: did not start: no shell.');
    expect(resultText(job('j10', { startedAt: ended.startedAt, exitCode: null }), [])).toContain('ended with no exit code');
  });
});

describe('jobResult', () => {
  it('reads back what resultText wrote, the last lines and log apart', () => {
    expect(jobResult(resultText(ended, ['FAIL a.test.ts', 'Full log: is a line too']))).toEqual({
      id: 'j7', command: 'pnpm check', folder: '/work/j7', ended: 'exit 1 after 4m12s',
      lines: ['FAIL a.test.ts', 'Full log: is a line too'], log: '/data/jobs/j7.log',
    });
    expect(jobResult(resultText(ended, ['1 failed'], null, ['1 FAIL lines:', 'FAIL a.test.ts']))).toMatchObject({ lines: ['1 failed'] });
    const passed = { ...ended, command: 'pnpm test -- `a b`. c', exitCode: 0 };
    expect(jobResult(resultText(passed, [], '1:2'))).toMatchObject({ command: 'pnpm test -- `a b`. c', ended: 'exit 0 after 4m12s', lines: [] });
    // A session's transcript from before the verdict line ended its notices at the log.
    expect(jobResult('job j7 `pnpm check` in /work/j7: exit 1 after 4m12s. Last 1 lines:\n1 failed\nFull log: /data/jobs/j7.log'))
      .toMatchObject({ lines: ['1 failed'], log: '/data/jobs/j7.log' });
  });

  it('reads a job that never ran, whatever its ending says, with no lines or log', () => {
    expect(jobResult(resultText(job('j9', { startedAt: ended.startedAt, failure: 'the folder /a: b. is gone' }), []))).toMatchObject({
      folder: '/work/j9', ended: 'did not start: the folder /a: b. is gone', lines: null, log: null,
    });
  });

  it('reads a folder that holds a colon of its own, and a command over several lines', () => {
    expect(jobResult(resultText({ ...ended, folder: '/work/My: Project', exitCode: 0 }, []))).toMatchObject({
      folder: '/work/My: Project', ended: 'exit 0 after 4m12s',
    });
    expect(jobResult(resultText({ ...ended, command: 'cat a\nb' }, ['x']))).toMatchObject({ command: 'cat a\nb', folder: '/work/j7', lines: ['x'] });
  });

  it('reads nothing else, a person quoting a notice inside a message among them', () => {
    expect(jobResult('job j7 is done')).toBeNull();
    expect(jobResult(`look: ${resultText(ended, [])}`)).toBeNull();
  });
});

describe('passedEnding', () => {
  it('passes an exit 0 alone', () => {
    expect(passedEnding('exit 0')).toBe(true);
    expect(passedEnding('exit 0 after 3s')).toBe(true);
    expect(passedEnding('exit 01 after 3s')).toBe(false);
    expect(passedEnding('cancelled by you on the manager')).toBe(false);
  });
});

describe('shortEnding', () => {
  it.each([
    [ended, 'exit 1'],
    [job('j8', { cancelledBy: 'you' }), 'cancelled'],
    [job('j9', { failure: 'the folder is gone' }), 'did not start'],
    [job('j10', { startedAt: ended.startedAt, ceilingMinutes: 30 }), 'stopped at the ceiling'],
    [job('j11', { startedAt: ended.startedAt }), 'ended with no exit code'],
  ])('cuts %o to its opening words', (each, short) => {
    expect(shortEnding(endedText(each))).toBe(short);
  });
});

describe('registeredJob', () => {
  it('reads the job a registration names, alone or among other output', () => {
    expect(registeredJob(`${registeredLead('j4', false)}queued 2nd, waiting: j1 runs in this worktree. End your turn now`)).toBe('j4');
    expect(registeredJob(`warning: x\n${registeredLead('j12', true)}running now.`)).toBe('j12');
    expect(registeredJob('I registered job j4, see above')).toBeNull();
    expect(registeredJob('refused: no such folder')).toBeNull();
  });
});
