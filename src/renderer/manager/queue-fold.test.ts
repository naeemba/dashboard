import { describe, expect, it } from 'vitest';
import type { QueuedWorker, QueueStanding } from '../../shared/workers/worker-roster';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { isQueueEmpty, queueFold } from './queue-fold';

const NOW = Date.parse('2026-12-01T10:10:00.000Z');

const start = (id: string, waits: string | null = null): QueuedWorker => ({
  id, dispatcher: 2, project: 'api', place: '1st', about: 'run fix the bug', title: 'fix the bug', waits,
});

const job = (id: string, state: ListedJob['state'], more: Partial<ListedJob> = {}): ListedJob => ({
  id, state, command: 'pnpm check', folder: '/work/api', worktree: '/work/api', project: '/work/api', worktreeRoots: [], panes: ['2:3'],
  queuedAt: '2026-12-01T10:00:00.000Z', startedAt: null, endedAt: null, log: `/logs/${id}.log`, place: null, waits: null, ended: null, ...more,
});

const NOTHING: QueueStanding = { entries: [], held: null, heldBy: null };

describe('queueFold', () => {
  it('says nothing while nothing waits or runs, finished jobs included', () => {
    const fold = queueFold(NOTHING, [job('j1', 'done', { ended: 'exit 0' })], NOW);
    expect(fold).toEqual({ summary: '', rows: [] });
    expect(isQueueEmpty(fold)).toBe(true);
  });

  it('counts the starts waiting, the jobs running and the jobs waiting', () => {
    const standing: QueueStanding = { entries: [start('q1'), start('q2')], held: '61% of week, over', heldBy: 'budget' };
    const jobs = [job('j1', 'running', { startedAt: '2026-12-01T10:05:00.000Z' }), job('j2', 'queued'), job('j3', 'done')];
    const fold = queueFold(standing, jobs, NOW);
    expect(fold.summary).toBe('2 starts waiting · 1 job running · 1 job waiting');
    expect(isQueueEmpty(fold)).toBe(false);
  });

  it('lists the starts, then the running jobs, then the waiting ones, and no finished job', () => {
    const jobs = [job('j3', 'done'), job('j2', 'queued'), job('j1', 'running', { startedAt: '2026-12-01T10:05:00.000Z' })];
    const fold = queueFold({ entries: [start('q1')], held: null, heldBy: null }, jobs, NOW);
    expect(fold.rows.map((row) => row.key)).toEqual(['q1', 'job:j1', 'job:j2']);
  });

  it('says why each start waits: its own reason, else what holds them all', () => {
    const standing: QueueStanding = { entries: [start('q1'), start('q2', 'after "Login"')], held: '3 running, the total cap is 3', heldBy: 'cap' };
    expect(queueFold(standing, [], NOW).rows.map((row) => row.meta)).toEqual(['api · 3 running, the total cap is 3', 'api · after "Login"']);
  });

  it('says what a waiting job waits on', () => {
    const [row] = queueFold(NOTHING, [job('j2', 'queued', { waits: 'the machine is busy' })], NOW).rows;
    expect(row.meta).toMatch(/· waits: the machine is busy$/);
  });
});
