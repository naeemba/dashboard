import { describe, expect, it } from 'vitest';
import { agentConversation } from './agent-conversation';
import type { AgentRecord } from '../../shared/agents/agent-record';
import type { SessionEntry } from '../../shared/agents/session-line';

const ABILITIES = { resume: true, replay: true, messageDuringTurn: false, close: true, images: true, instructions: true, fork: false, quota: false, signInState: false };
const OPENED: SessionEntry = { kind: 'opened', session: 'own', protection: { isProtected: true, notes: [] }, abilities: ABILITIES };
const TIME = '2026-12-25T10:00:00.000Z';
const at = Date.parse(TIME);

const line = (entry: SessionEntry | AgentRecord): SessionEntry =>
  (entry.kind === 'opened' || entry.kind === 'closed' || entry.kind === 'chosen' || entry.kind === 'event' ? entry : { kind: 'event', session: 'own', record: entry });

function folded(...entries: (SessionEntry | AgentRecord)[]) {
  const conversation = agentConversation();
  [OPENED, ...entries].forEach((entry, index) => conversation.take({ order: index + 1, time: TIME, ...line(entry) }));
  return conversation;
}
const read = (...entries: (SessionEntry | AgentRecord)[]) => folded(...entries).read();
const drawn = (...entries: (SessionEntry | AgentRecord)[]) => read(...entries).transcript.entries;

const text = (value: string) => [{ type: 'text' as const, text: value }];
const RUNNING: AgentRecord = { kind: 'state', state: 'running' };
const idle = (stopped = 'end_turn', error?: string): AgentRecord => ({ kind: 'state', state: 'idle', stopped, ...(error !== undefined && { error }) });
const said = (words: string, id = 'a'): AgentRecord => ({ kind: 'message', id, who: 'agent', append: text(words) });
const CALL: AgentRecord = { kind: 'tool-call', id: 'one', title: 'echo one', action: 'execute', status: 'pending', input: { command: 'echo one' } };
const CLOSED = (reason: 'stopped' | 'question' | 'agent-ended' | 'finished' | 'time-limit' | 'could-not-start', detail?: string): SessionEntry => ({ kind: 'closed', reason, detail });

describe('messages', () => {
  it('stream until something else comes, and are an entry from then on', () => {
    const prompt: AgentRecord = { kind: 'message', id: 'p', who: 'person', content: [...text('Look'), { type: 'image', data: 'x', mimeType: 'image/png' }] };
    const going = read(prompt, RUNNING, said('Hel'), said('lo')).transcript;
    expect(going).toMatchObject({ live: 'Hello', busy: true, started: at, streamed: 5 });
    expect(going.entries).toEqual([{ kind: 'user', text: 'Look', images: [{ mediaType: 'image/png', data: 'x' }], at }]);
    const over = read(prompt, RUNNING, said('Hel'), said('lo'), idle()).transcript;
    expect(over).toMatchObject({ live: '', busy: false, started: null });
    expect(over.entries.at(-1)).toEqual({ kind: 'text', text: 'Hello', at });
  });

  it('change in place when the agent comes back to one', () => {
    expect(drawn(said('One'), said('Two', 'b'), said(' more'), { kind: 'message', id: 'b', who: 'agent', content: text('Three') }, idle()))
      .toMatchObject([{ text: 'One more' }, { text: 'Three' }]);
  });

  it('fold thinking and another session\'s message to a line', () => {
    const thought: AgentRecord = { kind: 'message', id: 't', who: 'thinking', append: text('Hm') };
    expect(read(RUNNING, thought).transcript).toMatchObject({ thinking: true, live: '' });
    expect(drawn(thought, { kind: 'message', id: 's', who: 'session', content: text('Hi'), from: 'docs' })).toEqual([
      { kind: 'event', title: 'Thinking', body: 'Hm' }, { kind: 'event', title: 'Message from docs', body: 'Hi', startsTurn: true },
    ]);
  });

  it('name what the log cannot draw', () => {
    const link = { type: 'other' as const, content: { type: 'resource_link', uri: 'file:///a.md', name: 'a.md' } };
    expect(drawn({ kind: 'message', id: 'a', who: 'agent', content: [link, { type: 'image', data: 'x', mimeType: 'image/png' }] }, idle()))
      .toMatchObject([{ text: '[a.md](file:///a.md)\n\n[an image, not shown here]' }]);
  });
});

describe('tool calls', () => {
  it('run until their end, then hold what they printed', () => {
    expect(drawn(RUNNING, CALL)).toEqual([{ kind: 'tool', id: 'one', name: 'Run', about: 'echo one', input: { command: 'echo one' }, result: null }]);
    expect(drawn(RUNNING, CALL, { kind: 'tool-call', id: 'one', status: 'completed', append: text('one') }))
      .toMatchObject([{ about: 'echo one', result: { text: 'one', isError: false } }]);
    expect(drawn(RUNNING, { ...CALL, status: 'failed', output: { code: 1 } } as AgentRecord)).toMatchObject([{ result: { text: '{\n  "code": 1\n}', isError: true } }]);
  });

  it('are over when their turn is, whatever they said last', () => {
    expect(drawn(RUNNING, CALL, idle('cancelled'))).toMatchObject([{ result: { isError: true } }, { kind: 'notice', text: 'Stopped.' }]);
    expect(drawn(RUNNING, CALL, idle(), RUNNING)).toMatchObject([{ result: { isError: false } }]);
  });

  it('show their terminal, also what it prints after them', () => {
    const inTerminal: AgentRecord = { ...CALL, content: [{ type: 'terminal', id: 'term' }] } as AgentRecord;
    expect(drawn(RUNNING, inTerminal, { kind: 'terminal', id: 'term', output: 'a' }, { kind: 'tool-call', id: 'one', status: 'completed' }, { kind: 'terminal', id: 'term', append: 'b' }))
      .toMatchObject([{ result: { text: 'ab' } }]);
  });

  it('carry the changes to files', () => {
    const change = { type: 'file-change' as const, files: [{ change: 'edit', path: 'a.ts' }], before: 'x', after: 'y' };
    expect(drawn(RUNNING, { ...CALL, status: 'completed', content: [change], output: 'ok' } as AgentRecord)).toMatchObject([{ changes: [change], result: { text: '' } }]);
  });
});

describe('a turn', () => {
  it('says why it ended, unless it just did', () => {
    expect(drawn(RUNNING, idle())).toEqual([]);
    expect(drawn(RUNNING, idle('error', 'Overloaded'))).toMatchObject([{ text: 'Overloaded' }]);
    expect(drawn(RUNNING, idle('odd'))).toMatchObject([{ text: 'The turn ended: odd' }]);
  });

  it('holds a message until it is gone', () => {
    const held: AgentRecord = { kind: 'held', id: 'h', content: text('Next') };
    expect(read(RUNNING, held).transcript.queued).toEqual([{ id: 'h', content: [{ type: 'text', text: 'Next' }] }]);
    expect(read(RUNNING, held, { kind: 'held', id: 'h', isGone: true }).transcript.queued).toEqual([]);
    const lost = read(RUNNING, held, CLOSED('stopped')).transcript;
    expect(lost.queued).toEqual([]);
    expect(lost.entries).toMatchObject([{ text: 'This message was not sent:\n\nNext' }, { text: 'The agent was stopped. A message starts it again.' }]);
    expect(drawn(RUNNING, held, idle('agent-ended'), { kind: 'notice', severity: 'error', title: 'The agent ended', description: 'SIGKILL' }, CLOSED('agent-ended', 'SIGKILL')))
      .toMatchObject([{ text: 'The agent ended\n\nSIGKILL' }, { text: 'This message was not sent:\n\nNext' }]);
  });
});

describe('a plan', () => {
  const plan = (status: string): AgentRecord => ({ kind: 'plan', id: 'plan', entries: [{ text: 'Look', status, priority: 'high' }] });
  it('is ticked off in place until something comes after it', () => {
    expect(drawn(plan('pending'), plan('completed'))).toMatchObject([{ name: 'Plan', input: { todos: [{ content: 'Look', status: 'completed' }] } }]);
    expect(drawn(plan('pending'), CALL, plan('completed'))).toHaveLength(3);
  });
  it('is a document when it is text', () => {
    expect(drawn({ kind: 'plan', id: 'plan', text: '# Do it' }, { kind: 'plan', id: 'plan', removed: true })).toEqual([{ kind: 'event', title: 'Plan', body: '# Do it' }]);
  });
});

describe('a subagent', () => {
  const inChild = (record: AgentRecord): SessionEntry => ({ kind: 'event', session: 'kid', record });
  it('is one entry with its steps', () => {
    const work = [{ kind: 'child', id: 'kid', title: 'Explore', description: 'Look around', state: 'running' } as AgentRecord,
      inChild({ kind: 'message', id: 'p', who: 'person', content: text('asked') }), inChild(said('Found it')), inChild(CALL)];
    expect(drawn(RUNNING, ...work)).toMatchObject([{ name: 'Agent', about: 'Explore', input: { description: 'Look around' }, result: null, steps: [{ text: 'Found it' }, { name: 'Run', result: null }] }]);
    expect(drawn(RUNNING, ...work, { kind: 'child', id: 'kid', state: 'idle', stopped: 'error', error: 'Lost' }))
      .toMatchObject([{ result: { text: 'Lost', isError: true }, steps: [{}, { result: { isError: true } }] }]);
    // It says so itself, or its agent died, or the runner with it.
    expect(drawn(RUNNING, ...work, inChild(idle()))).toMatchObject([{ result: { isError: false }, steps: [{}, { result: {} }] }]);
    expect(drawn(RUNNING, ...work, inChild(idle()), inChild(RUNNING))).toMatchObject([{ result: null }]);
    expect(drawn(RUNNING, ...work, inChild(idle('agent-ended', 'SIGKILL')), CLOSED('agent-ended', 'SIGKILL'))).toMatchObject([{ about: 'Explore', result: { text: 'SIGKILL', isError: true } }, { kind: 'notice' }]);
    const cut = folded(RUNNING, ...work);
    cut.interrupted();
    expect(cut.read().transcript.entries).toMatchObject([{ result: { isError: true }, steps: [{}, { result: { isError: true } }] }, { kind: 'notice' }]);
    const afterTurn = folded(RUNNING, ...work, idle());
    afterTurn.interrupted();
    expect(afterTurn.read().transcript.entries).toMatchObject([{ result: { isError: true } }]);
  });
});

describe('a session nobody has introduced', () => {
  const stranger = (record: AgentRecord): SessionEntry => ({ kind: 'event', session: 'stranger', record });
  it('is not taken for the agent\'s own, and is asked for all the same', () => {
    const going = read(RUNNING, CALL, stranger(said('Mine')), stranger(idle()));
    expect(going.transcript).toMatchObject({ busy: true, live: '', entries: [{ result: null }] });
    const question: AgentRecord = { kind: 'question', id: 'q', asks: 'permission', title: 'Remove?', choices: [] };
    expect(read(stranger(question)).questions).toEqual([question]);
  });
});

describe('the rest of the screen', () => {
  const question: AgentRecord = { kind: 'question', id: 'q', asks: 'permission', title: 'Remove?', choices: [{ id: 'yes', name: 'Allow', effect: 'allow_once' }] };
  it('is the same list of entries until one of them changes', () => {
    const now = folded(RUNNING, CALL);
    const { entries } = now.read().transcript;
    now.take({ order: 9, time: '', kind: 'event', session: 'own', record: { kind: 'message', id: 'long', who: 'agent', append: text('word') } });
    expect(now.read().transcript.entries).toBe(entries);
    expect(now.read().transcript.live).toBe('word');
    now.take({ order: 10, time: '', kind: 'event', session: 'own', record: idle() });
    expect(now.read().transcript.entries).not.toBe(entries);
  });

  it('knows what the agent can do, its options, its commands and its limits', () => {
    const now = read({ kind: 'details', title: 'Fix', options: [{ id: 'm', name: 'Model', type: 'switch', value: true }] }, { kind: 'details', commands: [{ name: 'review', description: 'Look', type: '' }] },
      { kind: 'usage', used: 10, size: 100 }, { kind: 'usage', used: 20 }, { kind: 'quota', limits: [{ id: 'plan', meters: [] }] });
    expect(now).toMatchObject({ abilities: ABILITIES, options: [{ id: 'm' }], commands: [{ name: 'review' }], usage: { used: 20, size: 100 }, limits: [{ id: 'plan' }] });
  });

  it('keeps a question open until it is answered, also while its agent is stopped for it', () => {
    expect(read(question).questions).toEqual([question]);
    expect(read(question, CLOSED('question')).questions).toEqual([question]);
    expect(read(question, { kind: 'question', id: 'q', answer: { choice: 'yes' }, by: 'person' }).questions).toEqual([]);
    expect(read(question, CLOSED('stopped')).questions).toEqual([]);
    expect(read(question, CLOSED('question'), OPENED).questions).toEqual([]);
  });

  it('says once that the agent ended', () => {
    expect(drawn(RUNNING, { kind: 'notice', severity: 'error', title: 'The agent ended', description: 'exit code 3' }, CLOSED('agent-ended', 'exit code 3'))).toMatchObject([{ text: 'The agent ended\n\nexit code 3' }]);
    expect(drawn(RUNNING, CLOSED('agent-ended', 'SIGKILL'))).toMatchObject([{ text: 'The agent ended\n\nSIGKILL' }]);
    expect(drawn(CLOSED('could-not-start', 'no node'))).toMatchObject([{ text: 'The agent did not start: no node' }]);
    expect(drawn(CLOSED('time-limit'))).toHaveLength(1);
    expect(drawn(CLOSED('finished'))).toEqual([]);
  });

  it('is told when the runner went without a word', () => {
    const cut = folded(RUNNING, CALL);
    cut.interrupted();
    cut.interrupted();
    expect(cut.read().transcript).toMatchObject({ busy: false, entries: [{ result: { isError: true } }, { kind: 'notice' }] });
  });

  it('is told so still once the session went on', () => {
    const child: AgentRecord = { kind: 'child', id: 'kid', title: 'Explore', state: 'running' };
    const work = [RUNNING, { kind: 'held', id: 'h', content: text('Next') } as AgentRecord, child];
    const { transcript } = read(...work, OPENED);
    expect(transcript).toMatchObject({ busy: false, queued: [], entries: [{ result: { isError: true } }, { text: 'This message was not sent:\n\nNext' }, { text: expect.stringContaining('cut off') }] });
    const cut = folded(...work);
    cut.interrupted();
    cut.take({ order: 9, time: TIME, ...OPENED });
    expect(cut.read().transcript.entries).toEqual(transcript.entries);
  });
});
