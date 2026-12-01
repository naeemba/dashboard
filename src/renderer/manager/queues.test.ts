import { describe, expect, it } from 'vitest';
import type { QueuedWorker } from '../../shared/workers/worker-roster';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { DONE_SHOWN, queuesScreen, withdrawOf } from './queues';

const clock = (time: string) => time.slice(11, 16);

const start = (id: string, waits: string | null): QueuedWorker => ({ id, dispatcher: 2, project: 'api', place: '1st', about: 'run fix the bug', waits });

const job = (id: string, state: ListedJob['state'], more: Partial<ListedJob> = {}): ListedJob => ({
  id, state, command: 'pnpm check', folder: '/work/api', panes: ['2:3'], queuedAt: '2026-12-01T10:00:00.000Z',
  startedAt: null, endedAt: null, log: `/logs/${id}.log`, place: null, waits: null, ended: null, ...more,
});

describe('queuesScreen', () => {
  it('lists a start with its own reason and leaves the held one to the held line', () => {
    const screen = queuesScreen({ entries: [start('q1', 'waits for card abc'), start('q2', null)], held: 'budget at 95%' }, [], clock);
    expect(screen.starts.map((row) => [row.name, row.detail])).toEqual([
      ['api · q1', '1st in line · waits for card abc · run fix the bug'],
      ['api · q2', '1st in line · run fix the bug'],
    ]);
    expect(screen.held).toBe('budget at 95%');
    expect(screen.starts[0].target).toEqual({ kind: 'start', id: 'q1' });
  });

  it('says no held line over an empty queue', () => {
    expect(queuesScreen({ entries: [], held: 'budget at 95%' }, [], clock).held).toBeNull();
  });

  it('lists jobs running, queued, then the newest finished, with clock times and what waited', () => {
    const done = Array.from({ length: DONE_SHOWN + 2 }, (_, at) => job(`j${at}`, 'done', {
      startedAt: '2026-12-01T10:01:00.000Z', endedAt: '2026-12-01T10:05:30.000Z', ended: 'exit 0 after 4m30s',
    }));
    const jobs = [
      job('j20', 'running', { startedAt: '2026-12-01T10:02:05.000Z' }),
      job('j21', 'queued', { place: '1st', waits: 'j20 runs in this worktree' }),
      ...done,
    ];
    const rows = queuesScreen({ entries: [], held: null }, jobs, clock).jobs;
    expect(rows.map((row) => row.name)).toEqual(['j20 running', 'j21 queued 1st', 'j0 done', 'j1 done', 'j2 done', 'j3 done', 'j4 done']);
    expect(rows[0].detail).toBe('waited 2m05s · running since 10:02 · pane 2:3 · /work/api · pnpm check');
    expect(rows[1].detail).toBe('queued at 10:00 · waits: j20 runs in this worktree · pane 2:3 · /work/api · pnpm check');
    expect(rows[2].detail).toBe('exit 0 after 4m30s · waited 1m00s · ended at 10:05 · pane 2:3 · /work/api · pnpm check');
  });
});

describe('withdrawOf', () => {
  const screen = queuesScreen({ entries: [start('q1', null)], held: null }, [job('j1', 'running'), job('j3', 'queued', { place: '1st' }), job('j2', 'done')], clock);
  const [running, queued, finished] = screen.jobs;

  it('takes a queued start or a job not done', () => {
    expect(withdrawOf(screen.starts[0])).toEqual({ kind: 'start', id: 'q1' });
    expect(withdrawOf(running)).toEqual({ kind: 'job', job: job('j1', 'running') });
    expect(withdrawOf(queued)).toEqual({ kind: 'job', job: job('j3', 'queued', { place: '1st' }) });
  });

  it('refuses a finished job and nothing selected', () => {
    expect(withdrawOf(finished)).toEqual({ refused: 'j2 has finished; only a queued or running job is cancelled.' });
    expect(withdrawOf(undefined)).toEqual({ refused: 'Nothing is selected to withdraw.' });
  });
});
