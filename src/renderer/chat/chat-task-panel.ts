import { duration } from '../../shared/app/age';
import { clampIndex } from '../../shared/app/clamp-index';
import type { FinishedTask } from '../../shared/chat/chat-agents';
import { taskCommand, taskDetail, taskName, taskOrder, type ChatTask, type ChatTasks } from '../../shared/chat/chat-tasks';

// The panel over the box listing Claude's tasks (chat-task-strip.ts draws it): a header counting them,
// then a row a task, each with what it is, how it stands and how long it has run. A task that ended
// stays a minute with how it ended, so a command that failed is seen failing, not just gone. Past
// FOLDED_ROWS + 1 rows it shows the first FOLDED_ROWS and a `+N more` row, until it is unfolded or
// the pick moves below the fold.

const FOLDED_ROWS = 3;
export const ENDED_SHOWN_MS = 60_000;

type TaskState = 'running' | 'done' | 'failed' | 'stopped';

export type PanelRow = {
  id: string;
  depth: number;
  name: string;
  // The whole command line, for the row's tooltip; empty for a task that runs none.
  command: string;
  detail: string;
  // A running agent's one-line summary, when the session writes one; empty otherwise.
  summary: string;
  state: TaskState;
  stateText: string;
  elapsed: string;
};

export type Panel = { header: string; rows: PanelRow[]; hidden: number; ids: string[] };

// How an ended task finished: a shell command by its exit code when the session gave one.
function endedState(task: FinishedTask): { state: TaskState; text: string } {
  if (task.status === 'killed' || task.status === 'stopped') return { state: 'stopped', text: 'stopped' };
  if (task.status === 'failed' || (task.exitCode ?? 0) !== 0) return { state: 'failed', text: task.exitCode === undefined ? 'failed' : `exit ${task.exitCode}` };
  return { state: 'done', text: 'done' };
}

function row(task: ChatTask, depth: number, state: { state: TaskState; text: string }, milliseconds: number): PanelRow {
  return {
    id: task.id, depth, name: taskName(task), command: taskCommand(task), detail: taskDetail(task),
    summary: state.state === 'running' ? task.summary?.split('\n')[0] ?? '' : '',
    state: state.state, stateText: state.text, elapsed: duration(Math.max(task.seconds * 1000, milliseconds)),
  };
}

export function taskPanel(running: ChatTasks, finished: readonly FinishedTask[], now: number, unfolded: boolean, selected: string | null): Panel {
  const live = taskOrder(running).map(({ task, depth }) => row(task, depth, { state: 'running', text: 'running' }, now - task.startedAt));
  const recent = finished
    .filter((task) => now - task.endedAt <= ENDED_SHOWN_MS)
    .map((task) => row(task, 0, endedState(task), task.endedAt - task.startedAt));
  const rows = [...live, ...recent];
  const folds = !unfolded && rows.length > FOLDED_ROWS + 1 && rows.findIndex((each) => each.id === selected) < FOLDED_ROWS;
  const header = ['Tasks', `${live.length} running`, ...(recent.length > 0 ? [`${recent.length} ended`] : [])].join(' · ');
  return { header, rows: folds ? rows.slice(0, FOLDED_ROWS) : rows, hidden: folds ? rows.length - FOLDED_ROWS : 0, ids: rows.map((each) => each.id) };
}

// The row the task key picks next: the first with none picked, then each in turn, then none again
// after the last, so the key also lets go of the panel. One that left the panel starts over.
export function nextRow(ids: readonly string[], selected: string | null): string | null {
  const at = selected === null ? -1 : ids.indexOf(selected);
  return ids[at + 1] ?? null;
}

// The row an arrow moves the pick to, held at either end; the first with none picked.
export function movedRow(ids: readonly string[], selected: string | null, by: number): string | null {
  const at = selected === null ? -1 : ids.indexOf(selected);
  return ids.length === 0 ? null : ids[at === -1 ? 0 : clampIndex(at + by, ids.length - 1)];
}

// The pick kept when the panel changes: let go once it is empty, so a pick whose task ended refuses
// only while other rows show, never for the rest of the pane's life.
export function keptRow(ids: readonly string[], selected: string | null): string | null {
  return ids.length === 0 ? null : selected;
}
