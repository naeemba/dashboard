import { describe, expect, it } from 'vitest';
import type { SessionEntry, SessionLine } from '../../shared/agents/session-line';
import type { AgentPaneRead } from '../../shared/app/bridge';
import { agentReader } from './agent-reader';

const line = (order: number, entry?: SessionEntry): SessionLine => ({
  order, time: '2026-12-25T10:00:00.000Z', ...(entry ?? { kind: 'event', session: 'own', record: { kind: 'message', id: `m${order}`, who: 'person', content: [{ type: 'text', text: `${order}` }] } }),
});
const OPENED: SessionEntry = { kind: 'opened', session: 'own', protection: { isProtected: true, notes: [] } };
const answer = (lines: SessionLine[], more: Partial<AgentPaneRead> = {}): AgentPaneRead => ({ session: 's1', agent: 'one', lines, isOpening: false, isInterrupted: false, refused: null, ...more });

function landed(read: AgentPaneRead) {
  const reader = agentReader();
  reader.reading();
  reader.landed(read);
  return { reader, texts: () => reader.conversation().transcript.entries.map((entry) => ('text' in entry ? entry.text : entry.kind)) };
}

describe('the conversation of a pane', () => {
  it('goes on with what is pushed, once each', () => {
    const { reader, texts } = landed(answer([line(1)]));
    expect(reader.take('s1', [line(1), line(2)])).toBe(true);
    expect(texts()).toEqual(['1', '2']);
  });

  it('has to be read again after a gap, or for another session', () => {
    const { reader, texts } = landed(answer([line(1)]));
    expect(reader.take('s1', [line(3)])).toBe(false);
    expect(reader.take('s2', [line(2)])).toBe(false);
    expect(texts()).toEqual(['1']);
  });

  it('holds what is pushed while it is read', () => {
    const { reader, texts } = landed(answer([line(1)]));
    reader.reading();
    expect(reader.take('s1', [line(2)])).toBe(true);
    expect(reader.take('s1', [line(3)])).toBe(true);
    expect(texts()).toEqual(['1']);
    reader.landed(answer([line(1), line(2)]));
    expect(texts()).toEqual(['1', '2', '3']);
  });

  it('says the agent starts until it has, and why it did not', () => {
    const { reader } = landed(answer([], { isOpening: true, refused: 'Not yet' }));
    expect(reader.isOpening()).toBe(true);
    reader.take('s1', [line(1, OPENED)]);
    expect(reader.isOpening()).toBe(false);
    expect(reader.refused()).toBeNull();
    expect(landed(answer([], { refused: 'Not installed' })).reader.refused()).toBe('Not installed');
  });

  it('stands as it is told, also while it is read, and is read again for another session', () => {
    const { reader } = landed(answer([]));
    const state = { session: 's1', agent: 'two', isOpening: false, isInterrupted: false, refused: 'Not installed' };
    expect(reader.stands(state)).toBe(true);
    expect(reader.refused()).toBe('Not installed');
    expect(reader.agent()).toBe('two');
    expect(reader.stands({ ...state, session: 's2' })).toBe(false);
    reader.reading();
    reader.stands({ ...state, isOpening: true, refused: null });
    reader.landed(answer([]));
    expect(reader.isOpening()).toBe(true);
    expect(reader.refused()).toBeNull();
  });

  it('knows whether an agent runs', () => {
    const { reader } = landed(answer([line(1)]));
    expect(reader.isUp()).toBe(false);
    reader.take('s1', [line(2, OPENED), line(3)]);
    expect(reader.isUp()).toBe(true);
    reader.take('s1', [line(4, { kind: 'closed', reason: 'finished' })]);
    expect(reader.isUp()).toBe(false);
    expect(landed(answer([line(1, OPENED)], { isInterrupted: true })).reader.isUp()).toBe(false);
  });

  it('ends a turn whose runner went without a word', () => {
    const running = line(1, { kind: 'event', session: 'own', record: { kind: 'state', state: 'running' } });
    expect(landed(answer([running])).reader.conversation().transcript.busy).toBe(true);
    expect(landed(answer([running], { isInterrupted: true })).reader.conversation().transcript.busy).toBe(false);
  });
});
