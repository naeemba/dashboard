import type { ChatCommand } from '../../shared/keys/actions';
import { backgroundTarget, pickedTask, stopTarget, workflowTarget, type ChatTask, type ChatTasks } from '../../shared/chat/chat-tasks';
import { failureText } from '../../shared/errors/failure';
import { confirmOverlay } from '../app/overlay';
import type { AgentsView } from './chat-agents-view';
import type { TaskStrip } from './chat-task-strip';
import type { WorkflowView } from './chat-workflow-view';
import type { ChatViewOptions } from './chat-view';

// The keys about Claude's running tasks, as chat-view.ts's runCommand hands them on: the task key
// picks a strip row, the stop and background keys act on it, the agents key lists every agent, and
// the workflow key opens a workflow's phases.
export type TaskScreen = {
  options: ChatViewOptions;
  slot: number;
  strip: TaskStrip;
  // The tasks running now. The strip's own are the last painted, and a screen out of view paints none.
  running(): ChatTasks;
  agents: AgentsView;
  workflows: WorkflowView;
  stop(task: ChatTask | 'ended' | null): void;
};

export function runTaskCommand(command: ChatCommand, screen: TaskScreen): void {
  if (command === 'task-select') screen.strip.step();
  if (command === 'task-stop') screen.stop(screen.strip.picked(screen.running()));
  if (command === 'task-background') backgroundTask(screen);
  if (command === 'agents') screen.agents.show();
  if (command === 'workflow') showWorkflow(screen);
}

function showWorkflow({ options, strip, running, workflows }: TaskScreen): void {
  const target = workflowTarget(running(), strip.picked(running()));
  if (target.kind === 'refused') return options.onNotice(target.reason);
  workflows.open(target.task);
}

// The stop key on the picked strip row, a click on a row's stop mark, and the stop row of a workflow's
// panel. Anything but a shell command or a Monitor asks first (stopTarget); the keyboard goes back
// where it was after, or to `back` when that has hidden meanwhile, and a task that ended while the
// question was up is not stopped: `running` is the tasks running now.
export async function stopTask(options: ChatViewOptions, slot: number, task: ChatTask | 'ended' | null, running: () => ChatTasks, back: () => void): Promise<void> {
  let target = stopTarget(task);
  if (target.kind === 'one' && target.ask !== null) {
    const was = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const yes = await confirmOverlay(target.ask, 'Enter stops it. Escape lets it run.');
    was?.focus();
    if (document.activeElement !== was) back();
    if (!yes) return;
    target = stopTarget(pickedTask(running(), target.taskId));
  }
  if (target.kind === 'refused') return options.onNotice(target.reason);
  options.bridge.chatStopTask(slot, target.taskId).catch((error: unknown) => options.onError(`Task not stopped: ${failureText(error)}`));
}

function backgroundTask({ options, slot, strip, running }: TaskScreen): void {
  const target = backgroundTarget(strip.picked(running()));
  if (target.kind === 'refused') return options.onNotice(target.reason);
  options.bridge.chatBackgroundTasks(slot, target.kind === 'one' ? target.toolUseId : undefined).then((matched) => {
    if (!matched) options.onNotice(target.kind === 'one' ? 'That task is no longer in the foreground.' : 'Claude has no task running.');
  }, (error: unknown) => options.onError(`Not sent to the background: ${failureText(error)}`));
}
