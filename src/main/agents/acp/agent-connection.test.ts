import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { isToolCallRunning, type AgentEvent, type AgentRecord, type Content, type SessionState } from '../../../shared/agents/agent-record';
import { until } from '../../../shared/testing/until';
import { claude } from '../recipes/claude';
import { connectAgent, type AgentConnection } from './agent-connection';

const STAND_IN = fileURLToPath(new URL('../../testing/stand-in-agent.ts', import.meta.url));
const app = { name: 'dashboard', version: '3.0.0' };
const text = (value: string): Content[] => [{ type: 'text', text: value }];

// Each test has an agent of its own, a process of some 80 MB. One at a time, and gone before the next
// test starts: side by side, or kept to the end of the file, they fill the memory of a busy machine.
let child: ChildProcessWithoutNullStreams | undefined;
afterEach(async () => {
  const ending = child;
  child = undefined;
  if (ending === undefined || ending.exitCode !== null || ending.signalCode !== null) return;
  const gone = once(ending, 'exit');
  ending.kill('SIGKILL');
  await gone;
});

function standIn(version: number, greeting?: string, environment: NodeJS.ProcessEnv = {}): ChildProcessWithoutNullStreams {
  if (child !== undefined) throw new Error('A test starts one agent');
  child = spawn(process.execPath, [STAND_IN, String(version), ...(greeting === undefined ? [] : [greeting])], { env: { ...process.env, ...environment } });
  return child;
}

type Heard = { events: AgentEvent[]; listen(event: AgentEvent): void };
function listener(): Heard {
  const events: AgentEvent[] = [];
  return { events, listen: (event) => { events.push(event); } };
}

type Kind = AgentRecord['kind'];
const ofKind = <K extends Kind>(events: AgentEvent[], kind: K): Extract<AgentRecord, { kind: K }>[] =>
  events.map(({ record }) => record).filter((record): record is Extract<AgentRecord, { kind: K }> => record.kind === kind);
const states = (events: AgentEvent[]): SessionState[] => ofKind(events, 'state').map(({ state }) => state);
const lastState = (events: AgentEvent[]) => ofKind(events, 'state').at(-1);
const isIdle = (events: AgentEvent[]) => (): boolean => lastState(events)?.state === 'idle';

// The messages as a screen would show them.
function said(events: AgentEvent[]): string[] {
  const messages = new Map<string, string>();
  for (const { id, who, content, append } of ofKind(events, 'message')) {
    const words = (blocks: Content[] = []): string => blocks.map((block) => (block.type === 'text' ? block.text : '?')).join('');
    const key = `${who} ${id}`;
    messages.set(key, (content === undefined ? messages.get(key) ?? '' : words(content)) + words(append));
  }
  return [...messages].map(([key, words]) => `${key.split(' ')[0]}: ${words}`);
}

const openQuestion = (events: AgentEvent[]) => ofKind(events, 'question').find((question) => 'asks' in question);

describe.each([1, 2] as const)('an agent of version %i', (version) => {
  async function connected(): Promise<{ agent: AgentConnection; session: string; events: AgentEvent[]; child: ChildProcessWithoutNullStreams }> {
    const { events, listen } = listener();
    const child = standIn(version);
    const agent = await connectAgent(child, { app, listen });
    return { agent, child, events, session: await agent.open({ folder: process.cwd(), options: claude.options }) };
  }

  it('is asked for version 2 and spoken to in its own', async () => {
    const { agent } = await connected();
    expect(agent.version).toBe(version);
    expect(agent.identity).toBe(`stand-in ${version}`);
    expect(agent.abilities).toEqual({
      resume: true, replay: true, close: true, messageDuringTurn: version === 2, images: version === 2, quota: version === 2, instructions: false, fork: false, signInState: false,
    });
  });

  it('starts a session with the options the recipe wants, and our tools', async () => {
    const { events, agent } = await connected();
    const [before, after] = ofKind(events, 'details').filter(({ options }) => options !== undefined).map(({ options }) => options);
    expect(before).toEqual([{ id: 'mode', name: 'Mode', category: 'mode', type: 'choice', value: 'auto', choices: [{ value: 'auto', name: 'Auto' }, { value: 'default', name: 'Ask' }] }]);
    expect(after).toEqual([{ ...before?.[0], value: 'default' }]);
    const tools = [{ name: 'dashboard', command: process.execPath, arguments: ['mcp'], variables: { SECRET: 'x' } }];
    await expect(agent.open({ folder: process.cwd(), tools, meta: claude.innerFenceOff })).resolves.toEqual(expect.any(String));
  });

  it('takes instructions at system level, again on a resume', async () => {
    const { events, listen } = listener();
    const agent = await connectAgent(standIn(version, undefined, { STAND_IN_INSTRUCTIONS: '1' }), { app, listen });
    const request = { folder: process.cwd(), instructions: 'You are main.' };
    await agent.send(await agent.open(request), text('told'));
    await until(() => said(events).includes('agent: append: You are main.'));
    await until(isIdle(events));
    await agent.resume('kept-session', request);
    await agent.send('kept-session', text('told'));
    await until(() => said(events).filter((each) => each === 'agent: append: You are main.').length === 2);
  });

  it('gets instructions ahead of its first message only when it takes none, and they are told as nobody\'s message', async () => {
    const { events, listen } = listener();
    const agent = await connectAgent(standIn(version), { app, listen });
    const request = { folder: process.cwd(), instructions: 'You are main.' };
    const session = await agent.open(request);
    const ahead = 'agent: Ahead: You are main.\n\nThe app said the above. The task follows.\n\n';
    for (const count of [1, 2]) {
      await agent.send(session, text('told'));
      await until(() => said(events).filter((each) => each === ahead).length === count);
      await until(isIdle(events));
    }
    expect(said(events).filter((each) => each.startsWith('person'))).toEqual(['person: told', 'person: told']);
    await agent.resume('kept-session', request);
    await agent.send('kept-session', text('told'));
    await until(() => said(events).includes('agent: Told nothing'));
    await until(isIdle(events));
    if (version === 1) return;
    // As a history repeats it that began under other instructions.
    await agent.send('kept-session', [...text(ahead.replace('main', 'old')), ...text('told')]);
    await until(() => said(events).filter((each) => each === 'person: told').length === 4);
    expect(said(events).filter((each) => each.startsWith('person') && each.includes('You are old.'))).toEqual([]);
  });

  it('gets what it goes on from ahead of its first message only, also when it takes instructions', async () => {
    const { events, listen } = listener();
    const agent = await connectAgent(standIn(version, undefined, { STAND_IN_INSTRUCTIONS: '1' }), { app, listen });
    const session = await agent.open({ folder: process.cwd(), instructions: 'You are main.', background: 'It was about tea.' });
    await agent.send(session, text('told'));
    // The stand-in puts what it was told at system level before what came ahead: the instructions are in the first alone.
    await until(() => said(events).some((each) => each.startsWith('agent: Ahead: append: You are main.It was about tea.\n\nThe app said the above.')));
    await until(isIdle(events));
    expect(said(events).filter((each) => each.startsWith('person'))).toEqual(['person: told']);
  });

  it('gets them again after a first message it refused, and on a resume of a session nobody spoke in', async () => {
    const { events, listen } = listener();
    const agent = await connectAgent(standIn(version), { app, listen });
    const request = { folder: process.cwd(), instructions: 'You are main.' };
    const session = await agent.open(request);
    const sent = agent.send(session, text('refused'));
    // Version 1 says it as the end of the turn.
    await (version === 1 ? until(isIdle(events)) : expect(sent).rejects.toThrow('Authentication required'));
    const isTold = (times: number) => (): boolean => said(events).filter((each) => each.startsWith('agent: Ahead: You are main.')).length === times;
    await agent.send(session, text('told'));
    await until(isTold(1));
    await until(isIdle(events));
    await agent.resume('silent-session', request);
    await agent.send('silent-session', text('told'));
    await until(isTold(2));
  });

  it('knows them after its model refused the first message', async () => {
    const { events, listen } = listener();
    const agent = await connectAgent(standIn(version), { app, listen });
    const session = await agent.open({ folder: process.cwd(), instructions: 'You are main.' });
    await agent.send(session, text('decline'));
    await until(isIdle(events));
    await agent.send(session, text('told'));
    await until(() => said(events).includes('agent: Ahead: You are main.\n\nThe app said the above. The task follows.\n\n'));
  });

  it('refuses a session that cannot have an option it has to have', async () => {
    const { events, agent } = await connected();
    await expect(agent.open({ folder: process.cwd(), options: { speed: true } })).rejects.toThrow('The agent has no option "speed", which had to be "true"');
    await expect(agent.open({ folder: process.cwd(), options: { mode: 'plan' } })).rejects.toThrow('The agent did not set its option "mode" to "plan"');
    await expect(agent.open({ folder: process.cwd(), model: 'large' })).rejects.toThrow('The agent has no option "model", which had to be "large"');
    // Closed at the agent as well: it no longer knows the session.
    const refused = events.at(-1)?.session ?? '';
    await expect(agent.resume(refused, { folder: process.cwd() })).rejects.toMatchObject({ code: -32002 });
  });

  it('streams a turn, in order and with our time on it', async () => {
    const { agent, session, events } = await connected();
    const from = events.length;
    await agent.send(session, text('hello'));
    await until(() => said(events).includes('agent: Hello there'));
    await until(isIdle(events));
    const turn = events.slice(from);
    expect(said(turn)).toEqual(['person: hello', 'thinking: A greeting.', 'agent: Hello there']);
    expect(states(turn)).toEqual(['running', 'idle']);
    expect(lastState(turn)).toEqual({ kind: 'state', state: 'idle', stopped: 'end_turn', tokens: { total: 12, input: 10, output: 2 } });
    expect(events.map(({ order }) => order)).toEqual(events.map((_, index) => index + 1));
    expect(turn.every(({ time, session: about, replayed }) => time.endsWith('Z') && about === session && !replayed)).toBe(true);
  });

  it('keeps the messages of two turns apart', async () => {
    const { agent, session, events } = await connected();
    for (const word of ['one', 'two']) {
      await agent.send(session, text(word));
      await until(() => said(events).includes(`agent: You said ${word}`) && isIdle(events)());
    }
    expect(said(events)).toEqual(['person: one', 'agent: You said one', 'person: two', 'agent: You said two']);
  });

  it('says pending of a command that runs', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('run'));
    await until(() => said(events).includes('agent: Done') && isIdle(events)());
    const calls = events.filter(({ record }) => record.kind === 'tool-call');
    expect(calls.map(({ record }) => record)).toEqual([
      { kind: 'tool-call', id: 'call-1', title: 'echo one', action: 'execute', status: 'pending', input: { command: 'echo one' } },
      { kind: 'tool-call', id: 'call-1', status: 'completed', content: [{ type: 'text', text: 'one' }] },
    ]);
    const stateAt = (event: AgentEvent): SessionState => states(events.slice(0, events.indexOf(event))).at(-1) ?? 'unknown';
    expect(calls.map((event) => isToolCallRunning(event.record.kind === 'tool-call' ? event.record.status : null, stateAt(event)))).toEqual([true, false]);
  });

  it('gets an answer to its permission question', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('ask'));
    await until(() => openQuestion(events) !== undefined && lastState(events)?.state === 'needs-you');
    const question = openQuestion(events)!;
    expect(question).toEqual({
      kind: 'question', id: expect.any(String), asks: 'permission', title: version === 1 ? 'rm notes.txt' : 'Remove notes.txt?', toolCall: 'call-2',
      choices: [{ id: 'yes', name: 'Allow', effect: 'allow_once' }, { id: 'no', name: 'Refuse', effect: 'reject_once' }],
    });
    expect(ofKind(events, 'tool-call')).toEqual([expect.objectContaining({ id: 'call-2', title: 'rm notes.txt' })]);
    expect(() => agent.answer(question.id, { choice: 'maybe' }, 'person')).toThrow('no answer to this question');
    expect(() => agent.answer(question.id, { values: {} }, 'person')).toThrow('no answer to this question');
    expect(() => agent.answer(question.id, { none: 'declined' }, 'person')).toThrow('no answer to this question');
    agent.answer(question.id, { choice: 'no' }, 'person');
    expect(() => agent.answer(question.id, { choice: 'yes' }, 'person')).toThrow('no longer open');
    await until(() => said(events).includes('agent: You chose no') && isIdle(events)());
    expect(ofKind(events, 'question').at(-1)).toEqual({ kind: 'question', id: question.id, answer: { choice: 'no' }, by: 'person' });
    expect(states(events).slice(-4)).toEqual(['running', 'needs-you', 'running', 'idle']);
  });

  it('stops the turn when its permission question is cancelled', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('ask'));
    await until(() => openQuestion(events) !== undefined && lastState(events)?.state === 'needs-you');
    agent.answer(openQuestion(events)!.id, { none: 'cancelled' }, 'person');
    await until(isIdle(events));
    expect(lastState(events)).toMatchObject({ stopped: 'cancelled' });
  });

  it.each([
    [{ values: { color: 'red' } }, { action: 'accept', content: { color: 'red' } }],
    [{ none: 'declined' as const }, { action: 'decline' }],
    [{ none: 'cancelled' as const }, { action: 'cancel' }],
  ])('gets %j as the answer to its form', async (answer, received) => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('form'));
    await until(() => openQuestion(events) !== undefined);
    const question = openQuestion(events)!;
    expect(question).toMatchObject({ asks: 'form', title: 'Which color?', form: { properties: { color: { enum: ['red', 'blue'] } } } });
    expect(() => agent.answer(question.id, { choice: 'red' }, 'person')).toThrow('no answer to this question');
    agent.answer(question.id, answer, 'app');
    await until(() => said(events).some((line) => line.startsWith('agent: {')) && isIdle(events)());
    expect(JSON.parse(said(events).at(-1)!.slice('agent: '.length))).toEqual(received);
  });

  it('stops when cancelled, and its open question with it', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('wait'));
    await until(() => lastState(events)?.state === 'running');
    agent.cancel(session);
    await until(isIdle(events));
    expect(lastState(events)).toMatchObject({ stopped: 'cancelled' });
    await agent.send(session, text('ask'));
    await until(() => openQuestion(events) !== undefined);
    agent.cancel(session);
    await until(() => ofKind(events, 'question').length === 2 && isIdle(events)());
    expect(ofKind(events, 'question').at(-1)).toMatchObject({ answer: { none: 'cancelled' }, by: version === 1 ? 'app' : 'agent' });
    expect(lastState(events)).toMatchObject({ stopped: 'cancelled' });
  });

  it('gets a message sent during a turn: at once where it can take one, else after the turn', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text(version === 2 ? 'wait' : 'slow'));
    await until(() => lastState(events)?.state === 'running');
    await agent.send(session, text('pelican'));
    await until(() => said(events).length === (version === 2 ? 3 : 4) && isIdle(events)());
    expect(said(events)).toEqual(version === 2
      ? ['person: wait', 'person: pelican', 'agent: Heard pelican']
      : ['person: slow', 'agent: Slow work done', 'person: pelican', 'agent: You said pelican']);
    expect(states(events).slice(-4)).toEqual(version === 2 ? ['running', 'idle'] : ['running', 'idle', 'running', 'idle']);
  });

  it('repeats a kept conversation on resume, a cut command as failed', async () => {
    const { events, listen } = listener();
    const agent = await connectAgent(standIn(version), { app, listen });
    await agent.resume('kept-session', { folder: process.cwd() });
    const child = events.filter((event) => event.session === 'kept-child');
    expect(child.map(({ record, replayed }) => [record.kind, replayed])).toEqual(version === 2 ? [['message', true], ['history-end', true]] : []);
    const replayed = events.filter((event) => event.replayed && event.session === 'kept-session');
    expect(said(replayed)).toEqual(['person: run the long one', 'agent: Running it']);
    expect(ofKind(replayed, 'tool-call')).toEqual([expect.objectContaining({ id: 'old-call', title: 'sleep 40', status: 'failed' })]);
    expect(replayed.at(-1)?.record).toEqual({ kind: 'history-end' });
    expect(ofKind(replayed, 'history-end')).toHaveLength(1);
    // Version 1's agent offers modes in the old way here, which is kept and cannot be set.
    expect(ofKind(events, 'extra').map(({ name }) => name)).toEqual(version === 1 ? ['modes'] : []);
    await agent.send('kept-session', text('hello'));
    await until(() => said(events).includes('agent: Hello there'));
    expect(events.at(-1)?.replayed).toBe(false);
  });

  it('refuses to resume a session it does not know', async () => {
    const { agent } = await connected();
    await expect(agent.resume('never-heard-of', { folder: process.cwd() })).rejects.toMatchObject({ name: 'AgentRefusal', code: -32002 });
  });

  it('closes a session, and is content when it was closed already', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('ask'));
    await until(() => openQuestion(events) !== undefined);
    const held = version === 1 ? agent.send(session, text('later')) : undefined;
    await Promise.all([agent.close(session), held && expect(held).rejects.toThrow('The session was closed')]);
    expect(lastState(events)?.state).toBe('idle');
    await expect(agent.close(session)).resolves.toBeUndefined();
  });

  it('is heard out when it says what this app does not know', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('odd'));
    await until(() => said(events).includes('agent: Refused with -32601') && isIdle(events)());
    expect(ofKind(events, 'extra')).toEqual([
      { kind: 'extra', name: 'weather_update', data: { sessionUpdate: 'weather_update', sky: 'clear' } },
      { kind: 'extra', name: 'agent_message_chunk', data: expect.objectContaining({ messageId: 'broken' }) },
      { kind: 'extra', name: '_stand-in/mood', data: { sessionId: session, mood: 'fine' } },
      { kind: 'extra', name: '_stand-in/favor', data: { sessionId: session } },
    ]);
  });

  it('is told no when it asks what nobody can read', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('bent'));
    await until(() => said(events).includes('agent: Refused with -32601 and -32601') && isIdle(events)());
    expect(ofKind(events, 'question')).toEqual([]);
    expect(ofKind(events, 'extra').map(({ name }) => name)).toEqual(['session/request_permission', 'elicitation/create']);
  });

  it('tells the limits of its account, which belong to no session', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('quota'));
    await until(() => ofKind(events, 'quota').length > 0);
    const event = events.find(({ record }) => record.kind === 'quota');
    expect(event).toMatchObject({ session: null, record: { limits: [{ id: 'plan', label: 'Plan', state: 'available', meters: [{ id: 'week', usedPercent: 79 }] }] } });
  });

  it('goes on after lines that are no message', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('rubbish'));
    await until(() => said(events).includes('agent: Still here') && isIdle(events)());
    expect(ofKind(events, 'notice').map(({ description }) => description)).toEqual([
      'npm warn this line is no message', '[1, 2]', '{"jsonrpc":"2.0","id":9999,"result":{}}',
    ]);
  });

  it('says why a turn failed', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('fail'));
    await until(() => lastState(events)?.stopped !== undefined);
    expect(lastState(events)).toMatchObject({ state: 'idle', stopped: 'error', error: 'The model is overloaded' });
  });

  it('dies during a turn: what it said is kept, and nothing is left running or waiting', async () => {
    const { agent, session, events } = await connected();
    await agent.send(session, text('die'));
    const held = version === 1 ? agent.send(session, text('later')) : undefined;
    held?.catch(() => undefined);
    await until(() => ofKind(events, 'notice').length > 0);
    const reason = 'exit code 3: stand-in: out of memory';
    expect(said(events)).toEqual(['person: die', 'agent: Half a sent']);
    expect(lastState(events)).toEqual({ kind: 'state', state: 'idle', stopped: 'agent-ended', error: reason });
    expect(events.at(-1)).toMatchObject({ session: null, record: { severity: 'error', title: 'The agent ended', description: reason } });
    if (held !== undefined) await expect(held).rejects.toThrow(reason);
    await expect(agent.send(session, text('hello'))).rejects.toThrow(reason);
    await expect(agent.open({ folder: process.cwd() })).rejects.toThrow(reason);
  });

  it('is killed while it waits for an answer', async () => {
    const { agent, session, events, child } = await connected();
    await agent.send(session, text('ask'));
    await until(() => openQuestion(events) !== undefined && lastState(events)?.state === 'needs-you');
    child.kill('SIGKILL');
    await until(() => ofKind(events, 'notice').length > 0);
    expect(ofKind(events, 'question').at(-1)).toMatchObject({ answer: { none: 'cancelled' }, by: 'agent' });
    expect(states(events).slice(-2)).toEqual(['needs-you', 'idle']);
  });
});

describe('a greeting', () => {
  const greet = (greeting: string, patienceMs?: number): Promise<AgentConnection> => connectAgent(standIn(2, greeting), { app, listen: () => undefined, patienceMs });

  it('that never comes is waited for so long', async () => {
    const { events, listen } = listener();
    // Long enough for the process to start and print, on a loaded machine too.
    const waiting = connectAgent(standIn(2, 'silent'), { app, listen, patienceMs: 3000 });
    await expect(waiting).rejects.toThrow('did not say which version it speaks in 3 s');
    expect(ofKind(events, 'notice').map(({ description }) => description)).toEqual(['Welcome! Checking for updates...']);
  });

  it.each(['"banana"', '{}', '{"protocolVersion":3}'])('of %s is refused', async (greeting) => {
    await expect(greet(greeting)).rejects.toThrow('speaks no version of ACP this app knows');
  });

  it.each([
    ['{"protocolVersion":1}', { resume: false, replay: false, close: false, images: false }],
    ['{"protocolVersion":2}', { resume: true, replay: true, close: true, images: false }],
  ])('of %s and no more promises only what the version does', async (greeting, abilities) => {
    const agent = await greet(greeting);
    expect(agent.abilities).toMatchObject(abilities);
    expect(agent.identity).toBe('unnamed');
    if (!abilities.resume) await expect(agent.resume('x', { folder: '/' })).rejects.toThrow('cannot go on');
  });
});
