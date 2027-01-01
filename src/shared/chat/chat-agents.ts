import { isRecord, stringOrEmpty as text } from '../app/is-record';
import { ranked, type SearchRow } from '../app/fuzzy';
import type { Refused } from '../app/bridge';
import type { ClosedBy } from '../app/closed-by';
import { printableLines } from '../app/printable-lines';
import { isShellCommand, messageUsage, taskDetail, taskName, taskOrder, type AgentUsage, type ChatTask, type ChatTasks } from './chat-tasks';

// The agents, workflows and background commands that ended this conversation, for the agents key's
// list, and what each agent did, for the Agent call that started it. The strip (chat-tasks.ts) drops a
// task when it ends; this keeps it, with the last count the session gave and how it ended.

// `status` is the session's own word, completed, failed, killed or stopped; `ended` when the task
// left the set of background tasks without one. A shell command's notification also gives its exit
// code, in its summary, and the last line it printed, which main reads off its output file
// (task-output-tail.ts); either is missing when the notification has not come or did not say.
// `endedAt` is when it left the running tasks, in ms.
export type FinishedTask = ChatTask & { status: string; endedAt: number; exitCode?: number; lastLine?: string };

// How many agents' whole conversations the transcript keeps, the newest started: each holds its tools'
// output, and a session that runs agents all day would hold every one of them for nobody.
export const KEPT_CONVERSATIONS = 20;

// The conversations kept once one has changed: past the cap the oldest started are dropped, but never
// a running agent's, which someone may still be watching and whose next message would otherwise start
// it again from there. More than the cap running keeps them all.
export function keptConversations<T>(agents: Record<string, T>, tasks: ChatTasks): Record<string, T> {
  const ids = Object.keys(agents);
  if (ids.length <= KEPT_CONVERSATIONS) return agents;
  const running = new Set(tasks.map((task) => task.toolUseId));
  const dropped = new Set(ids.filter((id) => !running.has(id)).slice(0, ids.length - KEPT_CONVERSATIONS));
  return Object.fromEntries(Object.entries(agents).filter(([id]) => !dropped.has(id)));
}

export type TaskOpening =
  | { kind: 'workflow' }
  | { kind: 'conversation'; id: string }
  | { kind: 'output'; taskId: string }
  | { kind: 'refused'; reason: string };

// What opening a task in the agents list or the strip does, by its kind: a workflow opens its panel,
// a background shell command or a Monitor the output it has written, and an agent its conversation.
// Any other kind, an MCP call or a remote agent, keeps no output the session can read. An agent still
// running that has said nothing yet opens empty and fills as it goes; a finished one without a
// conversation ran before the screen opened or was dropped for newer ones.
export function taskOpening(task: ChatTask | FinishedTask, agents: Record<string, unknown>): TaskOpening {
  if (task.workflow) return { kind: 'workflow' };
  if (task.output) return { kind: 'output', taskId: task.id };
  const name = taskName(task);
  if (!task.agent) return { kind: 'refused', reason: `${name} has nothing to show: only an agent, a workflow, a shell command or a Monitor opens.` };
  if (task.toolUseId === null) return { kind: 'refused', reason: `${name} has no conversation to show: the session did not name the call that started it.` };
  if (task.toolUseId in agents || !('status' in task)) return { kind: 'conversation', id: task.toolUseId };
  return { kind: 'refused', reason: `${name} has no conversation to show: only the last ${KEPT_CONVERSATIONS} agents' are kept, from when the screen opened.` };
}

// Where closing a sheet opened over the agents list or from the strip leads: Escape goes back a level,
// to the list, and a click beside the sheet closes it and opens nothing, the keyboard back in the box,
// as a click beside the context popup closes every level at once (chat-decision-14).
export function afterSheet(closedBy: ClosedBy): 'list' | 'box' {
  return closedBy === 'key' ? 'list' : 'box';
}

// What `chat-task:output` answers: the end of a shell or Monitor task's output, the last 8 KiB the
// session keeps, with the size of the whole, or why it cannot be read.
export type TaskOutputRead = { output: string; truncated: boolean; total_bytes: number } | Refused;

// Why main cannot ask the session for a task's output: no session, or a Claude Code without the call.
// Main asks only when `query` has getTaskOutput.
export function taskOutputRefusal(query: object | undefined): string {
  return query ? 'this version of Claude Code cannot read a task\'s output.' : 'the session has ended.';
}

export type TaskOutputShown = { kind: 'text'; text: string } | { kind: 'refused'; reason: string };

function sizeShown(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MiB` : `${Math.round(bytes / 1024)} KiB`;
}

// What the output viewer shows for one read: the output as plain lines, escape codes gone, with a
// first line saying how much was cut when the start was. A running task that has printed nothing yet
// shows empty and fills as it goes; an ended one with nothing to read printed nothing, or its file is gone.
export function taskOutputShown(name: string, read: TaskOutputRead, running: boolean): TaskOutputShown {
  if ('refused' in read) return { kind: 'refused', reason: `${name}'s output cannot be read: ${read.refused}` };
  if (read.output === '' && !running) return { kind: 'refused', reason: `${name} has no output to show: it printed nothing, or its output file is gone.` };
  const text = printableLines(read.output).join('\n');
  return { kind: 'text', text: read.truncated ? `… the start is cut: ${sizeShown(read.total_bytes)} written, only the last 8 KiB is kept\n${text}` : text };
}

export type OutputRead = { running: boolean; shown: TaskOutputShown };

// One read for the output viewer. Whether the task runs is asked before the read, so the read after
// it ends is the last one and holds what it printed as it exited.
export async function readTaskOutput(name: string, read: () => Promise<TaskOutputRead>, running: () => boolean): Promise<OutputRead> {
  const before = running();
  return { running: before, shown: taskOutputShown(name, await read(), before) };
}

// What the open viewer does with a later read: draw it and ask again while the task runs, draw it and
// stop once it has ended, or keep what it shows and stop when the read is refused. `draw` is null to keep.
export function followAfter(read: OutputRead): { draw: string | null; again: boolean } {
  if (read.shown.kind === 'refused') return { draw: null, again: false };
  return { draw: read.shown.text, again: read.running };
}

// The count an Agent call's result ends with, `<usage>subagent_tokens: 33075 tool_uses: 3
// duration_ms: 5329</usage>`, an older session's saying total_tokens; null for a result without one.
// It is what a conversation read back from disk has, since the task messages are never saved.
export function resultUsage(result: string): AgentUsage | null {
  const block = /<usage>([\s\S]*?)<\/usage>/.exec(result)?.[1];
  if (block === undefined) return null;
  const read = (name: string) => Number(new RegExp(`${name}:\\s*(\\d+)`).exec(block)?.[1] ?? 0);
  const tokens = read('subagent_tokens') || read('total_tokens');
  return tokens > 0 ? { tools: read('tool_uses'), tokens, seconds: Math.round(read('duration_ms') / 1000) } : null;
}

// The exit code a shell command's summary ends with: `completed (exit code 0)` or `failed with exit code 3`.
// The last match, since the summary opens with the call's description, which may say an exit code too.
function exitCodeOf(summary: string): number | undefined {
  const code = [...summary.matchAll(/exit code (\d+)/g)].at(-1)?.[1];
  return code === undefined ? undefined : Number(code);
}

function statusOf(message: Record<string, unknown>): string {
  const patch = isRecord(message.patch) ? message.patch : {};
  return text(message.status) || text(patch.status) || 'ended';
}

// What the agent reported back: the handback's text when it sent one, since the summary then only
// says the report went elsewhere.
function summaryOf(message: Record<string, unknown>): string {
  const handback = isRecord(message.handback_report) ? message.handback_report : {};
  return text(handback.text) || text(message.summary);
}

// The finished list after one task message, newest first. `running` and `after` are the strip's tasks
// before and after the message (applyTaskMessage). A task the message ended joins the list; the
// notification that follows an update's end fills in the final count and report.
export function finishedAfter(finished: FinishedTask[], running: ChatTasks, after: ChatTasks, message: Record<string, unknown>, now = Date.now()): FinishedTask[] {
  const left = running.filter((task) => !after.some((still) => still.id === task.id));
  const summary = summaryOf(message);
  const closing = (task: ChatTask | FinishedTask): FinishedTask => ({
    ...task, ...(messageUsage(message, task) ?? {}), summary: summary || task.summary, status: statusOf(message),
    endedAt: 'endedAt' in task ? task.endedAt : now,
    ...(isShellCommand(task) && { exitCode: exitCodeOf(text(message.summary)), lastLine: text(message.last_line) || undefined }),
  });
  if (left.length > 0) return [...left.map(closing).reverse(), ...finished];
  if (message.subtype !== 'task_notification' || !finished.some((task) => task.id === message.task_id)) return finished;
  return finished.map((task) => (task.id === message.task_id ? closing(task) : task));
}

// The answer a subagent's call handed back, or null for any other call and for a handback that was refused:
// the session marks that one only in the result's text, not as an error.
export function handedBack(name: string, input: Record<string, unknown>, result: string): string | null {
  if (name !== 'SubagentHandback' || /"success"\s*:\s*false/.test(result)) return null;
  return text(input.message).trim() || null;
}

export type AgentRow = SearchRow<ChatTask>;

// The agents key's list: what is running, in the strip's order, then what finished, newest first,
// narrowed by what is typed.
export function agentRows(running: ChatTasks, finished: FinishedTask[], query: string): AgentRow[] {
  // A finished shell command says its exit code and the last line it printed, in place of the
  // session's summary, which only says its name and exit code again. A Monitor keeps its summary.
  const ending = (task: ChatTask | FinishedTask): (string | undefined)[] => ('status' in task && isShellCommand(task)
    ? [task.exitCode === undefined ? undefined : `exit ${task.exitCode}`, taskDetail(task), task.lastLine]
    : [taskDetail(task), task.summary?.split('\n')[0]]);
  const row = (task: ChatTask, status: string): AgentRow => ({
    name: taskName(task),
    detail: [status, ...ending(task)].filter(Boolean).join(' · '),
    choice: task,
  });
  const rows = [...taskOrder(running).map(({ task }) => row(task, 'running')), ...finished.map((task) => row(task, task.status))];
  return ranked(rows, (each) => `${each.name} ${each.detail}`, query);
}
