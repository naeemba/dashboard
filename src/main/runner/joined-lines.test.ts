import { describe, expect, it } from 'vitest';
import type { AgentRecord } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import { joinedLines } from './joined-lines';

const line = (order: number, record: AgentRecord, session = 'theirs'): SessionLine => ({ order, time: `t${order}`, kind: 'event', session, record });
const says = (order: number, text: string, id = 'm', session?: string) => line(order, { kind: 'message', id, who: 'agent', append: [{ type: 'text', text }] }, session);

describe('joinedLines', () => {
  it('makes one line of the words of a message, under the number of its last and the time of its first', () => {
    expect(joinedLines([says(1, 'It '), says(2, 'is '), says(3, 'done.'), says(4, 'Next', 'n')])).toEqual([
      { ...says(1, 'It is done.'), order: 3 }, says(4, 'Next', 'n'),
    ]);
  });

  it('joins nothing across another line, another session, or words that replace the message', () => {
    const whole = line(5, { kind: 'message', id: 'm', who: 'agent', content: [{ type: 'text', text: 'Whole' }] });
    const lines = [says(1, 'a'), line(2, { kind: 'state', state: 'running' }), says(3, 'b'), says(4, 'c', 'm', 'child'), whole, says(6, 'd')];
    expect(joinedLines(lines)).toEqual(lines);
  });
});
