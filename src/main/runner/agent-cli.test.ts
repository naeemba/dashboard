import { describe, expect, it } from 'vitest';
import type { AgentRecord } from '../../shared/agents/agent-record';
import { parseAgentCommand, turnWatcher } from './agent-cli';
import type { SessionLine } from '../../shared/agents/session-line';

describe('the agent command', () => {
  it.each([
    [['start', '--profile', 'quick', 'look around'], { verb: 'start', input: { prompt: 'look around', profile: 'quick' }, follows: true }],
    [['send', 's1', 'go on'], { verb: 'send', input: { session: 's1', text: 'go on' }, follows: true }],
    [['answer', 's1', 'q1', 'yes'], { verb: 'answer', input: { session: 's1', question: 'q1', answer: { choice: 'yes' } }, follows: true }],
    [['answer', 's1', 'q1', '{"color":"red"}'], { verb: 'answer', input: { session: 's1', question: 'q1', answer: { values: { color: 'red' } } }, follows: true }],
    [['answer', 's1', 'q1', 'decline'], { verb: 'answer', input: { session: 's1', question: 'q1', answer: { none: 'declined' } }, follows: true }],
    [['stop', 's1'], { verb: 'stop', input: { session: 's1' }, follows: false }],
    [['list'], { verb: 'list', input: {}, follows: false }],
    [['read', 's1', '4'], { verb: 'read', input: { session: 's1', after: '4' }, follows: false }],
  ])('reads %j', (words, command) => {
    expect(parseAgentCommand(words)).toEqual(command);
  });

  it.each([[['start']], [['start', 'one', 'two']], [['start', '--level', 'go-ahead', 'one']], [['send', 's1']], [['answer', 's1', 'q1', '{bent']], [['cancel']], [['read']], [['list', 'all']], [['dance']], [['send', '--level', 'ask', 's1', 'x']]])('refuses %j', (words) => {
    expect(parseAgentCommand(words)).toHaveProperty('message');
  });
});

describe('the end of what is followed', () => {
  const event = (record: AgentRecord): SessionLine => ({ order: 1, time: '', kind: 'event', session: 's', record });

  const asked: AgentRecord = { kind: 'question', id: 'q', asks: 'form', title: '', form: {} };

  it('is the idle after a turn, not one before it', () => {
    const isOver = turnWatcher();
    const ends = [{ kind: 'state', state: 'idle' }, { kind: 'state', state: 'running' }, { kind: 'message', id: 'm', who: 'agent' }, { kind: 'state', state: 'idle' }] as const;
    expect(ends.map((record) => isOver([event(record)]))).toEqual([false, false, false, true]);
  });

  it('is the idle after a message or an answer that went into the turn going on', () => {
    const idle = event({ kind: 'state', state: 'idle' });
    const heard: AgentRecord[] = [{ kind: 'message', id: 'm', who: 'person' }, { kind: 'question', id: 'q', answer: { choice: 'yes' }, by: 'person' }];
    for (const record of heard) {
      const isOver = turnWatcher();
      expect([[idle], [event(record)], [idle]].map((lines) => isOver(lines))).toEqual([false, false, true]);
    }
  });

  it('is a question, a closed session or a message that did not arrive', () => {
    expect(turnWatcher()([event(asked)])).toBe(true);
    expect(turnWatcher()([event({ kind: 'question', id: 'q', answer: { choice: 'yes' }, by: 'person' })])).toBe(false);
    expect(turnWatcher()([event({ kind: 'notice', severity: 'error', title: '' })])).toBe(true);
    expect(turnWatcher()([{ order: 1, time: '', kind: 'closed', reason: 'stopped' }])).toBe(true);
    expect(turnWatcher()([{ order: 1, time: '', kind: 'opened', session: 's', protection: { isProtected: true, notes: [] } }])).toBe(false);
  });

  it('is no question the app answered itself, and is another one beside it', () => {
    const answered = event({ kind: 'question', id: 'q', answer: { choice: 'yes' }, by: 'app' });
    expect(turnWatcher()([event(asked), answered])).toBe(false);
    expect(turnWatcher()([event(asked), event({ ...asked, id: 'other' }), answered])).toBe(true);
  });
});
