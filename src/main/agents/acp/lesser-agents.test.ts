import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../../../shared/agents/agent-record';
import { until } from '../../../shared/testing/until';
import { connectAgent, type AgentConnection } from './agent-connection';

// Agents that can do less than the stand-in, or answer worse than the kit lets it. Each is a few
// answers over streams, and no process.
type Asked = { id?: number; method: string; params: Record<string, unknown> };
type Reply = { result: unknown } | { error: unknown } | undefined;

async function connected(version: 1 | 2, reply: (asked: Asked) => Reply, greeting: object = {}) {
  const [stdin, stdout, stderr] = [new PassThrough(), new PassThrough(), new PassThrough()];
  const child = Object.assign(new EventEmitter(), { stdin, stdout, stderr, pid: 1 }) as unknown as ChildProcessWithoutNullStreams;
  const asked: Asked[] = [];
  const events: AgentEvent[] = [];
  const say = (message: object): void => { stdout.write(`${JSON.stringify(message)}\n`); };
  stdin.setEncoding('utf8').on('data', (line: string) => {
    const message = JSON.parse(line) as Asked;
    asked.push(message);
    const answer = message.method === 'initialize' ? { result: { protocolVersion: version, ...greeting } } : reply(message);
    if (message.id !== undefined && answer !== undefined) say({ id: message.id, ...answer });
  });
  const agent: AgentConnection = await connectAgent(child, { app: { name: 'dashboard', version: '3' }, listen: (event) => { events.push(event); } });
  return { agent, asked, child, events, say, methods: () => asked.map(({ method }) => method) };
}

const opened = ({ method }: Asked): Reply => (method === 'session/new' ? { result: { sessionId: 's' } } : undefined);
const states = (events: AgentEvent[]): string[] => events.flatMap(({ record }) => (record.kind === 'state' ? [record.state] : []));
const openQuestions = (events: AgentEvent[]): string[] => events.flatMap(({ record }) => (record.kind === 'question' && 'asks' in record ? [record.id] : []));
const permission = (id: number, sessionId = 's'): object =>
  ({ id, method: 'session/request_permission', params: { sessionId, toolCall: { toolCallId: 'c' }, options: [{ optionId: 'no', name: 'No', kind: 'reject_once' }] } });
const chunk = (sessionId: string): object =>
  ({ method: 'session/update', params: { sessionId, update: { sessionUpdate: 'agent_message_chunk', content: words[0] } } });
const messageIds = (events: AgentEvent[]): string[] => events.flatMap(({ record }) => (record.kind === 'message' ? [record.id] : []));
const childHas = (fields: object, parent = 's'): object =>
  ({ method: 'session/update', params: { sessionId: parent, update: { sessionUpdate: 'subagent_update', sessionId: 'child', ...fields } } });
const childIs = (state: string, more: object = {}): object => childHas({ state: { state, ...more } });
const CANCELLABLE = { capabilities: { cancel: {} } };
const ofChild = (events: AgentEvent[]): AgentEvent[] => events.filter(({ session }) => session === 'child');
const words = [{ type: 'text' as const, text: 'hello' }];

describe('an agent that can do less', () => {
  it('is told all that this app can read, as it sends no more than that', async () => {
    const { asked } = await connected(1, () => undefined);
    expect(asked[0].params).toMatchObject({
      capabilities: { elicitation: { form: {} }, session: { rewind: {} } },
      clientCapabilities: { elicitation: { form: {} }, plan: {}, subagents: {}, session: { configOptions: { boolean: {} }, cursors: {}, notices: {}, rewind: {} } },
    });
  });

  it('has a turn cancelled when it cannot close the session', async () => {
    const { agent, methods, events } = await connected(1, opened);
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    await agent.close('s');
    expect(methods().at(-1)).toBe('session/cancel');
    expect(events.at(-1)?.record).toEqual({ kind: 'state', state: 'idle', stopped: 'cancelled' });
  });

  it('answers the cancelled prompt after the close, which ends nothing twice', async () => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    await until(() => asked.at(-1)?.method === 'session/prompt');
    await agent.close('s');
    say({ id: asked.find(({ method }) => method === 'session/prompt')?.id, result: { stopReason: 'cancelled' } });
    say({ method: 'after' });
    await until(() => events.at(-1)?.record.kind === 'extra');
    expect(states(events)).toEqual(['running', 'idle']);
  });

  it('asks something when no turn runs, and is idle again after the last answer', async () => {
    const { agent, asked, events, say } = await connected(1, (request) => opened(request) ?? (request.method === 'session/prompt' ? { result: { stopReason: 'end_turn' } } : undefined));
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    await until(() => states(events).at(-1) === 'idle');
    say(permission(7));
    say(permission(8));
    say(permission(9, 'child'));
    await until(() => openQuestions(events).length === 3);
    const [first, second, third] = openQuestions(events);
    const held = agent.send('s', words);
    agent.answer(first, { choice: 'no' }, 'person');
    expect(events.filter(({ session }) => session === 's').at(-1)?.record).toMatchObject({ kind: 'question', id: first });
    agent.answer(second, { choice: 'no' }, 'person');
    await held;
    await until(() => asked.filter(({ method }) => method === 'session/prompt').length === 2 && states(events.filter(({ session }) => session === 's')).at(-1) === 'idle');
    expect(states(events.filter(({ session }) => session === 's'))).toEqual(['running', 'idle', 'needs-you', 'needs-you', 'idle', 'running', 'idle']);
    agent.answer(third, { choice: 'no' }, 'person');
    expect(states(events.filter(({ session }) => session === 'child'))).toEqual(['needs-you', 'unknown']);
  });

  it.each([
    ['running before it asks', [childIs('running'), permission(7, 'child')], 'running'],
    ['waiting before it asks', [childIs('requires_action'), permission(7, 'child')], 'running'],
    ['waiting after it asks', [permission(7, 'child'), childIs('requires_action')], 'running'],
    ['done while its question is open', [childIs('running'), permission(7, 'child'), childIs('idle')], 'idle'],
    ['there and no more', [childHas({}), permission(7, 'child')], 'unknown'],
  ])('has a child it says is %s, which goes back to that', async (_, said, after) => {
    const { agent, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [...said, { method: 'after' }]) say(message);
    await until(() => events.at(-1)?.record.kind === 'extra');
    agent.answer(openQuestions(events)[0], { choice: 'no' }, 'person');
    expect(states(ofChild(events))).toEqual(['needs-you', after]);
  });

  it('starts a new message after its question', async () => {
    const { agent, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [chunk('s'), permission(7), chunk('s'), { method: 'after' }]) say(message);
    await until(() => events.at(-1)?.record.kind === 'extra');
    expect(new Set(messageIds(events)).size).toBe(2);
  });

  it('has a child start a new message after its turn, and not when it is said to run still', async () => {
    const { agent, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [chunk('child'), childIs('running'), chunk('child'), childIs('idle'), childIs('running'), chunk('child'), { method: 'after' }]) say(message);
    await until(() => events.at(-1)?.record.kind === 'extra');
    const [first, second, third] = messageIds(events);
    expect(second).toBe(first);
    expect(third).not.toBe(first);
  });

  it('says why a child failed, also after a question that was open then', async () => {
    const { agent, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [permission(7, 'child'), childIs('idle', { stopReason: 'error', error: { code: 1, message: 'Overloaded' } })]) say(message);
    await until(() => events.at(-1)?.record.kind === 'child');
    agent.answer(openQuestions(events)[0], { choice: 'no' }, 'person');
    expect(events.at(-1)?.record).toEqual({ kind: 'state', state: 'idle', stopped: 'error', error: 'Overloaded' });
  });

  it('lets nobody direct a child, and a cancel only stop one that takes it', async () => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    say(childIs('running'));
    await until(() => events.at(-1)?.record.kind === 'child');
    await expect(agent.send('child', words)).rejects.toThrow('This is a subagent');
    await expect(agent.close('child')).rejects.toThrow('This is a subagent');
    expect(() => agent.cancel('child')).toThrow('cannot be stopped on its own');
    expect(asked).toHaveLength(2);
    say(childHas(CANCELLABLE));
    say(permission(7, 'child'));
    await until(() => openQuestions(events).length === 1);
    agent.cancel('child');
    await until(() => asked.length === 4);
    expect(asked.slice(2)).toEqual([
      expect.objectContaining({ method: 'session/cancel', params: { sessionId: 'child' } }), expect.objectContaining({ id: 7, result: { outcome: { outcome: 'cancelled' } } }),
    ]);
  });

  it('keeps the question of a child after a cancel, until the child is said to be cancelled', async () => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    for (const message of [childIs('running'), permission(7, 'child')]) say(message);
    await until(() => openQuestions(events).length === 1);
    agent.cancel('s');
    say(childIs('running'));
    await until(() => events.at(-1)?.record.kind === 'child' && asked.at(-1)?.method === 'session/cancel');
    expect(asked.some(({ id, method }) => id === 7 && method === undefined)).toBe(false);
    say(childIs('idle', { stopReason: 'cancelled' }));
    await until(() => asked.at(-1)?.id === 7);
    expect(asked.at(-1)).toMatchObject({ result: { outcome: { outcome: 'cancelled' } } });
    expect(events.at(-1)?.record).toEqual({ kind: 'state', state: 'idle', stopped: 'cancelled' });
  });

  it.each([
    ['takes a cancel', CANCELLABLE, ['s', 'child'], { kind: 'state', state: 'idle', stopped: 'cancelled' }],
    ['takes none', {}, ['s'], { kind: 'state', state: 'unknown' }],
  ])('has the work of a child that %s ended by a close, as far as that goes', async (_, fields, cancelled, last) => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [childIs('running'), childHas(fields), permission(7, 'child')]) say(message);
    await until(() => openQuestions(events).length === 1);
    await agent.close('s');
    await until(() => asked.filter(({ method }) => method === 'session/cancel').length === cancelled.length);
    expect(asked.filter(({ method }) => method === 'session/cancel').map(({ params }) => params.sessionId)).toEqual(cancelled);
    expect(asked.find(({ id, method }) => id === 7 && method === undefined)).toMatchObject({ result: { outcome: { outcome: 'cancelled' } } });
    expect(ofChild(events).at(-1)?.record).toEqual(last);
  });

  it('says a session is its own child, which changes nothing for the person', async () => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    say(childHas({ sessionId: 's' }));
    await until(() => events.length > 1);
    expect(events.at(-1)?.record).toEqual({ kind: 'extra', name: 'subagent_update', data: { sessionUpdate: 'subagent_update', sessionId: 's' } });
    await agent.send('s', words);
    await until(() => asked.at(-1)?.method === 'session/prompt');
  });

  it('says a session of ours is the child of another, which changes nothing for the person', async () => {
    const ids = ['s', 'other'];
    const { agent, asked, events, say } = await connected(1, ({ method }) => (method === 'session/new' ? { result: { sessionId: ids.shift() } } : undefined));
    await agent.open({ folder: '/' });
    await agent.open({ folder: '/' });
    say(permission(7, 'other'));
    say(childHas({ sessionId: 'other', state: { state: 'idle', stopReason: 'cancelled' } }));
    await until(() => events.at(-1)?.record.kind === 'extra');
    expect(events.some(({ record }) => record.kind === 'child')).toBe(false);
    agent.answer(openQuestions(events)[0], { choice: 'no' }, 'person');
    await agent.send('other', words);
    await until(() => asked.at(-1)?.method === 'session/prompt');
  });

  it('names a child under a second parent, which stays with the first', async () => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [childIs('running'), childHas(CANCELLABLE, 'other'), { method: 'after' }]) say(message);
    await until(() => events.at(-1)?.record.kind === 'extra');
    expect(events.filter(({ record }) => record.kind === 'child').map(({ session }) => session)).toEqual(['s']);
    expect(() => agent.cancel('child')).toThrow('cannot be stopped on its own');
    await agent.close('s');
    await until(() => asked.at(-1)?.method === 'session/cancel');
    expect(ofChild(events).at(-1)?.record).toEqual({ kind: 'state', state: 'unknown' });
  });

  it('is not asked to go on with a session when it cannot', async () => {
    const { agent, methods } = await connected(1, () => undefined);
    await expect(agent.resume('s', { folder: '/' })).rejects.toThrow('cannot go on with an earlier session');
    expect(methods()).toEqual(['initialize']);
  });

  it('that is not there is said to be so', async () => {
    const missing = spawn('/no/such/agent');
    await expect(connectAgent(missing, { app: { name: 'dashboard', version: '3' }, listen: () => undefined })).rejects.toThrow('ENOENT');
  });
});

describe('the children in a replay', () => {
  const running = childHas({ ...CANCELLABLE, state: { state: 'running' } });
  const ends = (sessionId: string): object => ({ method: 'session/update', params: { sessionId, update: { sessionUpdate: 'replay_complete' } } });

  async function resuming(end: Reply) {
    const connection = await connected(1, () => undefined, { agentCapabilities: { loadSession: true } });
    const resumed = connection.agent.resume('s', { folder: '/' });
    await until(() => connection.asked.length === 2);
    connection.say(running);
    if (end !== undefined) connection.say({ id: connection.asked[1].id, ...end });
    return { ...connection, resumed };
  }
  const told = (events: AgentEvent[]): unknown[] => events.filter(({ record }) => record.kind === 'child' || record.kind === 'state').map(({ session, replayed, record }) => [session, replayed, record]);
  const NOTHING_KNOWN = [
    ['s', true, { kind: 'child', id: 'child', state: 'running', cancel: true }],
    ['s', false, { kind: 'child', id: 'child', cancel: false }],
    ['child', false, { kind: 'state', state: 'unknown' }],
  ];

  it('are not known to work, nor to take a cancel, once it is over', async () => {
    const { agent, child, events, resumed } = await resuming({ result: {} });
    await resumed;
    expect(told(events)).toEqual(NOTHING_KNOWN);
    expect(() => agent.cancel('child')).toThrow('cannot be stopped on its own');
    child.emit('close', 0, null);
    expect(told(events)).toEqual(NOTHING_KNOWN);
  });

  it('are taken back when the resume fails', async () => {
    const { events, resumed } = await resuming({ error: { code: -32603, message: 'Busy' } });
    await expect(resumed).rejects.toThrow('Busy');
    expect(told(events)).toEqual(NOTHING_KNOWN);
  });

  it('are taken back when the resume fails after their history', async () => {
    const { agent, asked, events, say } = await connected(2, () => undefined);
    const resumed = agent.resume('s', { folder: '/' });
    await until(() => asked.length === 2);
    const works = { method: 'session/update', params: { sessionId: 's', update: { sessionUpdate: 'state_update', state: 'running' } } };
    for (const message of [running, ends('child'), ends('s'), running, works, { id: asked[1].id, error: { code: -32603, message: 'Busy' } }]) say(message);
    await expect(resumed).rejects.toThrow('Busy');
    expect(events.findLast(({ record }) => record.kind === 'child')?.record).toEqual({ kind: 'child', id: 'child', cancel: false });
    expect(ofChild(events).at(-1)?.record).toEqual({ kind: 'state', state: 'unknown' });
    expect(events.at(-1)).toMatchObject({ session: 's', record: { kind: 'state', state: 'unknown' } });
  });

  it.each([1, 2] as const)('are all a failed resume changes in a session of version %i that was open', async (version) => {
    const { agent, asked, events, say } = await connected(version, opened, { agentCapabilities: { loadSession: true } });
    await agent.open({ folder: '/' });
    const sent = agent.send('s', words);
    await until(() => asked.at(-1)?.method === 'session/prompt');
    const prompt = asked.at(-1)?.id;
    for (const message of [permission(7), permission(8, 'child')]) say(message);
    await until(() => openQuestions(events).length === 2);
    const held = version === 1 ? agent.send('s', words) : undefined;
    const resumed = agent.resume('s', { folder: '/' });
    await until(() => asked.length === 4);
    for (const message of [running, { id: asked[3].id, error: { code: -32603, message: 'Busy' } }]) say(message);
    await expect(resumed).rejects.toThrow('Busy');
    expect(asked).toHaveLength(4);
    expect(events.findLast(({ record }) => record.kind === 'child')?.record).toEqual({ kind: 'child', id: 'child', cancel: false });
    for (const question of openQuestions(events)) agent.answer(question, { choice: 'no' }, 'person');
    await until(() => asked.length === 6);
    expect(asked.slice(4).map(({ id }) => id)).toEqual([7, 8]);
    say({ id: prompt, result: { stopReason: 'end_turn' } });
    await Promise.all([sent, held]);
    if (version === 1) expect(states(events.filter(({ session }) => session === 's')).slice(-3)).toEqual(['running', 'idle', 'running']);
  });

  it.each([['succeeds', { result: {} }], ['fails', { error: { code: -32603, message: 'Busy' } }]])('and its session add to no message from before or after it, when it %s', async (_, end) => {
    const { agent, asked, events, say } = await connected(1, opened, { agentCapabilities: { loadSession: true } });
    await agent.open({ folder: '/' });
    for (const message of [chunk('s'), childIs('running'), chunk('child')]) say(message);
    await until(() => messageIds(events).length === 2);
    const resumed = agent.resume('s', { folder: '/' }).catch(() => undefined);
    await until(() => asked.length === 3);
    for (const message of [chunk('s'), childIs('running'), chunk('child'), { id: asked[2].id, ...end }, chunk('s'), chunk('child')]) say(message);
    await resumed;
    await until(() => messageIds(events).length === 6);
    expect(new Set(messageIds(events)).size).toBe(6);
  });

  it('have their questions withdrawn when the resume fails, and a held message is refused', async () => {
    const { agent, asked, events, say } = await connected(1, () => undefined, { agentCapabilities: { sessionCapabilities: { resume: {} } } });
    const resumed = agent.resume('s', { folder: '/' });
    await until(() => asked.length === 2);
    for (const message of [childIs('running'), permission(7), permission(8, 'child')]) say(message);
    await until(() => openQuestions(events).length === 2);
    const held = agent.send('s', words);
    say({ id: asked[1].id, error: { code: -32603, message: 'Busy' } });
    await Promise.all([expect(resumed).rejects.toThrow('Busy'), expect(held).rejects.toThrow('Busy')]);
    await until(() => asked.length === 4);
    expect(asked.slice(2)).toEqual([7, 8].map((id) => expect.objectContaining({ id, result: { outcome: { outcome: 'cancelled' } } })));
    expect(ofChild(events).at(-1)?.record).toEqual({ kind: 'state', state: 'unknown' });
  });

  it('are taken back when the agent ends in the middle of it', async () => {
    const { child, events, resumed } = await resuming(undefined);
    await until(() => events.length > 0);
    child.emit('close', 0, null);
    await expect(resumed).rejects.toThrow('The agent ended');
    expect(told(events)).toEqual(NOTHING_KNOWN);
  });

  it('keep the cancel their parent told of after its own history, before theirs ended', async () => {
    const { agent, asked, events, say } = await connected(2, () => undefined);
    const resumed = agent.resume('s', { folder: '/' });
    await until(() => asked.length === 2);
    for (const message of [running, ends('s'), running, ends('child'), { id: asked[1].id, result: {} }]) say(message);
    await resumed;
    expect(events.some(({ record }) => record.kind === 'child' && record.cancel === false)).toBe(false);
    agent.cancel('child');
    await until(() => asked.at(-1)?.method === 'session/cancel');
  });

  it.each([1, 2] as const)('and the rest of it stay history when a session of version %i is resumed twice', async (version) => {
    const { agent, asked, events, say } = await connected(version, () => undefined, { agentCapabilities: { loadSession: true } });
    const resumed = agent.resume('s', { folder: '/' });
    await until(() => asked.length === 2);
    say(chunk('s'));
    await expect(agent.resume('s', { folder: '/' })).rejects.toThrow('already being resumed');
    for (const message of [chunk('s'), ...(version === 2 ? [ends('s')] : []), { id: asked[1].id, result: {} }]) say(message);
    await resumed;
    expect(asked).toHaveLength(2);
    expect(events.slice(0, 3).map(({ record, replayed }) => [record.kind, replayed])).toEqual([[version === 1 ? 'message' : 'extra', true], [version === 1 ? 'message' : 'extra', true], ['history-end', true]]);
    void agent.resume('s', { folder: '/' }).catch(() => undefined);
    await until(() => asked.length === 3);
  });

  it.each([['succeeds', { result: {} }], ['fails', { error: { code: -32603, message: 'Busy' } }]])('do not make history of a turn that ends during it, when it %s', async (_, end) => {
    const { agent, asked, events, say } = await connected(1, opened, { agentCapabilities: { loadSession: true } });
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    const held = agent.send('s', words);
    const resumed = agent.resume('s', { folder: '/' }).catch(() => undefined);
    await until(() => asked.length === 4);
    const before = events.length;
    for (const message of [chunk('s'), { id: asked[2].id, result: { stopReason: 'end_turn' } }, permission(7), { id: asked[3].id, ...end }]) say(message);
    await Promise.all([resumed, held]);
    expect(events.slice(before, before + 7).map(({ record, replayed }) => [record.kind, replayed])).toEqual([
      ['message', true], ['state', false], ['held', false], ['message', false], ['state', false], ['tool-call', false], ['question', false],
    ]);
  });

  it('are none for an agent that repeats nothing, and a message goes on through a failed resume', async () => {
    const { agent, asked, events, say } = await connected(1, opened, { agentCapabilities: { sessionCapabilities: { resume: {} } } });
    await agent.open({ folder: '/' });
    say(chunk('s'));
    await until(() => messageIds(events).length === 1);
    const resumed = agent.resume('s', { folder: '/' }).catch(() => undefined);
    await until(() => asked.length === 3);
    for (const message of [chunk('s'), { id: asked[2].id, error: { code: -32603, message: 'Busy' } }, chunk('s')]) say(message);
    await resumed;
    await until(() => messageIds(events).length === 3);
    expect(new Set(messageIds(events)).size).toBe(1);
  });

  it('are unknown again at the next resume', async () => {
    const { agent, events, say, resumed } = await resuming({ result: {} });
    await resumed;
    say(running);
    await until(() => events.at(-1)?.record.kind === 'child');
    const before = events.length;
    void agent.resume('s', { folder: '/' }).catch(() => undefined);
    expect(told(events.slice(before))).toEqual(NOTHING_KNOWN.slice(1));
  });
});

describe('an agent that answers badly', () => {
  it('goes back on one option when it sets another', async () => {
    const options = (mode: string, model: string): object => ({
      configOptions: [['mode', mode], ['model', model]].map(([configId, currentValue]) => ({ configId, name: configId, type: 'select', currentValue, options: [] })),
    });
    const { agent, methods } = await connected(2, ({ method, params }) => {
      if (method === 'session/new') return { result: { sessionId: 's', ...options('auto', 'opus') } };
      if (method === 'session/set_config_option') return { result: params.configId === 'mode' ? options('default', 'opus') : options('auto', 'haiku') };
      return { result: {} };
    });
    await expect(agent.open({ folder: '/', options: { mode: 'default', model: 'haiku' } })).rejects.toThrow('did not set its option "mode" to "default"');
    expect(methods().at(-1)).toBe('session/close');
  });

  it('names a child again after the history of that child', async () => {
    const { agent, asked, events, say } = await connected(2, () => undefined);
    const resumed = agent.resume('s', { folder: '/' });
    await until(() => asked.length === 2);
    const update = (sessionId: string, fields: object): void => say({ method: 'session/update', params: { sessionId, update: fields } });
    update('s', { sessionUpdate: 'subagent_update', sessionId: 'child' });
    update('child', { sessionUpdate: 'replay_complete' });
    update('s', { sessionUpdate: 'subagent_update', sessionId: 'child', state: { state: 'idle' } });
    update('child', { sessionUpdate: 'agent_message', messageId: 'm' });
    update('s', { sessionUpdate: 'replay_complete' });
    say({ id: asked[1].id, result: {} });
    await resumed;
    expect(events.filter(({ session }) => session === 'child').map(({ record, replayed }) => [record.kind, replayed])).toEqual([['history-end', true], ['message', false], ['state', false]]);
    // Its parent was still telling history when it named the state.
    expect(ofChild(events).at(-1)?.record).toEqual({ kind: 'state', state: 'unknown' });
  });

  it('has something left running that prints after its end', async () => {
    const { child, events, say } = await connected(1, () => undefined);
    child.emit('close', 0, null);
    say(permission(7));
    await new Promise(setImmediate);
    expect(events.map(({ record }) => record.kind)).toEqual(['notice']);
  });

  it('starts a session and does not say which', async () => {
    const { agent } = await connected(2, () => ({ result: {} }));
    await expect(agent.open({ folder: '/' })).rejects.toThrow('did not say which');
  });

  it('refuses with no reason', async () => {
    const { agent } = await connected(2, () => ({ error: 'no' }));
    await expect(agent.open({ folder: '/' })).rejects.toMatchObject({ name: 'AgentRefusal', code: 0, message: 'The agent gave no reason' });
  });

  it('will not close a session', async () => {
    const { agent } = await connected(2, (asked) => opened(asked) ?? { error: { code: -32603, message: 'Busy' } });
    await agent.open({ folder: '/' });
    await expect(agent.close('s')).rejects.toThrow('Busy');
  });

  it('ends a turn with an answer that says nothing', async () => {
    const { agent, events } = await connected(1, (asked) => opened(asked) ?? { result: null });
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    await until(() => events.at(-1)?.record.kind === 'state' && events.length > 3);
    expect(events.at(-1)?.record).toEqual({ kind: 'state', state: 'idle' });
  });

  it.each([1, 2] as const)('has a switch set in the words of version %i', async (version) => {
    const name = version === 1 ? 'id' : 'configId';
    const fast = (currentValue: boolean) => ({ configOptions: [{ [name]: 'fast', name: 'Fast', type: 'boolean', currentValue }] });
    const { agent, asked } = await connected(version, ({ method }) => ({ result: method === 'session/new' ? { sessionId: 's', ...fast(false) } : fast(true) }));
    await agent.open({ folder: '/', options: { fast: true } });
    expect(asked.at(-1)).toMatchObject({ method: 'session/set_config_option', params: { configId: 'fast', type: 'boolean', value: true } });
  });

  it('sends a request and a word with no session', async () => {
    const { events, say, asked } = await connected(2, () => undefined);
    say({ method: 'note' });
    say({ id: 7, method: 'favor' });
    await until(() => asked.length === 2);
    expect(events.map(({ session, record }) => [session, record])).toEqual([
      [null, { kind: 'extra', name: 'note', data: undefined }], [null, { kind: 'extra', name: 'favor', data: undefined }],
    ]);
  });
});
