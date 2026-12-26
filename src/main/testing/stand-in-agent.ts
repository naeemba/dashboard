// An agent with no model and no sign-in, for tests: `node stand-in-agent.ts <1|2> [greeting]`, spoken to
// over stdin and stdout like a real one. The first word of a prompt picks what it does (SCRIPT), and
// the greeting `asks` has version 2 ask something while it opens or resumes a session, and take a
// while after the answer. It is built on the protocol's own kit, which refuses a request of ours that
// breaks the protocol.
//
// Run by plain node, which only takes the types out, so it imports nothing of ours.
import { execFile, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { Readable, Writable } from 'node:stream';
import * as kit1 from '@agentclientprotocol/sdk/unstable';
import * as kit2 from '@agentclientprotocol/sdk/experimental/v2/unstable';

type Fields = Record<string, unknown>;
type Client = { notify(method: string, params: Fields): Promise<void>; request(method: string, params: Fields): Promise<unknown> };
type Outcome = { stopReason: string; error?: string };
type Turn = {
  prompt: string;
  session: string;
  cancelled: Promise<void>;
  // Version 2 only: the message sent while this turn runs.
  interjection: Promise<string>;
  update(update: Fields): Promise<void>;
  say(text: string): Promise<void>;
  client: Client;
};

const [versionText, greeting = 'normal'] = process.argv.slice(2);
const version = Number(versionText);
const print = (line: string): void => { process.stdout.write(`${line}\n`); };
const pause = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));
const text = (value: string): Fields => ({ type: 'text', text: value });
const USAGE = { totalTokens: 12, inputTokens: 10, outputTokens: 2 };
// What a test starts it with, in its environment: the models it has, whether the person is signed in and how
// its account's limit stands, whether it takes instructions at system level, in which words it refuses a
// session that needs a sign-in, its modes (a version 1 then has them as an option after a resume too), and
// the file it keeps its sessions' ids in, to resume one after it was stopped. The first model has no efforts.
const {
  STAND_IN_MODELS, STAND_IN_SIGN_IN, STAND_IN_LIMIT = 'available', STAND_IN_INSTRUCTIONS, STAND_IN_REFUSAL = 'Authentication required', STAND_IN_MODES, STAND_IN_SESSIONS,
} = process.env;
const models = STAND_IN_MODELS?.split(',') ?? [];
let [model] = models;
let effort = 'low';
const idField = version === 1 ? 'id' : 'configId';
const choice = (id: string, category: string, currentValue: string, values: string[]): Fields =>
  ({ [idField]: id, name: id, category, type: 'select', currentValue, options: values.map((value) => ({ value, name: value })) });
const modelOptions = (): Fields[] => (models.length === 0 ? [] : [
  choice('which-model', 'model', model, models), ...(model === models[0] ? [] : [choice('how-hard', 'thought_level', effort, ['low', 'high'])]),
]);
const signIn = STAND_IN_SIGN_IN === undefined ? {} : { auth: { status: {} } };
const signInState = () => ({ state: String(STAND_IN_SIGN_IN) });
const takesInstructions = STAND_IN_INSTRUCTIONS === undefined ? {} : { systemPrompt: {} };
const limits = () => ({ pools: [{ poolId: 'plan', label: 'Plan', state: STAND_IN_LIMIT, meters: [] }] });
// A set of the model leaves the mode, but for one called `slips`, and `sticks`, which takes no other mode
// after it. A new session has the first, "auto" unless a test says otherwise.
const MODE_NAMES: Record<string, string> = { auto: 'Auto', default: 'Ask' };
const modes = (STAND_IN_MODES ?? 'auto,default').split(',');
let [modeNow] = modes;
const askSignIn = (): void => { if (STAND_IN_SIGN_IN === 'needed') throw new kit1.RequestError(-32000, STAND_IN_REFUSAL); };
const newOptions = (): never => {
  askSignIn();
  [model] = models;
  effort = 'low';
  [modeNow] = modes;
  return optionsNow() as never;
};
function optionsWith(id: string, value: string): never {
  if (id === 'mode') modeNow = model === 'sticks' ? modeNow : value;
  else if (id === 'how-hard') effort = value;
  else if (models.includes(value)) model = value;
  if (value === 'slips' || value === 'sticks') [modeNow] = modes;
  return optionsNow() as never;
}
const optionsNow = (): Fields[] => [...modelOptions(), {
  [idField]: 'mode', name: 'Mode', category: 'mode', type: 'select',
  // A mode it does not have changes nothing.
  currentValue: modes.includes(modeNow) ? modeNow : modes[0],
  options: modes.map((value) => ({ value, name: MODE_NAMES[value] ?? value })),
}];

// A call as each version tells it: version 1 has a kind of update for the first word of a call.
const call = (fields: Fields, first = false): Fields => ({ sessionUpdate: version === 1 && first ? 'tool_call' : 'tool_call_update', ...fields });

function askColor(client: Client, session: string): Promise<unknown> {
  const requestedSchema = { type: 'object', properties: { color: { type: 'string', title: 'Color', enum: ['red', 'blue'] } }, required: ['color'] };
  return client.request('elicitation/create', { sessionId: session, mode: 'form', message: 'Which color?', requestedSchema });
}

const SCRIPT: Record<string, (turn: Turn) => Promise<Outcome | void>> = {
  // Says what it was told beside its messages, and how.
  told: ({ session, say }) => say(sessions.get(session)?.told ?? 'Told nothing'),
  model: ({ say }) => say(`On ${model} with ${effort}`),
  // Runs the rest of the prompt, and says what that printed.
  shell: ({ prompt, say }) => new Promise((resolve) => {
    execFile('sh', ['-c', `${prompt.slice('shell '.length)}; echo "code $?"`], (_error, output, complaints) => resolve(say(`${complaints}${output}`)));
  }),
  hello: async ({ say, update }) => {
    await update({ sessionUpdate: 'agent_thought_chunk', messageId: randomUUID(), content: text('A greeting.') });
    await say('Hello there');
  },
  // Never says `in_progress`, as the trial's agent did not in its first 30 seconds.
  run: async ({ update, say }) => {
    await update(call({ toolCallId: 'call-1', title: 'echo one', kind: 'execute', status: 'pending', rawInput: { command: 'echo one' } }, true));
    await pause(20);
    await update(call({ toolCallId: 'call-1', status: 'completed', content: [{ type: 'content', content: text('one') }] }));
    await say('Done');
  },
  // Works until it is cancelled or, in version 2, told something.
  wait: async ({ cancelled, interjection, say }) => {
    const heard = await Promise.race([cancelled, interjection]);
    if (heard === undefined) return { stopReason: 'cancelled' };
    await say(`Heard ${heard}`);
  },
  // Runs the rest of the prompt in a shell, as an agent's own tool does.
  do: async ({ prompt, say }) => {
    const { status, stderr } = spawnSync('sh', ['-c', prompt.slice('do '.length)], { encoding: 'utf8' });
    await say(`Exit ${status} ${stderr}`);
  },
  slow: async ({ say }) => {
    await pause(150);
    await say('Slow work done');
  },
  ask: async ({ client, session, cancelled, say, update }) => {
    if (version === 2) await update({ sessionUpdate: 'state_update', state: 'requires_action' });
    const toolCall = { toolCallId: 'call-2', title: 'rm notes.txt', kind: 'execute', status: 'pending' };
    const options = [{ optionId: 'yes', name: 'Allow', kind: 'allow_once' }, { optionId: 'no', name: 'Refuse', kind: 'reject_once' }];
    const asked = version === 1 ? { toolCall } : { title: 'Remove notes.txt?', subject: { type: 'tool_call', toolCall } };
    const answer = client.request('session/request_permission', { sessionId: session, options, ...asked }) as Promise<{ outcome: Fields }>;
    // Version 1 waits for our answer to its question, cancelled or not. Version 2 takes the question back.
    const first = await Promise.race([answer, version === 2 ? cancelled : new Promise<never>(() => undefined)]);
    if (first === undefined) {
      await client.notify('$/cancel_request', { requestId: lastRequest });
      await answer;
      return { stopReason: 'cancelled' };
    }
    if (first.outcome.outcome === 'cancelled') return { stopReason: 'cancelled' };
    if (version === 2) await update({ sessionUpdate: 'state_update', state: 'running' });
    await say(`You chose ${first.outcome.optionId}`);
  },
  // Asks a moment after its turn began.
  later: async (turn) => {
    await pause(300);
    return SCRIPT.ask(turn);
  },
  form: async ({ client, session, say }) => {
    await say(JSON.stringify(await askColor(client, session)));
  },
  odd: async ({ update, client, session, say }) => {
    await update({ sessionUpdate: 'weather_update', sky: 'clear' });
    await update({ sessionUpdate: 'agent_message_chunk', messageId: 'broken' });
    await client.notify('_stand-in/mood', { sessionId: session, mood: 'fine' });
    await client.request('_stand-in/favor', { sessionId: session }).catch((refusal: { code: number }) => say(`Refused with ${refusal.code}`));
  },
  // Asks two things nobody can read.
  bent: async ({ client, session, say }) => {
    const refused = (refusal: { code: number }): number => refusal.code;
    const question = await client.request('session/request_permission', { sessionId: session, toolCall: { toolCallId: 'call-3' }, title: 'What?' }).catch(refused);
    const form = await client.request('elicitation/create', { sessionId: session, mode: 'form', message: 'What?' }).catch(refused);
    await say(`Refused with ${question} and ${form}`);
  },
  quota: async ({ client }) => {
    await client.notify('quota/status_update', { pools: [{ poolId: 'plan', label: 'Plan', state: 'available', meters: [{ meterId: 'week', usedPercent: 79 }] }] });
  },
  rubbish: async ({ say }) => {
    print('npm warn this line is no message');
    print('[1, 2]');
    print('{"jsonrpc":"2.0","id":9999,"result":{}}');
    await say('Still here');
  },
  fail: async () => ({ stopReason: 'error', error: 'The model is overloaded' }),
  // Only version 1 takes the refused prompt, and what stood ahead of it, out of the conversation.
  decline: async ({ session }) => {
    const state = sessions.get(session);
    if (version === 1 && state !== undefined) state.told = undefined;
    return { stopReason: 'refusal' };
  },
  die: async ({ say }) => {
    await say('Half a sent');
    process.stderr.write('stand-in: out of memory\n');
    process.exitCode = 3;
    process.stdin.destroy();
    setTimeout(() => process.exit(3), 20);
    await new Promise(() => undefined);
  },
};

// The kit numbers the requests it sends from 0. Its number for the latest is what a cancel has to name.
let lastRequest = -1;
// Earlier ones, there to be resumed. Nobody ever said anything in `silent-session`.
const sessions = new Map<string, { cancel?(): void; interject?(text: string): void; told?: string }>([['kept-session', {}], ['silent-session', {}]]);
if (STAND_IN_SESSIONS !== undefined && existsSync(STAND_IN_SESSIONS)) {
  for (const id of readFileSync(STAND_IN_SESSIONS, 'utf8').split('\n').filter(Boolean)) sessions.set(id, {});
}
function begun(): string {
  const id = randomUUID();
  if (STAND_IN_SESSIONS !== undefined) appendFileSync(STAND_IN_SESSIONS, `${id}\n`);
  return id;
}

// The last block is the person's. What stands ahead of it is the app's.
function promptText(session: string, prompt: unknown): string {
  const blocks = (prompt as { text?: string }[]).map((block) => block.text ?? '');
  const last = blocks.pop() ?? '';
  if (last === 'refused') throw new kit1.RequestError(-32000, 'Authentication required');
  const state = sessions.get(session);
  if (blocks.length > 0 && state !== undefined) state.told = `Ahead: ${[state.told, ...blocks].filter(Boolean).join('')}`;
  return last;
}

function clientOf(context: unknown): Client {
  const client = context as Client;
  return {
    notify: (method, params) => client.notify(method, params),
    request: (method, params) => {
      lastRequest += 1;
      return client.request(method, params);
    },
  };
}

const updaterOf = (client: Client, session: string) => (fields: Fields): Promise<void> => client.notify('session/update', { sessionId: session, update: fields });

async function runTurn(session: string, prompt: string, context: unknown): Promise<Outcome> {
  const client = clientOf(context);
  const state = sessions.get(session) ?? {};
  const cancelled = new Promise<void>((resolve) => { state.cancel = resolve; });
  const interjection = new Promise<string>((resolve) => { state.interject = resolve; });
  sessions.set(session, state);
  const update = updaterOf(client, session);
  const messageId = randomUUID();
  const say = async (words: string): Promise<void> => {
    // In two pieces, as a model writes. Version 1 may leave the id out, and here it does.
    const half = Math.ceil(words.length / 2);
    for (const piece of [words.slice(0, half), words.slice(half)]) {
      await update({ sessionUpdate: 'agent_message_chunk', ...(version === 2 && { messageId }), content: text(piece) });
    }
  };
  const act = SCRIPT[prompt.split(' ')[0]] ?? (({ say: reply }: Turn) => reply(`You said ${prompt}`));
  const outcome = await act({ prompt, session, cancelled, interjection, update, say, client });
  state.interject = undefined;
  return outcome ?? { stopReason: 'end_turn' };
}

// What was kept of an earlier session: a turn whose command was cut when the agent was stopped, which is
// told as failed, with nothing to say it was cut.
async function replay(session: string, context: unknown): Promise<void> {
  if (session === 'silent-session') return;
  const update = updaterOf(clientOf(context), session);
  await update({ sessionUpdate: 'user_message_chunk', messageId: 'old-1', content: text('run the long one') });
  await update({ sessionUpdate: 'agent_message_chunk', messageId: 'old-2', content: text('Running it') });
  await update(call({ toolCallId: 'old-call', title: 'sleep 40', kind: 'execute', status: 'failed' }, true));
}

function known(session: string): void {
  if (!sessions.has(session)) throw new kit1.RequestError(-32002, 'Resource not found', { sessionId: session });
}
function added(session: string, systemPrompt?: { mode: string; content: unknown[] } | null): string {
  sessions.set(session, systemPrompt == null ? {} : { told: `${systemPrompt.mode}: ${(systemPrompt.content as { text: string }[]).map(({ text: words }) => words).join('')}` });
  return session;
}

async function askWhileOpening(context: unknown, session: string): Promise<void> {
  if (greeting !== 'asks') return;
  await askColor(clientOf(context), session);
  await pause(600);
}

function serveVersion1(): kit1.AgentApp {
  return kit1.agent({ name: 'stand-in' })
    .onRequest('initialize', ({ params }) => ({
      protocolVersion: 1,
      agentInfo: { name: 'stand-in', version: '1' },
      // A form only for a client that says it shows one, as a real agent does.
      agentCapabilities: { loadSession: true, sessionCapabilities: { close: {}, resume: {}, ...takesInstructions }, ...signIn, _meta: { forms: params.clientCapabilities?.elicitation?.form != null } },
    }))
    .onRequest('session/new', ({ params }) => ({ sessionId: added(begun(), params.systemPrompt), configOptions: newOptions() }))
    .onRequest('auth/status', signInState)
    .onRequest('session/load', async ({ params, client }) => {
      askSignIn();
      known(params.sessionId);
      added(params.sessionId, params.systemPrompt);
      await replay(params.sessionId, client);
      if (STAND_IN_MODES !== undefined) return { configOptions: newOptions() };
      // An agent that has modes and no options, as some of version 1 are.
      return { modes: { currentModeId: 'auto', availableModes: [{ id: 'auto', name: 'Auto' }] } };
    })
    .onRequest('session/set_config_option', ({ params }) => ({ configOptions: optionsWith(params.configId, String(params.value)) }))
    .onRequest('session/close', ({ params }) => { known(params.sessionId); sessions.delete(params.sessionId); return {}; })
    .onRequest('session/prompt', async ({ params, client }) => {
      known(params.sessionId);
      const { stopReason, error } = await runTurn(params.sessionId, promptText(params.sessionId, params.prompt), client);
      if (error !== undefined) throw new kit1.RequestError(-32603, error);
      return { stopReason: stopReason as kit1.StopReason, usage: USAGE };
    })
    .onNotification('session/cancel', ({ params }) => sessions.get(params.sessionId)?.cancel?.());
}

function serveVersion2(): kit2.AgentApp {
  return kit2.agent({ name: 'stand-in' })
    .onRequest('initialize', () => ({
      protocolVersion: 2,
      info: { name: 'stand-in', version: '2' },
      capabilities: { session: { prompt: { image: {} }, mcp: { stdio: {} }, ...takesInstructions }, quota: {}, ...signIn },
    }))
    .onRequest('auth/status', signInState)
    .onRequest('quota/status', limits)
    .onRequest('session/new', async ({ params, client }) => {
      const configOptions = newOptions();
      const sessionId = added(begun(), params.systemPrompt);
      await askWhileOpening(client, sessionId);
      return { sessionId, configOptions, availableCommands: [{ type: 'command', name: 'context', description: 'Show it' }] };
    })
    .onRequest('session/resume', async ({ params, client }) => {
      known(params.sessionId);
      added(params.sessionId, params.systemPrompt);
      await askWhileOpening(client, params.sessionId);
      const update = updaterOf(clientOf(client), params.sessionId);
      if (params.replayFrom != null) {
        await replay(params.sessionId, client);
        await update({ sessionUpdate: 'subagent_update', sessionId: 'kept-child', title: 'Look around' });
        const childUpdate = updaterOf(clientOf(client), 'kept-child');
        await childUpdate({ sessionUpdate: 'agent_message_chunk', messageId: 'old-3', content: text('Looked') });
        await childUpdate({ sessionUpdate: 'replay_complete' });
        await update({ sessionUpdate: 'replay_complete' });
      }
      await update({ sessionUpdate: 'state_update', state: 'idle' });
      return { configOptions: newOptions() };
    })
    .onRequest('session/set_config_option', ({ params }) => ({ configOptions: optionsWith(params.configId, String(params.value)) }))
    .onRequest('session/close', ({ params }) => { known(params.sessionId); sessions.delete(params.sessionId); return {}; })
    .onRequest('session/prompt', async ({ params, client }) => {
      const { sessionId: session } = params;
      known(session);
      const prompt = promptText(params.sessionId, params.prompt);
      const messageId = randomUUID();
      const update = updaterOf(clientOf(client), session);
      await update({ sessionUpdate: 'user_message', messageId, content: params.prompt });
      const interject = sessions.get(session)?.interject;
      if (interject !== undefined) {
        interject(prompt);
        return { messageId };
      }
      await update({ sessionUpdate: 'state_update', state: 'running' });
      // The answer goes out now; the turn goes on without it.
      void runTurn(session, prompt, client).then(({ stopReason, error }) =>
        update({ sessionUpdate: 'state_update', state: 'idle', stopReason, usage: USAGE, ...(error !== undefined && { error: { code: -32603, message: error } }) }));
      return { messageId };
    })
    .onNotification('session/cancel', ({ params }) => sessions.get(params.sessionId)?.cancel?.());
}

if (greeting === 'silent') {
  print('Welcome! Checking for updates...');
  process.stdin.resume();
} else if (greeting !== 'normal' && greeting !== 'asks') {
  // Answers the greeting with what it was started with, whatever that is.
  process.stdin.once('data', () => print(JSON.stringify({ jsonrpc: '2.0', id: 1, result: JSON.parse(greeting) })));
} else {
  const output = Writable.toWeb(process.stdout) as WritableStream<Uint8Array>;
  const input = Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>;
  if (version === 1) serveVersion1().connect(kit1.ndJsonStream(output, input));
  else serveVersion2().connect(kit2.ndJsonStream(output, input));
}
