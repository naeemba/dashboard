import { isToolCallRunning } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import { oneLineCut } from '../../shared/workers/done-report';
import type { ToolCall } from '../workers/session-cli';

// The tool calls of a turn, those that ended too: an update of one leaves out what did not change, and with
// no status on it, one that ended would look like one that starts.
export type ToolCalls = Map<string, Required<ToolCall> & { isRunning: boolean }>;

// Brings `calls` up to the lines, and answers whether one started or ended. A subagent's count too, as the
// agent waits for it. `own` is the agent's own name for the session, whose turn's end ends them all.
export function followCalls(calls: ToolCalls, lines: readonly SessionLine[], own: string | null | undefined): boolean {
  let isChanged = false;
  for (const line of lines) {
    if (line.kind === 'opened' || line.kind === 'closed') calls.clear();
    if (line.kind !== 'event') continue;
    const { record, session } = line;
    if (record.kind === 'state' && record.state === 'idle' && session === own) calls.clear();
    if (record.kind !== 'tool-call') continue;
    const id = `${session} ${record.id}`;
    const before = calls.get(id);
    const isRunning = record.status === undefined && before !== undefined ? before.isRunning : isToolCallRunning(record.status, 'running');
    calls.set(id, {
      id, isRunning, name: record.name ?? before?.name ?? record.action ?? 'A tool',
      about: record.title == null ? before?.about ?? '' : oneLineCut(record.title),
      since: before?.since ?? Date.parse(line.time),
    });
    isChanged ||= isRunning !== (before?.isRunning ?? false);
  }
  return isChanged;
}

export const runningIn = (calls: ToolCalls): ToolCall[] => [...calls.values()].filter(({ isRunning }) => isRunning).map(({ id, name, about, since }) => ({ id, name, about, since }));
