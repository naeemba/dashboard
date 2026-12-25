import { expect, it } from 'vitest';
import type { AgentRecord } from '../../shared/agents/agent-record';
import { lastMessage } from './last-message';

const line = (record: AgentRecord, session = 'own') => ({ order: 1, time: '', kind: 'event' as const, session, record });
const says = (id: string, text: string, who: 'agent' | 'person' | 'thinking' = 'agent') => ({ kind: 'message' as const, id, who, append: [{ type: 'text' as const, text }] });

it('is the last one the agent itself wrote in the turn', () => {
  const lines = [line(says('p', 'Fix it', 'person')), line(says('a', 'Looking')), line(says('b', 'It ')), line(says('b', 'works')), line(says('t', 'Hm', 'thinking')), line(says('c', 'Found it'), 'child')];
  expect(lastMessage(lines, 'own')).toBe('It works');
  expect(lastMessage([...lines, line(says('q', 'And this', 'person'))], 'own')).toBe('');
});
