import { describe, expect, it } from 'vitest';
import type { QueuedWorker } from '../../shared/workers/worker-roster';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { COMMAND_SHOWN, DONE_SHOWN, placeOf, queuesScreen, screenRows, shownCommand, withdrawOf } from './queues';

const NOW = Date.parse('2026-12-01T10:10:00.000Z');

const start = (id: string, waits: string | null): QueuedWorker => ({ id, dispatcher: 2, project: 'api', place: '1st', about: 'run fix the bug', waits });

const job = (id: string, state: ListedJob['state'], more: Partial<ListedJob> = {}): ListedJob => ({
  id, state, command: 'pnpm check', folder: '/work/api.worktrees/fix-the-bug', worktree: '/work/api.worktrees/fix-the-bug', project: '/work/api', panes: ['2:3'], queuedAt: '2026-12-01T10:00:00.000Z',
  startedAt: null, endedAt: null, log: `/logs/${id}.log`, place: null, waits: null, ended: null, ...more,
});

const finished = (id: string, ended: string) => job(id, 'done', { startedAt: '2026-12-01T10:01:00.000Z', endedAt: '2026-12-01T10:05:30.000Z', ended });

describe('placeOf', () => {
  it('names the project and its worktree, cut', () => {
    expect(placeOf({ project: '/work/new-crm', worktree: '/work/new-crm.worktrees/treasury-sales-analytics-report' })).toBe('new-crm · treasury-sales-an…');
    expect(placeOf({ project: '/work/api', worktree: '/work/api/.claude/worktrees/fix' })).toBe('api · fix');
  });

  it('names a job in the project\'s own checkout by the project alone', () => {
    expect(placeOf({ project: '/work/pragma/insta', worktree: '/work/pragma/insta' })).toBe('insta');
  });
});

describe('shownCommand', () => {
  it('drops the cd to the folder, quoted or not', () => {
    expect(shownCommand('cd /home/sharp/x && node tsc --noEmit')).toBe('node tsc --noEmit');
    expect(shownCommand('cd "/a b" && cd sub&&pnpm test')).toBe('pnpm test');
    expect(shownCommand('pnpm lint && cd x')).toBe('pnpm lint && cd x');
  });

  it('cuts a long chain with an ellipsis', () => {
    const shown = shownCommand(Array.from({ length: 12 }, (_, at) => `pnpm step${at}`).join(' && '));
    expect(shown).toHaveLength(COMMAND_SHOWN);
    expect(shown.endsWith('…')).toBe(true);
  });
});

describe('queuesScreen', () => {
  it('groups the starts under the held line, each with its own reason under it', () => {
    const screen = queuesScreen({ entries: [start('q1', 'waits for card abc'), start('q2', null)], held: 'budget at 95%' }, [], NOW);
    expect(screen.held).toBe('budget at 95%');
    expect(screen.starts.map((group) => [group.heading, group.rows.length])).toEqual([['Waiting', 2]]);
    const [first, second] = screen.starts[0].rows;
    expect([first.mark, first.place, first.command, first.pane]).toEqual(['waiting', 'api', 'run fix the bug', 'q1']);
    expect(first.detail).toEqual(['run fix the bug', '1st in line · waits for card abc']);
    expect(second.detail).toEqual(['run fix the bug', '1st in line']);
    expect(first.target).toEqual({ kind: 'start', id: 'q1' });
  });

  it('leaves out an empty group and the held line over an empty queue', () => {
    const screen = queuesScreen({ entries: [], held: 'budget at 95%' }, [job('j1', 'running')], NOW);
    expect(screen.held).toBeNull();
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
    const screen = queuesScreen({ entries: [], held: null }, jobs, NOW);
    expect(screen.jobs.map((group) => [group.heading, group.rows.map((row) => row.key)])).toEqual([
      ['Running', ['job:j20']],
      ['Waiting', ['job:j21']],
      ['Finished', ['job:j0', 'job:j1', 'job:j2', 'job:j3', 'job:j4']],
    ]);
    const [running, queued, passed] = screenRows(screen);
    expect([running.mark, running.place, running.elapsed, running.ago, running.pane]).toEqual(['running', 'api · fix-the-bug', '7m55s', '', 'terminal 4']);
    expect([queued.mark, queued.elapsed]).toEqual(['waiting', '10m00s']);
    expect(queued.detail).toEqual(['pnpm check', 'j21 in /work/api.worktrees/fix-the-bug', 'waits: j20 runs in this worktree']);
    expect([passed.mark, passed.failure, passed.elapsed, passed.ago]).toEqual(['passed', '', '4m30s', '4 minutes ago']);
  });

  it('shows how a failed job failed, and its whole ending under it', () => {
    const [failed] = screenRows(queuesScreen({ entries: [], held: null }, [finished('j9', 'exit 2 after 42s')], NOW));
    expect([failed.mark, failed.failure]).toEqual(['failed', 'exit 2']);
    expect(failed.detail.at(-1)).toBe('exit 2 after 42s');
  });
});

describe('withdrawOf', () => {
  const screen = queuesScreen({ entries: [start('q1', null)], held: null }, [job('j1', 'running'), job('j3', 'queued', { place: '1st' }), job('j2', 'done')], NOW);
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
