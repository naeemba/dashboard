import { describe, expect, it } from 'vitest';
import type { Board, Card } from '../../shared/board/board';
import type { ListedJob } from '../../shared/jobs/listed-job';
import type { ManagerRow } from '../../shared/manager/manager';
import { localDay, pageLive } from './pages-live';

const card = (id: string, extra: Partial<Card> = {}): Card => ({ id, title: `card ${id}`, notes: '', priority: 'medium', parent: null, ...extra });
const board = (columns: Record<string, Card[]>): Board => ({ columns: Object.entries(columns).map(([name, cards]) => ({ name, cards })) } as Board);
const job = (state: ListedJob['state'], ended: string | null, command = 'pnpm test'): ListedJob => ({ state, ended, command } as ListedJob);

const now = new Date(2026, 11, 23, 9).getTime();
const live = pageLive({
  rows: [{ name: 'dashboard', panes: [{ index: 0, name: 'main', state: 'quiet' }, { index: 1, name: 'terminal 1', state: 'waiting' }, { index: -1, name: 'nvim', state: 'quiet' }] } as unknown as ManagerRow],
  boards: [
    { project: 'dashboard', board: board({ Todo: [card('a', { milestone: 'v2.85', pullRequest: 7 })], Done: [card('b', { milestone: 'v2.85', pullRequest: 6 })], Cancelled: [card('c', { milestone: 'v2.85' })] }), pullRequests: { a: { status: 'failed', url: null }, b: { status: 'merged', url: null } } },
    { project: 'site', board: board({ Todo: [], Done: [card('d', { milestone: 'v2.85' })], Cancelled: [] }), pullRequests: {} },
  ],
  budget: undefined,
  jobs: [job('running', null, 'pnpm check'), job('queued', null), job('done', 'exit 2'), job('done', 'exit 0 after 2m')],
  now,
});

describe('pageLive', () => {
  it('counts a milestone over every board, or the one named, Cancelled left out', () => {
    expect(live.milestone('v2.85', undefined)).toEqual({ name: 'v2.85', done: 2, total: 3 });
    expect(live.milestone('v2.85', 'dashboard')).toEqual({ name: 'dashboard v2.85', done: 1, total: 2 });
    expect(live.milestone('v9', undefined)).toBeNull();
  });

  it('lists the workers but main and the editor, and the pull requests not merged', () => {
    expect(live.workers).toEqual([{ project: 'dashboard', name: 'terminal 1', state: 'waiting' }]);
    expect(live.pullRequests).toEqual([{ project: 'dashboard', number: 7, title: 'card a', status: 'checks failed', failing: true }]);
  });

  it('counts the jobs, a failure by how it ended', () => {
    expect(live.jobs).toEqual({ running: 1, queued: 1, failed: 1, commands: ['pnpm check'] });
  });

  it('names today in local time', () => {
    expect(localDay(now)).toBe('2026-12-23');
    expect(live.today).toBe('2026-12-23');
  });
});
