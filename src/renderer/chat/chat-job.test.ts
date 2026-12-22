import { describe, expect, it } from 'vitest';
import { jobResult, resultText } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { registeredCard, resultCard } from './chat-job';

const listed = (fields: Partial<ListedJob>): ListedJob => ({
  id: 'j7', state: 'queued', command: 'pnpm test', folder: '/work/app', worktree: '/work/app', project: '/work/app', worktreeRoots: [], panes: ['1:2'], queuedAt: '2026-12-01T10:00:00.000Z',
  startedAt: null, endedAt: null, log: '/data/jobs/j7.log', place: null, waits: null, ended: null, ...fields,
});

describe('registeredCard', () => {
  it('follows the job through the queue: waiting with its place and why, running, then passed, failed or cancelled', () => {
    expect(registeredCard('j7', [listed({ place: '2nd', waits: 'j6 runs in this worktree' })])).toEqual({
      id: 'j7', state: 'waiting', command: 'pnpm test', folder: 'app', standing: 'queued 2nd', lines: null, log: '/data/jobs/j7.log', waits: 'j6 runs in this worktree',
    });
    expect(registeredCard('j7', [listed({ state: 'running' })])).toMatchObject({ state: 'running', standing: 'running' });
    expect(registeredCard('j7', [listed({ state: 'done', ended: 'exit 0 after 58s' })])).toMatchObject({ state: 'passed', standing: 'exit 0 after 58s' });
    expect(registeredCard('j7', [listed({ state: 'done', ended: 'cancelled by you on the manager' })])).toMatchObject({ state: 'cancelled' });
  });

  it('says so of a job the queue no longer lists', () => {
    expect(registeredCard('j7', [listed({ id: 'j8' })])).toMatchObject({ state: 'gone', command: 'j7', log: null });
  });
});

describe('resultCard', () => {
  it('draws the result as it ended, with the lines it carried', () => {
    const result = jobResult(resultText({ id: 'j7', command: 'pnpm test', folder: '/work/app', log: '/l', startedAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:00:58.000Z', exitCode: 1 }, ['FAIL']));
    expect(result && resultCard(result)).toEqual({
      id: 'j7', state: 'failed', command: 'pnpm test', folder: 'app', standing: 'exit 1 after 58s', lines: ['FAIL'], log: '/l', waits: null,
    });
  });
});
