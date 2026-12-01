import { describe, expect, it } from 'vitest';
import { DEFAULT_JOB_SETTINGS } from '../../shared/settings/job-settings';
import { duration } from '../../shared/app/age';
import { DONE_KEPT, listText, machineHold, nextJob, registeredText, resultText, sameJob, trimmed, type Job, type MachineReading } from './jobs';

const job = (id: string, fields: Partial<Job> = {}): Job => ({
  id, command: 'pnpm check', folder: `/work/${id}`, worktree: `/work/${id}`, environment: {},
  askers: [{ pane: '1:2', paneProject: '/work/app', gone: false }], queuedAt: '2026-11-30T10:00:00.000Z',
  log: `/data/jobs/${id}.log`, state: 'queued', ...fields,
});

const idle: MachineReading = { cores: 16, load: 2, availableGigabytes: 20, outside: [] };
const settings = DEFAULT_JOB_SETTINGS;

describe('machineHold', () => {
  it('holds a further job while every slot is taken, a heavy run outside the queue counting as one', () => {
    const running = [job('j1', { state: 'running' })];
    expect(machineHold(running, idle, settings)).toBeNull();
    expect(machineHold(running, { ...idle, outside: [{ pid: 40, command: 'pnpm test' }] }, settings))
      .toBe('all 2 slots taken: j1, pid 40 outside the queue (pnpm test)');
  });

  it('holds a second job on load or memory, never the first', () => {
    const running = [job('j1', { state: 'running' })];
    expect(machineHold(running, { ...idle, load: 16 }, settings)).toBe('the load is 16.0, at or over 16 for 16 cores');
    expect(machineHold(running, { ...idle, availableGigabytes: 3.14 }, settings)).toBe('3.1G of memory available, under 6G');
    expect(machineHold([], { ...idle, load: 40, availableGigabytes: 1 }, settings)).toBeNull();
    expect(machineHold(running, { ...idle, availableGigabytes: null }, settings)).toBeNull();
  });
});

describe('nextJob', () => {
  it('starts the first queued job whose worktree runs none, and says why each other waits', () => {
    const jobs = [
      job('j1', { state: 'running', worktree: '/work/a' }),
      job('j2', { worktree: '/work/a' }),
      job('j3', { worktree: '/work/b' }),
      job('j4', { worktree: '/work/c' }),
    ];
    const { start, waits } = nextJob(jobs, () => idle, settings);
    expect(start?.id).toBe('j3');
    expect(waits).toEqual(new Map([['j2', 'j1 runs in this worktree'], ['j4', 'behind the job starting now']]));
  });

  it('starts nothing while the machine holds, every queued job saying so', () => {
    const jobs = [job('j1', { state: 'running' }), job('j2', { state: 'running' }), job('j3')];
    expect(nextJob(jobs, () => idle, settings)).toEqual({ start: null, waits: new Map([['j3', 'all 2 slots taken: j1, j2']]) });
  });
});

describe('sameJob', () => {
  it('is the queued or running job of the same command in the same folder, never a done one', () => {
    const jobs = [job('j1', { state: 'done', folder: '/w' }), job('j2', { state: 'running', folder: '/w' })];
    expect(sameJob(jobs, { command: 'pnpm check', folder: '/w' })?.id).toBe('j2');
    expect(sameJob(jobs, { command: 'pnpm test', folder: '/w' })).toBeUndefined();
    expect(sameJob([jobs[0]], { command: 'pnpm check', folder: '/w' })).toBeUndefined();
  });

  it('is no job of another folder in the same worktree', () => {
    const api = job('j1', { folder: '/w/packages/api', worktree: '/w' });
    expect(sameJob([api], { command: 'pnpm check', folder: '/w/packages/web' })).toBeUndefined();
  });
});

describe('resultText', () => {
  const ended = job('j7', { state: 'done', startedAt: '2026-11-30T10:00:00.000Z', endedAt: '2026-11-30T10:04:12.000Z', exitCode: 1 });

  it('says how the job ended, its last lines and its log', () => {
    expect(resultText(ended, ['FAIL a.test.ts', '1 failed'])).toBe(
      'job j7 `pnpm check` in /work/j7: exit 1 after 4m12s. Last 2 lines:\nFAIL a.test.ts\n1 failed\nFull log: /data/jobs/j7.log',
    );
  });

  it('names the pane it was for when it reaches main, and says what never ran', () => {
    expect(resultText(ended, [], '1:2')).toContain('(registered from pane 1:2, which is no longer that agent\'s): exit 1 after 4m12s. The log is empty.');
    expect(resultText(job('j8', { state: 'done', cancelledBy: '1:0' }), [])).toBe('job j8 `pnpm check` in /work/j8: cancelled by pane 1:0 before it started.');
    expect(resultText(job('j9', { state: 'done', startedAt: ended.startedAt, failure: 'no shell' }), ['x'])).toBe('job j9 `pnpm check` in /work/j9: did not start: no shell.');
    expect(resultText(job('j10', { state: 'done', startedAt: ended.startedAt, exitCode: null }), [])).toContain('ended with no exit code');
  });
});

describe('the list', () => {
  it('lists what runs, then what waits in order with why, then the latest done', () => {
    const now = Date.parse('2026-11-30T10:10:00.000Z');
    const jobs = [
      job('j1', { state: 'done', exitCode: 0, startedAt: '2026-11-30T10:00:00.000Z', endedAt: '2026-11-30T10:01:00.000Z' }),
      job('j2', { state: 'running', startedAt: '2026-11-30T10:05:00.000Z' }),
      job('j3'),
    ];
    expect(listText(jobs, new Map([['j3', 'j2 runs in this worktree']]), now).split('\n')).toEqual([
      expect.stringMatching(/^j2 running, started .+, pane 1:2 in \/work\/j2: pnpm check$/),
      'j3 queued 1st, pane 1:2 in /work/j3: pnpm check (waits: j2 runs in this worktree)',
      expect.stringMatching(/^j1 exit 0 after 1m00s, .+, pane 1:2 in \/work\/j1: pnpm check, log \/data\/jobs\/j1.log$/),
    ]);
    expect(listText([], new Map(), now)).toBe('no jobs');
  });

  it('keeps only the newest finished jobs', () => {
    const jobs = [...Array.from({ length: DONE_KEPT + 2 }, (_unused, index) => job(`j${index + 1}`, { state: 'done' })), job('j99')];
    const kept = trimmed(jobs);
    expect(kept).toHaveLength(DONE_KEPT + 1);
    expect(kept[0].id).toBe('j3');
    expect(kept.at(-1)?.id).toBe('j99');
  });

  it('answers a registration with where it stands, telling the agent to end its turn', () => {
    expect(registeredText(job('j4'), 2, 'j1 runs in this worktree', false)).toMatch(/^registered job j4, queued 2nd, waiting: j1 runs in this worktree\. End your turn now/);
    expect(registeredText(job('j4', { state: 'running' }), 0, undefined, true)).toMatch(/^already registered as job j4, running now\./);
  });

  it('spells a duration in minutes and seconds', () => {
    expect(duration(4_000)).toBe('4s');
    expect(duration(252_000)).toBe('4m12s');
  });
});
