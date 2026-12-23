import { describe, expect, it } from 'vitest';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { applyTaskMessage, type ChatTasks } from '../../shared/chat/chat-tasks';
import { registeredLead } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { liveLine, type LiveState } from './chat-live-line';

const STARTED = Date.parse('2026-12-23T10:00:00.000Z');

const listed = (fields: Partial<ListedJob>): ListedJob => ({
  id: 'j7', state: 'running', command: 'pnpm check', folder: '/work/app', worktree: '/work/app', project: '/work/app', worktreeRoots: [], panes: ['1:2'],
  queuedAt: '2026-12-23T09:59:00.000Z', startedAt: '2026-12-23T10:00:00.000Z', endedAt: null, log: '/data/jobs/j7.log', place: null, waits: null, ended: null, ...fields,
});

const registration = (id: string): Extract<ChatEntry, { kind: 'tool' }> => ({
  kind: 'tool', id: `call-${id}`, name: 'Bash', input: {}, result: { text: `${registeredLead(id, false)}the app types its result in when it ends`, images: [], isError: false },
});

const shell = (id: string): ChatTasks => applyTaskMessage([], { type: 'system', subtype: 'task_started', task_id: id, task_type: 'local_bash', description: 'pnpm test' }, STARTED);

const state = (fields: Partial<LiveState>): LiveState => ({ entries: [], jobs: [], tasks: [], turnStarted: null, now: STARTED + 134_000, ...fields });

describe('liveLine', () => {
  it('is nothing once nothing of the agent\'s is going', () => {
    expect(liveLine(state({}))).toBeNull();
  });

  it('names a job the screen registered, how long it has run, and where its log is', () => {
    const line = liveLine(state({ entries: [registration('j7')], jobs: [listed({})] }));
    expect(line).toEqual({ text: 'job j7: pnpm check · running 2m14s', more: 0, target: { kind: 'job', id: 'j7', log: '/data/jobs/j7.log' } });
  });

  it('counts a queued job from when it was queued, with its place', () => {
    const line = liveLine(state({ entries: [registration('j7')], jobs: [listed({ state: 'queued', startedAt: null, place: '2nd' })] }));
    expect(line?.text).toBe('job j7: pnpm check · queued 2nd 3m14s');
  });

  it('leaves out a job another screen registered, one that ended, and one whose result was typed in', () => {
    const typedIn = { ...registration('j8'), job: { id: 'j8', command: 'pnpm test', folder: '/work/app', ended: 'exit 0 after 5s', lines: ['ok'], log: '/data/jobs/j8.log' } };
    const jobs = [listed({ id: 'j6' }), listed({ id: 'j7', state: 'done', ended: 'exit 0 after 9s' }), listed({ id: 'j8' })];
    expect(liveLine(state({ entries: [{ kind: 'text', text: 'Registered.' }, { ...registration('j6'), name: 'Read' }, registration('j7'), typedIn], jobs }))).toBeNull();
  });

  it('names a task as the strip over the box does when no job is going', () => {
    const tasks = shell('t1');
    expect(liveLine(state({ tasks }))).toEqual({ text: 'pnpm test · shell command · 2m14s', more: 0, target: { kind: 'task', task: tasks[0] } });
  });

  it('says a turn under way is working when nothing else is', () => {
    expect(liveLine(state({ turnStarted: STARTED + 100_000 }))).toEqual({ text: 'working 34s', more: 0, target: { kind: 'turn' } });
  });

  it('puts the job first and counts the rest going beside it', () => {
    const line = liveLine(state({ entries: [registration('j7')], jobs: [listed({})], tasks: shell('t1'), turnStarted: STARTED }));
    expect(line).toMatchObject({ more: 2, target: { kind: 'job' } });
  });

  it('names a task before the turn waiting on it', () => {
    expect(liveLine(state({ tasks: shell('t1'), turnStarted: STARTED }))).toMatchObject({ more: 1, target: { kind: 'task' } });
  });
});
