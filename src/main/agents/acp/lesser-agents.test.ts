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

async function connected(version: 1 | 2, reply: (asked: Asked) => Reply) {
  const [stdin, stdout, stderr] = [new PassThrough(), new PassThrough(), new PassThrough()];
  const child = Object.assign(new EventEmitter(), { stdin, stdout, stderr, pid: 1 }) as unknown as ChildProcessWithoutNullStreams;
  const asked: Asked[] = [];
  const events: AgentEvent[] = [];
  const say = (message: object): void => { stdout.write(`${JSON.stringify(message)}\n`); };
  stdin.setEncoding('utf8').on('data', (line: string) => {
    const message = JSON.parse(line) as Asked;
    asked.push(message);
    const answer = message.method === 'initialize' ? { result: { protocolVersion: version } } : reply(message);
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
const childIs = (state: string): object =>
  ({ method: 'session/update', params: { sessionId: 's', update: { sessionUpdate: 'subagent_update', sessionId: 'child', state: { state } } } });
const ofChild = (events: AgentEvent[]): AgentEvent[] => events.filter(({ session }) => session === 'child');
const words = [{ type: 'text' as const, text: 'hello' }];

describe('an agent that can do less', () => {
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
    expect(states(events.filter(({ session }) => session === 'child'))).toEqual(['needs-you', 'idle']);
  });

  it.each([
    ['running before it asks', [childIs('running'), permission(7, 'child')], 'running'],
    ['waiting before it asks', [childIs('requires_action'), permission(7, 'child')], 'running'],
    ['waiting after it asks', [permission(7, 'child'), childIs('requires_action')], 'running'],
    ['done while its question is open', [childIs('running'), permission(7, 'child'), childIs('idle')], 'idle'],
  ])('has a child it says is %s, which goes back to that', async (_, said, after) => {
    const { agent, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    for (const message of [...said, { method: 'after' }]) say(message);
    await until(() => events.at(-1)?.record.kind === 'extra');
    agent.answer(openQuestions(events)[0], { choice: 'no' }, 'person');
    expect(states(ofChild(events))).toEqual(['needs-you', after]);
  });

  it('gets a message for a child once its parent says the child is idle', async () => {
    const { agent, events, say, methods } = await connected(1, opened);
    await agent.open({ folder: '/' });
    say(childIs('running'));
    await until(() => events.at(-1)?.record.kind === 'child');
    const held = agent.send('child', words);
    expect(ofChild(events)).toEqual([]);
    say(childIs('idle'));
    await held;
    await until(() => methods().at(-1) === 'session/prompt');
  });

  it.each(['cancel', 'close'] as const)('has the question of a child withdrawn by a %s', async (how) => {
    const { agent, asked, events, say } = await connected(1, opened);
    await agent.open({ folder: '/' });
    await agent.send('s', words);
    say(childIs('running'));
    say(permission(7, 'child'));
    await until(() => openQuestions(events).length === 1);
    await agent[how]('s');
    await until(() => asked.at(-1)?.id === 7 || asked.at(-2)?.id === 7);
    expect(asked.find(({ id, method }) => id === 7 && method === undefined)).toMatchObject({ result: { outcome: { outcome: 'cancelled' } } });
    expect(states(ofChild(events))).toEqual(how === 'close' ? ['needs-you', 'running', 'idle'] : ['needs-you', 'running']);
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
    expect(events.filter(({ session }) => session === 'child').map(({ record, replayed }) => [record.kind, replayed])).toEqual([['history-end', true], ['message', false]]);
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
