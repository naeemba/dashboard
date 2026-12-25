import { expect, it } from 'vitest';
import type { AgentRecord, ToolCallRecord } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import { followCalls, runningIn, type ToolCalls } from './running-calls';

const line = (record: AgentRecord, session = 'own'): SessionLine => ({ order: 1, time: '', kind: 'event', session, record });
const call = (id: string, more: Partial<ToolCallRecord> = {}, session?: string) => line({ kind: 'tool-call', id, ...more }, session);

it('has a call from its start to its end, whatever is said of it between', () => {
  const calls: ToolCalls = new Map();
  const follow = (...lines: SessionLine[]) => followCalls(calls, lines, 'own');
  expect(follow(call('a', { name: 'Bash', title: 'pnpm\ntest' }))).toBe(true);
  expect(follow(call('a', { append: [{ type: 'text', text: 'more' }] }))).toBe(false);
  expect(runningIn(calls)).toEqual([{ id: 'own a', name: 'Bash', about: 'pnpm test' }]);
  expect(follow(call('a', {}, 'child'))).toBe(true);
  expect(follow(call('a', { status: 'completed' }))).toBe(true);
  // Its output can come after its end.
  expect(follow(call('a', { append: [{ type: 'text', text: 'late' }] }))).toBe(false);
  expect(runningIn(calls).map(({ id }) => id)).toEqual(['child a']);
});

it('has none after the turn, a call that was cut included', () => {
  const calls: ToolCalls = new Map();
  followCalls(calls, [call('a'), line({ kind: 'state', state: 'idle' }, 'child')], 'own');
  expect(runningIn(calls)).toHaveLength(1);
  followCalls(calls, [line({ kind: 'state', state: 'idle' })], 'own');
  expect(runningIn(calls)).toEqual([]);
});
