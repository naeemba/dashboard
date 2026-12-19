import { describe, expect, it } from 'vitest';
import { applyTaskMessage, type ChatTasks } from '../../shared/chat/chat-tasks';
import type { FinishedTask } from '../../shared/chat/chat-agents';
import { ENDED_SHOWN_MS, keptRow, movedRow, nextRow, taskPanel } from './chat-task-panel';

const COMMAND = 'while pgrep -f x >/dev/null; do sleep 60; done; node "$DASHBOARD_COMMAND" pr land 1598 2>&1 | tail -3';
const shell = (id: string, description = COMMAND) => ({ type: 'system', subtype: 'task_started', task_id: id, task_type: 'local_bash', description });
const running = (...ids: string[]): ChatTasks => ids.reduce<ChatTasks>((tasks, id) => applyTaskMessage(tasks, shell(id), 0), []);
const ended = (id: string, status: string, exitCode?: number): FinishedTask => ({ ...running(id)[0], status, endedAt: 30_000, exitCode });

describe('taskPanel', () => {
  it('leads a shell command\'s row with its command in a few words, the whole line in its tooltip, and its time', () => {
    const [row] = taskPanel(running('a'), [], 125_000, false, null).rows;
    expect(row).toMatchObject({ name: 'pr land 1598', command: COMMAND, state: 'running', stateText: 'running', elapsed: '2m05s' });
  });

  it('keeps an ended task a minute with how it ended, then lets it go', () => {
    const finished = [ended('ok', 'completed', 0), ended('bad', 'failed', 3), ended('cut', 'killed')];
    const panel = taskPanel([], finished, 40_000, false, null);
    expect(panel.header).toBe('Tasks · 0 running · 3 ended');
    expect(panel.rows.map((each) => [each.state, each.stateText, each.elapsed])).toEqual([['done', 'done', '30s'], ['failed', 'exit 3', '30s'], ['stopped', 'stopped', '30s']]);
    expect(taskPanel([], finished, 30_000 + ENDED_SHOWN_MS + 1, false, null).rows).toEqual([]);
  });

  it('folds past four rows to three and a count of the rest, unless unfolded or picked below the fold', () => {
    const tasks = running('a', 'b', 'c', 'd', 'e');
    const panel = (unfolded: boolean, selected: string | null) => taskPanel(tasks, [], 0, unfolded, selected);
    expect([panel(false, null).rows.length, panel(false, null).hidden]).toEqual([3, 2]);
    expect(panel(true, null).rows).toHaveLength(5);
    expect(panel(false, 'd').rows).toHaveLength(5);
    expect(taskPanel(running('a', 'b', 'c', 'd'), [], 0, false, null).hidden).toBe(0);
  });
});

describe('the pick', () => {
  const ids = ['a', 'b', 'c'];

  it('walks the rows with the task key and lets go after the last, starting over from a row that left', () => {
    expect([null, 'a', 'b', 'c', 'gone'].map((id) => nextRow(ids, id))).toEqual(['a', 'b', 'c', null, 'a']);
  });

  it('moves with the arrows, held at either end', () => {
    expect([movedRow(ids, null, 1), movedRow(ids, 'a', -1), movedRow(ids, 'b', 1), movedRow(ids, 'c', 1), movedRow([], null, 1)]).toEqual(['a', 'a', 'c', 'c', null]);
  });

  it('is let go once the panel is empty', () => {
    expect([keptRow(['b'], 'a'), keptRow([], 'a')]).toEqual(['a', null]);
  });
});
