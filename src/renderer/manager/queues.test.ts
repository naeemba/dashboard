import { describe, expect, it } from 'vitest';
import type { QueuedWorker } from '../../shared/workers/worker-roster';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { DONE_SHOWN, placeOf, queuesScreen, screenRows, withdrawOf } from './queues';

const NOW = Date.parse('2026-12-01T10:10:00.000Z');

const start = (id: string, waits: string | null): QueuedWorker => ({ id, dispatcher: 2, project: 'api', place: '1st', about: 'run fix the bug', title: 'fix the bug', waits });

const job = (id: string, state: ListedJob['state'], more: Partial<ListedJob> = {}): ListedJob => ({
  id, state, command: 'pnpm check', folder: '/work/api.worktrees/fix-the-bug', worktree: '/work/api.worktrees/fix-the-bug', project: '/work/api', worktreeRoots: ['/work/api.worktrees'], panes: ['2:3'], queuedAt: '2026-12-01T10:00:00.000Z',
  startedAt: null, endedAt: null, log: `/logs/${id}.log`, place: null, waits: null, ended: null, ...more,
});

const finished = (id: string, ended: string) => job(id, 'done', { startedAt: '2026-12-01T10:01:00.000Z', endedAt: '2026-12-01T10:05:30.000Z', ended });

describe('placeOf', () => {
  it('names the project and its worktree, whole', () => {
    expect(placeOf({ project: '/work/new-crm', worktree: '/work/new-crm.worktrees/treasury-sales-analytics-report', worktreeRoots: ['/work/new-crm.worktrees'] })).toBe('new-crm · treasury-sales-analytics-report');
    expect(placeOf({ project: '/work/api', worktree: '/work/api/.claude/worktrees/fix', worktreeRoots: ['/work/api.worktrees'] })).toBe('api · fix');
  });

  it('names a job in a worktree under the project\'s own worktrees setting by the project', () => {
    const roots = ['/work/smokey-shop/.worktrees', '/work/smokey-shop.worktrees'];
    expect(placeOf({ project: '/work/smokey-shop', worktree: '/work/smokey-shop/.worktrees/fix-login', worktreeRoots: roots })).toBe('smokey-shop · fix-login');
    expect(placeOf({ project: '/work/smokey-shop', worktree: '/scratch/trees/fix-login', worktreeRoots: ['/scratch/trees'] })).toBe('smokey-shop · fix-login');
  });

  it('names a job in the project\'s own checkout by the project alone', () => {
    expect(placeOf({ project: '/work/pragma/insta', worktree: '/work/pragma/insta', worktreeRoots: ['/work/pragma/insta.worktrees'] })).toBe('insta');
  });

  it('names a worktree of another repository by its own name, not as one of the project\'s', () => {
    expect(placeOf({ project: '/work/api', worktree: '/work/web', worktreeRoots: ['/work/api.worktrees'] })).toBe('web');
  });

  it('names a folder inside a project that is not a repository by its path there', () => {
    expect(placeOf({ project: '/work/notes', worktree: '/work/notes/scripts', worktreeRoots: ['/work/notes.worktrees'] })).toBe('notes/scripts');
  });
});

describe('queuesScreen', () => {
  it('lists a start by what it starts, under it its project and what it waits on', () => {
    const screen = queuesScreen({ entries: [start('q1', 'after "Discount codes"'), start('q2', null)], held: '4 running, the total cap is 4', heldBy: 'cap' }, [], NOW);
    expect(screen.starts.map((group) => [group.heading, group.rows.length])).toEqual([['Waiting', 2]]);
    const [first, second] = screen.starts[0].rows;
    expect([first.mark, first.title, first.isCommand, first.meta]).toEqual(['waiting', 'fix the bug', false, 'api · after "Discount codes"']);
    expect(second.meta).toBe('api · 4 running, the total cap is 4');
    expect(first.detail).toEqual(['1st in line: run fix the bug']);
    expect(first.target).toEqual({ kind: 'start', id: 'q1' });
  });

  it('leaves out an empty group', () => {
    const screen = queuesScreen({ entries: [], held: null, heldBy: null }, [job('j1', 'running')], NOW);
    expect(screen.starts).toEqual([]);
    expect(screen.jobs.map((group) => group.heading)).toEqual(['Running']);
  });

  it('groups jobs running, waiting and the newest finished, with how long and how long ago', () => {
    const done = Array.from({ length: DONE_SHOWN + 2 }, (_, at) => finished(`j${at}`, 'exit 0 after 4m30s'));
    const jobs = [
      job('j20', 'running', { startedAt: '2026-12-01T10:02:05.000Z' }),
      job('j21', 'queued', { place: '1st', waits: 'j20 runs in this worktree' }),
      ...done,
    ];
    const screen = queuesScreen({ entries: [], held: null, heldBy: null }, jobs, NOW);
    expect(screen.jobs.map((group) => [group.heading, group.rows.map((row) => row.key)])).toEqual([
      ['Running', ['job:j20']],
      ['Waiting', ['job:j21']],
      ['Finished', ['job:j0', 'job:j1', 'job:j2', 'job:j3', 'job:j4']],
    ]);
    expect(screen.jobs.map((group) => group.count)).toEqual([1, 1, DONE_SHOWN + 2]);
    const [running, queued, passed] = screenRows(screen);
    expect([running.mark, running.title, running.isCommand, running.meta]).toEqual(['running', 'pnpm check', true, 'api · fix-the-bug · 7m55s · terminal 4']);
    expect([queued.mark, queued.meta]).toEqual(['waiting', 'api · fix-the-bug · 10m00s · terminal 4']);
    expect(queued.detail).toEqual(['pnpm check', 'j21 in /work/api.worktrees/fix-the-bug', 'waits: j20 runs in this worktree']);
    expect([passed.mark, passed.failure, passed.meta]).toEqual(['passed', '', 'api · fix-the-bug · 4m30s · 4 minutes ago · terminal 4']);
  });

  it('shows how a failed job failed, and its whole ending under it', () => {
    const [failed] = screenRows(queuesScreen({ entries: [], held: null, heldBy: null }, [finished('j9', 'exit 2 after 42s')], NOW));
    expect([failed.mark, failed.failure]).toEqual(['failed', 'exit 2']);
    expect(failed.detail.at(-1)).toBe('exit 2 after 42s');
  });

  it('marks a cancelled job apart from a failure, with no failure on its first line', () => {
    const [cancelled] = screenRows(queuesScreen({ entries: [], held: null, heldBy: null }, [finished('j9', 'cancelled by you on the manager')], NOW));
    expect([cancelled.mark, cancelled.failure, cancelled.meta]).toEqual(['cancelled', '', 'api · fix-the-bug · cancelled · 4m30s · 4 minutes ago · terminal 4']);
  });
});

describe('withdrawOf', () => {
  const screen = queuesScreen({ entries: [start('q1', null)], held: null, heldBy: null }, [job('j1', 'running'), job('j3', 'queued', { place: '1st' }), job('j2', 'done')], NOW);
  const [queuedStart, running, queued, done] = screenRows(screen);

  it('takes a queued start or a job not done', () => {
    expect(withdrawOf(queuedStart)).toEqual({ kind: 'start', id: 'q1' });
    expect(withdrawOf(running)).toEqual({ kind: 'job', job: job('j1', 'running') });
    expect(withdrawOf(queued)).toEqual({ kind: 'job', job: job('j3', 'queued', { place: '1st' }) });
  });

  it('refuses a finished job and nothing selected', () => {
    expect(withdrawOf(done)).toEqual({ refused: 'j2 has finished; only a queued or running job is cancelled.' });
    expect(withdrawOf(undefined)).toEqual({ refused: 'Nothing is selected to withdraw.' });
  });
});
