import { describe, expect, it } from 'vitest';
import { applyTaskMessage, type ChatTasks } from '../../shared/chat/chat-tasks';
import type { FinishedTask } from '../../shared/chat/chat-agents';
import { ENDED_SHOWN_MS, keptRow, movedRow, nextRow, picksBelowFold, taskPanel } from './chat-task-panel';

const COMMAND = 'while pgrep -f x >/dev/null; do sleep 60; done; node "$DASHBOARD_COMMAND" pr land 1598 2>&1 | tail -3';
const shell = (id: string, description = COMMAND) => ({ type: 'system', subtype: 'task_started', task_id: id, task_type: 'local_bash', description });
// Each with its Bash call read, as the transcript reads it once task_started names the call: one that
// gave no description, so the session describes the task by its command.
const running = (...ids: string[]): ChatTasks => ids.reduce<ChatTasks>((tasks, id) => applyTaskMessage(tasks, shell(id), 0), [])
  .map((task) => ({ ...task, call: { description: '', command: COMMAND } }));
const ended = (id: string, status: string, exitCode?: number): FinishedTask => ({ ...running(id)[0], status, endedAt: 30_000, exitCode });

describe('taskPanel', () => {
  it('leads a shell command\'s row with its command in a few words, the whole line in its tooltip, and its time', () => {
    const [row] = taskPanel(running('a'), [], 125_000, false).rows;
    expect(row).toMatchObject({ name: 'pr land 1598', command: COMMAND, state: 'running', stateText: 'running', elapsed: '2m05s' });
  });

  it('leads a shell command\'s row with the session\'s description whole when its call is not read', () => {
    const description = 'Print the date every second for ten minutes';
    const [row] = taskPanel(applyTaskMessage([], shell('a', description), 0), [], 0, false).rows;
    expect(row.name).toBe(description);
  });

  it('keeps an ended task a minute with how it ended, then lets it go', () => {
    const finished = [ended('ok', 'completed', 0), ended('bad', 'failed', 3), ended('cut', 'killed'), ended('gone', 'ended')];
    const panel = taskPanel([], finished, 40_000, false);
    expect(panel.header).toBe('Tasks · 0 running · 4 ended');
    expect(panel.rows.map((each) => [each.state, each.stateText, each.elapsed])).toEqual([['done', 'done', '30s'], ['failed', 'exit 3', '30s'], ['stopped', 'stopped', '30s'], ['ended', 'ended', '30s']]);
    expect(taskPanel([], finished, 30_000 + ENDED_SHOWN_MS + 1, false).rows).toEqual([]);
  });

  it('folds past four rows to three and a count of the rest, unless unfolded', () => {
    const tasks = running('a', 'b', 'c', 'd', 'e');
    const folded = taskPanel(tasks, [], 0, false);
    expect([folded.rows.length, folded.hidden]).toEqual([3, 2]);
    expect(taskPanel(tasks, [], 0, true).rows).toHaveLength(5);
    expect(taskPanel(running('a', 'b', 'c', 'd'), [], 0, false).hidden).toBe(0);
  });

  it('unfolds when the pick moves to a row the fold hides, and only then', () => {
    const tasks = running('a', 'b', 'c', 'd', 'e');
    const folded = taskPanel(tasks, [], 0, false);
    expect(['c', 'd', null, 'gone'].map((id) => picksBelowFold(folded, id))).toEqual([false, true, false, false]);
    expect(picksBelowFold(taskPanel(tasks, [], 0, true), 'd')).toBe(false);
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
