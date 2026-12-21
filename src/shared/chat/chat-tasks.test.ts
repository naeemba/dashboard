import { describe, expect, it } from 'vitest';
import { applyTaskMessage, backgroundTarget, workflowTarget, pickedTask, stopTarget, taskDetail, taskOrder, type ChatTasks } from './chat-tasks';

const fold = (messages: Record<string, unknown>[], start: ChatTasks = []): ChatTasks =>
  messages.reduce(applyTaskMessage, start);
const startedTask = (id: string, extra: Record<string, unknown> = {}) =>
  ({ type: 'system', subtype: 'task_started', task_id: id, description: `Review ${id}`, subagent_type: 'general-purpose', ...extra });

describe('applyTaskMessage', () => {
  it('lists a started agent and counts what it does', () => {
    const tasks = fold([startedTask('a'), {
      type: 'system', subtype: 'task_progress', task_id: 'a', description: 'Review a',
      usage: { tool_uses: 3, total_tokens: 12_000, duration_ms: 31_400 }, last_tool_name: 'Read',
    }]);
    expect(tasks).toHaveLength(1);
    expect(taskDetail(tasks[0])).toBe('general-purpose · 3 tools · 12K tokens · 31s · Read');
  });

  it('keeps a count a progress message leaves out', () => {
    const progress = (usage: Record<string, unknown>) => ({ type: 'system', subtype: 'task_progress', task_id: 'a', usage });
    const tasks = fold([startedTask('a'), progress({ tool_uses: 3, total_tokens: 1_000, duration_ms: 4_000 }), progress({ total_tokens: 12_000 })]);
    expect(tasks[0]).toMatchObject({ tools: 3, tokens: 12_000, seconds: 4 });
  });

  it('drops a task when it ends, by its status or its notification', () => {
    const two = fold([startedTask('a'), startedTask('b')]);
    expect(fold([{ type: 'system', subtype: 'task_updated', task_id: 'a', patch: { status: 'completed' } }], two).map((task) => task.id)).toEqual(['b']);
    expect(fold([{ type: 'system', subtype: 'task_notification', task_id: 'b', status: 'stopped' }], two).map((task) => task.id)).toEqual(['a']);
  });

  it('leaves out Claude Code\'s own housekeeping', () => {
    expect(fold([startedTask('a', { ambient: true }), startedTask('b', { skip_transcript: true })])).toEqual([]);
  });

  it('takes the set of background tasks as the whole truth for background ones, and leaves foreground ones be', () => {
    const tasks = fold([startedTask('fore'), startedTask('gone', { is_backgrounded: true }),
      { type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'resumed', task_type: 'local_agent', description: 'Resumed' }] }]);
    expect(tasks.map((task) => task.id)).toEqual(['fore', 'resumed']);
  });

  it('drops a foreground task moved to the background once the background set no longer lists it', () => {
    const tasks = fold([startedTask('a'), { type: 'system', subtype: 'task_updated', task_id: 'a', patch: { is_backgrounded: true } },
      { type: 'system', subtype: 'background_tasks_changed', tasks: [] }]);
    expect(tasks).toEqual([]);
  });

  it('takes a workflow\'s name and parent from the task_started that follows its background entry', () => {
    const tasks = fold([
      { type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'w', task_type: 'local_workflow', description: 'Spec' }] },
      { type: 'system', subtype: 'task_started', task_id: 'w', description: 'Spec', workflow_name: 'spec', parent_task_id: 'p', is_backgrounded: true },
      { type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'w', task_type: 'local_workflow', description: 'Spec' }] },
    ]);
    expect(taskDetail(tasks[0])).toBe('spec');
    expect(tasks[0].parent).toBe('p');
  });

  it('keeps the same list for a message that is not about tasks, so nothing redraws', () => {
    const tasks = fold([startedTask('a')]);
    expect(applyTaskMessage(tasks, { type: 'system', subtype: 'status' })).toBe(tasks);
  });
});

describe('taskOrder', () => {
  it('puts each task under the one that started it, a level deeper', () => {
    const tasks = fold([startedTask('lead'), startedTask('other'), startedTask('helper', { parent_task_id: 'lead' })]);
    expect(taskOrder(tasks).map(({ task, depth }) => [task.id, depth])).toEqual([['lead', 0], ['helper', 1], ['other', 0]]);
  });
});

describe('backgroundTarget', () => {
  it('backgrounds everything with no task picked, and a picked foreground task by its tool call', () => {
    const [task] = fold([startedTask('a', { tool_use_id: 'toolu_1' })]);
    expect(backgroundTarget(null)).toEqual({ kind: 'all' });
    expect(backgroundTarget(task)).toEqual({ kind: 'one', toolUseId: 'toolu_1' });
  });

  it('refuses a task already in the background, or one with no tool call to name', () => {
    const [background, nameless] = fold([startedTask('a', { tool_use_id: 'toolu_1', is_backgrounded: true }), startedTask('b')]);
    expect(backgroundTarget(background).kind).toBe('refused');
    expect(backgroundTarget(nameless).kind).toBe('refused');
    expect(backgroundTarget('ended').kind).toBe('refused');
  });
});

describe('pickedTask', () => {
  it('answers the picked task, ended once it left the strip, and null with none picked', () => {
    const tasks = fold([startedTask('a')]);
    expect(pickedTask(tasks, null)).toBeNull();
    expect(pickedTask(tasks, 'a')).toBe(tasks[0]);
    expect(pickedTask(tasks, 'gone')).toBe('ended');
  });
});

describe('stopTarget', () => {
  it('stops the picked task and refuses with none picked or an ended one', () => {
    const [task] = fold([startedTask('a')]);
    expect(stopTarget(task)).toEqual({ kind: 'one', taskId: 'a', ask: 'Stop Review a? What it has not reported yet is lost.' });
    expect(stopTarget(null).kind).toBe('refused');
    expect(stopTarget('ended').kind).toBe('refused');
  });

  it('stops a shell command or a Monitor at once, and asks first for any other kind', () => {
    const tasks = fold([
      startedTask('a'),
      startedTask('r', { subagent_type: undefined, task_type: 'remote_agent' }),
      startedTask('w', { subagent_type: undefined, task_type: 'local_workflow', workflow_name: 'spec' }),
      startedTask('b', { subagent_type: undefined, task_type: 'local_bash', description: 'Serve the gallery' }),
      startedTask('m', { subagent_type: undefined, task_type: 'monitor_mcp', description: 'Watch the log' }),
    ]);
    const asks = tasks.map((each) => { const target = stopTarget(each); return target.kind === 'one' ? target.ask : 'refused'; });
    expect(asks).toEqual(['Stop Review a? What it has not reported yet is lost.', 'Stop Review r? What it has not reported yet is lost.', 'Stop Review w? Every agent still running in it is lost.', null, null]);
  });
});

describe('workflowTarget', () => {
  const tasks = fold([startedTask('a'), startedTask('w', { subagent_type: undefined, task_type: 'local_workflow', workflow_name: 'spec' })]);

  it('opens the picked workflow, else the first one listed, and refuses with none running', () => {
    expect(workflowTarget(tasks, tasks[1])).toEqual({ kind: 'open', task: tasks[1] });
    expect(workflowTarget(tasks, tasks[0])).toEqual({ kind: 'open', task: tasks[1] });
    expect(workflowTarget(tasks.slice(0, 1), null)).toEqual({ kind: 'refused', reason: 'No workflow is running.' });
  });
});
