import { expect, it } from 'vitest';
import type { AgentRecord, SessionState } from '../../shared/agents/agent-record';
import { isTimeToLook } from './look-time';

const state = (now: SessionState): AgentRecord => ({ kind: 'state', state: now });
const ended: AgentRecord = { kind: 'terminal', id: 't', exit: { code: 0, signal: null } };

it.each<[string, AgentRecord, SessionState, boolean, boolean]>([
  ['the start of a turn', state('running'), 'idle', true, true],
  ['its end', state('idle'), 'running', true, true],
  ['going on after a question', state('running'), 'needs-you', true, false],
  ['a question', state('needs-you'), 'running', true, false],
  ['a command that ends in the background', ended, 'idle', true, true],
  ['one that ends during a turn', ended, 'running', true, false],
  ['more output in the background', { kind: 'terminal', id: 't', append: 'x' }, 'idle', true, false],
  ['a subagent that ends in the background', { kind: 'child', id: 'c', state: 'idle' }, 'idle', true, true],
  ['one that goes on there', { kind: 'child', id: 'c', state: 'running' }, 'idle', true, false],
  ['a new title of one', { kind: 'child', id: 'c', title: 'Look' }, 'idle', true, false],
  ['a subagent\'s own end in the background', state('idle'), 'idle', false, true],
  ['the same during a turn', state('idle'), 'running', false, false],
  ['what the agent says', { kind: 'message', id: 'm', who: 'agent' }, 'idle', true, false],
])('%s', (_, record, before, isOwn, isTime) => {
  expect(isTimeToLook(record, before, isOwn)).toBe(isTime);
});
