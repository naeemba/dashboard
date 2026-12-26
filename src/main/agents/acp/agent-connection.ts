import { randomUUID } from 'node:crypto';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type * as kit1 from '@agentclientprotocol/sdk/unstable';
import type * as kit2 from '@agentclientprotocol/sdk/experimental/v2/unstable';
import {
  isAtWork, SETTING_CATEGORIES, settingOf,
  type AccountLimit, type AgentAbilities, type AgentEvent, type AgentRecord, type ChildRecord, type Content, type QuestionAnswer, type SessionOption, type SessionState, type StateRecord,
} from '../../../shared/agents/agent-record';
import { isRecord } from '../../../shared/app/is-record';
import type { AcpDialect, ToolProgram } from './dialect';
import { messageLine, type IncomingRequest } from './message-line';
import { askedToolCall, blockOf, known, permissionQuestion, quotaRecord, recordReader } from './records';
import { version1 } from './version-1';
import { version2 } from './version-2';

// The one door to an agent, whatever it is and whichever version of ACP it speaks: calls go in, and
// everything it says comes out as AgentEvent. The caller starts the process, so that it can put a
// sandbox round it, and stops it.

type SessionRequest = {
  folder: string;
  tools?: ToolProgram[];
  // What the app tells the agent about its place: at system level where it takes that (`instructions` in its
  // abilities), else ahead of the session's first message. The same text again on a resume.
  instructions?: string;
  // What the session goes on from, ahead of its first message whatever the agent takes: it has the words of an
  // earlier conversation in it, which are nobody's instructions.
  background?: string;
  // What the session's own options have to be, by id: a recipe's, such as the mode. A session that cannot
  // have one is refused, and so is one that cannot have the model or the effort, which each agent has under
  // an id of its own. Null is the agent's own choice.
  options?: Record<string, string | boolean>;
  model?: string | null;
  effort?: string | null;
  // Passed to the agent under ACP's `_meta`.
  meta?: Record<string, unknown>;
};

// A subagent's session is the agent's: `resume`, `send` and `close` refuse it, and so does `cancel` unless
// its `child` record says it takes one.
export type AgentConnection = {
  version: 1 | 2;
  // The agent's own name and version, for the log. What it can do is in `abilities`.
  identity: string;
  abilities: AgentAbilities;
  // Whether the person is signed in, null when the agent does not say. A session can open without it.
  signedIn(): Promise<boolean | null>;
  // What the agent knows of its account's limits, none when it does not tell. Some agents know them only once a
  // session is open.
  limits(): Promise<AccountLimit[]>;
  open(request: SessionRequest): Promise<string>;
  // With the `replay` ability the kept conversation comes first, up to `history-end`. Refused while an
  // earlier resume of the session is on its way.
  resume(session: string, request: SessionRequest): Promise<void>;
  // Resolves when the agent took the message in. Without the `messageDuringTurn` ability a message sent
  // in a turn is held until the turn ends, and told as `held`; to send it at once, cancel the turn.
  send(session: string, content: Content[]): Promise<void>;
  // Takes a held message back, by the id it was told with. Its `send` resolves, though nothing was sent.
  withdraw(session: string, message: string): void;
  // Sets the model or the effort, and answers what both are now: one can change the other. Throws
  // SessionLost, with the session closed, when that changed an option that has to be what it was.
  choose(session: string, choice: { model: string } | { effort: string }): Promise<{ model: string | null; effort: string | null }>;
  cancel(session: string): void;
  answer(question: string, answer: QuestionAnswer, by: 'person' | 'app'): void;
  close(session: string): Promise<void>;
};

export class SessionLost extends Error {}
// A message that waited for the turn to end, and its session or its agent went first. No record says so: the
// `held` one still has its text, for whoever tells the end.
export class HeldMessageLost extends Error {}

type ConnectOptions = {
  // How the app names itself to the agent.
  app: { name: string; version: string };
  listen(event: AgentEvent): void;
  // How long the agent has to say which version it speaks. Long, as a first start may download it.
  patienceMs?: number;
};

type Session = {
  id: string;
  // We opened or resumed it, so it can be no agent's child.
  isOurs: boolean;
  // The session that named this one as its child.
  parent?: string;
  // Set by the agent for a child that takes a `cancel` of its own.
  cancellable: boolean;
  // What a replay said of it as a child: true once, and not known to be true now.
  fromHistory?: ChildRecord;
  state: SessionState;
  // What it goes back to once its open questions are answered. Work left in the background can ask one
  // when no turn runs, and nothing would say `idle` after that.
  beforeQuestion: StateRecord;
  // Set while a resume repeats its history: its own, or its parent's.
  replay?: Replay;
  readonly readUpdate: (update: Record<string, unknown>) => AgentRecord;
  // As the agent last told them.
  options: SessionOption[];
  // What they have to be all the while (SessionRequest).
  required: SessionRequest['options'];
  // What is still to go ahead of its next message.
  ahead?: string;
  // Messages for after the turn, for an agent that takes none during it.
  held: { id: string; content: Content[]; taken(): void; reject(error: Error): void }[];
};
// One resume, shared by its session and that one's children. A child can be named again after its history
// ended, as its parent repeats its state.
type Replay = {
  ended: Set<string>;
  // The sessions in whose history the person said something.
  spokenTo: Set<string>;
};
type Question = { id: string; session: string | null; request: IncomingRequest; choices?: string[] };

const AHEAD_ENDS = '\n\nThe app said the above. The task follows.\n\n';

// An agent of version 2 repeats our message as it got it, with what went ahead of it. That is known by its
// end: a session of last week was told last week's instructions.
function withoutAhead(record: AgentRecord): AgentRecord {
  if (record.kind !== 'message' || record.who !== 'person') return record;
  const rest = (blocks: Content[]): Content[] => blocks.filter((block) => block.type !== 'text' || !block.text.endsWith(AHEAD_ENDS));
  return { ...record, ...(record.content && { content: rest(record.content) }), ...(record.append && { append: rest(record.append) }) };
}

const UNKNOWN: StateRecord = { kind: 'state', state: 'unknown' };
const PATIENCE_MS = 60_000;
const NOT_SERVED = -32601;
const SESSION_NOT_FOUND = -32002;
const SHOWN_OF_A_LINE = 300;

export async function connectAgent(child: ChildProcessWithoutNullStreams, { app, listen, patienceMs = PATIENCE_MS }: ConnectOptions): Promise<AgentConnection> {
  const sessions = new Map<string, Session>();
  const questions = new Map<string, Question>();
  // Sessions whose resume the agent has not answered. `replay` cannot tell: version 2 ends it before the answer.
  const resuming = new Set<string>();
  let order = 0;
  let dialect: AcpDialect = version2;
  let gone: Error | undefined;

  // Only an update can be history. What we say ourselves, and what the agent asks, is live also while a
  // session replays.
  function emit(session: string | null, record: AgentRecord, isUpdate = false): void {
    const existing = session === null ? undefined : sessions.get(session);
    if (existing !== undefined && record.kind === 'state') existing.state = record.state;
    if (existing !== undefined && record.kind === 'child') noteChild(existing, record);
    if (existing !== undefined && record.kind === 'details') existing.options = record.options ?? existing.options;
    listen({ order: ++order, time: new Date().toISOString(), session, replayed: isUpdate && existing?.replay !== undefined, record });
    if (existing === undefined) return;
    if (isUpdate && record.kind === 'message' && record.who === 'person') existing.replay?.spokenTo.add(existing.id);
    if (record.kind === 'history-end') {
      existing.replay?.ended.add(existing.id);
      existing.replay = undefined;
      endMessage(existing);
      takeBackHistory();
    }
    // Version 1 leaves the questions of a stopped child to us. One that is only idle can have work left
    // that still waits for its answer.
    if (record.kind === 'child' && record.stopped === 'cancelled' && existing.replay === undefined && dialect.answerEndsTurn) withdrawQuestions([record.id]);
  }

  // No session is below itself, and none moves to another parent. Taken at its word, an agent that says
  // so would shut the person out of it.
  function canBeChild(id: string, parent: string): boolean {
    const session = sessions.get(id);
    return !familyOf(id).has(parent) && !session?.isOurs && (session?.parent === undefined || session.parent === parent);
  }

  // Version 1 does not say where a message ends. To its reader any state is an end, and this one is told to
  // nobody. A new reader would lose the half letter a terminal's output can stop at.
  function endMessage(session: Session): void {
    session.readUpdate({ sessionUpdate: 'state_update', state: 'idle' });
  }

  function noteChild(parent: Session, record: ChildRecord): void {
    const child = sessionOf(record.id);
    child.parent = parent.id;
    // Only at its end: a parent can repeat `running` in the middle of the child's message.
    if (record.state === 'idle') endMessage(child);
    if (parent.replay !== undefined) {
      // A replay that names a child repeats the child's history as well.
      if (!parent.replay.ended.has(child.id) && child.replay !== parent.replay) {
        child.replay = parent.replay;
        endMessage(child);
      }
      child.fromHistory = { ...child.fromHistory, ...record };
      return;
    }
    const { state, stopped, error, cancel } = record;
    if (cancel !== undefined) child.cancellable = cancel;
    if (state === undefined) return;
    // Version 1 tells a child's state here and nowhere else. One that waits for the person is in the
    // middle of its work, and null takes back what was said.
    const told = state ?? 'unknown';
    child.beforeQuestion = { kind: 'state', state: told === 'needs-you' ? 'running' : told, ...known({ stopped, error }) };
    if (!dialect.answerEndsTurn || !isAsking(child.id)) child.state = told;
  }

  // Says what is known of the children a replay spoke of, once it is over: mostly that nothing is.
  function takeBackHistory(): void {
    for (const child of [...sessions.values()]) {
      const { fromHistory, parent } = child;
      if (fromHistory === undefined || parent === undefined || child.replay !== undefined || sessions.get(parent)?.replay !== undefined) continue;
      child.fromHistory = undefined;
      // The parent's history can end first, and what it said since is no history.
      if (fromHistory.cancel && !child.cancellable) emit(parent, { kind: 'child', id: child.id, cancel: false });
      if (fromHistory.state != null) emit(child.id, { kind: 'state', state: child.state });
    }
  }

  // A resume can start a child's work anew or not at all, so what was said of it before no longer counts.
  function forgetChildren(id: string): void {
    for (const member of familyOf(id)) {
      const child = sessionOf(member);
      if (member === id || child.parent === undefined) continue;
      child.beforeQuestion = UNKNOWN;
      if (child.cancellable) emit(child.parent, { kind: 'child', id: member, cancel: false });
      if (child.state !== 'unknown' && !isAsking(member)) emit(member, child.beforeQuestion);
    }
  }

  const isAsking = (session: string): boolean => [...questions.values()].some((question) => question.session === session);

  // The session and every one below it.
  function familyOf(id: string): Set<string> {
    const family = new Set([id]);
    for (const member of family) for (const session of sessions.values()) if (session.parent === member) family.add(session.id);
    return family;
  }

  // Made at the first word of it: a child session is only ever heard of, never opened. Nothing says yet
  // whether it works.
  function sessionOf(id: string): Session {
    const existing = sessions.get(id);
    if (existing !== undefined) return existing;
    const session: Session = { id, isOurs: false, cancellable: false, state: 'unknown', beforeQuestion: UNKNOWN, readUpdate: recordReader(dialect), options: [], required: undefined, held: [] };
    sessions.set(id, session);
    return session;
  }

  // One of ours, and no agent's child: it works only when it is sent something.
  function ownSession(id: string): Session {
    const session = sessionOf(id);
    if (session.parent !== undefined) throw new Error('This is a subagent, and only the session that started it can direct it');
    session.isOurs = true;
    if (session.state === 'unknown') session.state = 'idle';
    return session;
  }

  const line = messageLine(child, {
    notification: (method, params) => {
      const fields = isRecord(params) ? params : {};
      const session = typeof fields.sessionId === 'string' ? fields.sessionId : null;
      if (method === '$/cancel_request') return withdraw(fields.requestId);
      if (method === 'session/update' && session !== null && isRecord(fields.update)) {
        const record = withoutAhead(sessionOf(session).readUpdate(fields.update));
        const isRefused = record.kind === 'child' && !canBeChild(record.id, session);
        return emit(session, isRefused ? { kind: 'extra', name: String(fields.update.sessionUpdate), data: fields.update } : record, true);
      }
      if (method === 'quota/status_update') return emit(null, quotaRecord(params));
      emit(session, { kind: 'extra', name: method, data: params });
    },
    request: (request) => {
      const fields = isRecord(request.params) ? request.params : {};
      const session = typeof fields.sessionId === 'string' ? fields.sessionId : null;
      if (request.method === 'session/request_permission' && ask(() => askPermission(session, request, fields))) return;
      if (request.method === 'elicitation/create' && fields.mode === 'form' && ask(() => askForm(session, request, fields))) return;
      request.refuse(NOT_SERVED, `This app does not serve ${request.method}`);
      emit(session, { kind: 'extra', name: request.method, data: request.params });
    },
    unreadable: (text) => emit(null, {
      kind: 'notice', severity: 'warning', title: 'The agent sent a line that is no message', description: text.slice(0, SHOWN_OF_A_LINE),
    }),
    ended: (reason) => {
      gone = new Error(`The agent ended (${reason})`);
      for (const question of [...questions.values()]) settle(question, { none: 'cancelled' }, 'agent');
      for (const session of sessions.values()) {
        session.replay = undefined;
        dropHeld(session, gone);
        if (isAtWork(session.state)) emit(session.id, { kind: 'state', state: 'idle', stopped: 'agent-ended', error: reason });
      }
      takeBackHistory();
      emit(null, { kind: 'notice', severity: 'error', title: 'The agent ended', description: reason });
    },
  });

  // False when the request holds no question we can read. It is then refused, like any we do not serve.
  function ask(open: () => Question): boolean {
    let question: Question;
    try {
      question = open();
    } catch {
      return false;
    }
    questions.set(question.id, question);
    // Version 2 says itself that it waits for the person.
    if (dialect.answerEndsTurn && question.session !== null) {
      const session = sessionOf(question.session);
      // What the agent says after its question is a new message, though version 1 does not say so.
      endMessage(session);
      if (session.state !== 'needs-you') session.beforeQuestion = { kind: 'state', state: session.state };
      emit(session.id, { kind: 'state', state: 'needs-you' });
    }
    return true;
  }

  function askPermission(session: string | null, request: IncomingRequest, fields: Record<string, unknown>): Question {
    const permission = dialect.permission(fields);
    const asked = permissionQuestion(permission);
    const call = askedToolCall(permission);
    const id = randomUUID();
    if (call !== undefined) emit(session, call);
    emit(session, { kind: 'question', id, ...asked });
    return { id, session, request, choices: asked.choices.map((choice) => choice.id) };
  }

  function askForm(session: string | null, request: IncomingRequest, { message, requestedSchema }: Record<string, unknown>): Question {
    if (!isRecord(requestedSchema)) throw new Error('A form without fields');
    const id = randomUUID();
    emit(session, { kind: 'question', id, asks: 'form', title: String(message), form: requestedSchema });
    return { id, session, request };
  }

  function settle(question: Question, answer: QuestionAnswer, by: 'person' | 'app' | 'agent'): void {
    questions.delete(question.id);
    question.request.answer(question.choices === undefined ? formOutcome(answer) : permissionOutcome(answer));
    emit(question.session, { kind: 'question', id: question.id, answer, by });
    if (!dialect.answerEndsTurn || gone !== undefined || question.session === null) return;
    const session = sessionOf(question.session);
    if (isAsking(session.id) || session.state !== 'needs-you') return;
    emit(session.id, session.beforeQuestion);
    if (session.beforeQuestion.state === 'idle') deliverHeld(session);
  }

  function withdraw(requestId: unknown): void {
    const question = [...questions.values()].find(({ request }) => request.id === requestId);
    if (question !== undefined) settle(question, { none: 'cancelled' }, 'agent');
  }

  function withdrawQuestions(of: Iterable<string>): void {
    const askers = new Set<string | null>(of);
    for (const question of [...questions.values()]) if (askers.has(question.session)) settle(question, { none: 'cancelled' }, 'app');
  }

  function deliver(session: Session, content: Content[]): Promise<void> {
    const { ahead } = session;
    session.ahead = undefined;
    const prompt: Content[] = ahead === undefined ? content : [{ type: 'text', text: ahead }, ...content];
    const params = { sessionId: session.id, prompt: prompt.map(blockOf) };
    // A refused message may be in no conversation, so the next one carries it again.
    const putBack = (): void => { session.ahead ??= ahead; };
    if (!dialect.answerEndsTurn) {
      return line.request('session/prompt', params, () => undefined, (refusal) => {
        putBack();
        throw refusal;
      });
    }
    endMessage(session);
    // Version 1 repeats no message of ours, and says neither that a turn began nor that it ended.
    emit(session.id, { kind: 'message', id: randomUUID(), who: 'person', content });
    emit(session.id, { kind: 'state', state: 'running' });
    // It fails only when the agent ended, and `ended` has told that.
    line.request('session/prompt', params, (answer) => {
      // Version 1 leaves a prompt the model refused out of the conversation.
      if (isRecord(answer) && answer.stopReason === 'refusal') putBack();
      endTurn(session, answer);
    }, (refusal) => {
      putBack();
      endTurn(session, { stopReason: 'error' }, refusal.message);
    }).catch(() => undefined);
    return Promise.resolve();
  }

  function deliverHeld(session: Session): void {
    const next = session.held.shift();
    if (next === undefined) return;
    emit(session.id, { kind: 'held', id: next.id, isGone: true });
    deliver(session, next.content).then(next.taken, next.reject);
  }

  function dropHeld(session: Session, error: Error): void {
    for (const { reject } of session.held.splice(0)) reject(new HeldMessageLost(error.message, { cause: error }));
  }

  function endTurn(session: Session, answer: unknown, error?: string): void {
    // Closed before the agent answered: `close` has told its end.
    if (sessions.get(session.id) !== session) return;
    const { stopReason, usage } = isRecord(answer) ? answer : {};
    emit(session.id, session.readUpdate({
      sessionUpdate: 'state_update', state: 'idle', stopReason: typeof stopReason === 'string' ? stopReason : undefined,
      usage: isRecord(usage) ? usage : undefined, error: error === undefined ? undefined : { message: error },
    }));
    deliverHeld(session);
  }

  // A session without an option it has to have is none to work in: one left in "auto" asks no permission.
  async function setUp(session: Session, answer: Record<string, unknown>, request: SessionRequest): Promise<void> {
    session.required = request.options;
    try {
      await applyAnswer(session, answer, request);
    } catch (error) {
      await close(session.id).catch(() => undefined);
      throw error;
    }
  }

  // What the agent answered to a start or a resume, and then the options that have to be otherwise.
  async function applyAnswer(session: Session, answer: Record<string, unknown>, request: SessionRequest): Promise<void> {
    if (Array.isArray(answer.availableCommands)) {
      emit(session.id, session.readUpdate({ sessionUpdate: 'available_commands_update', availableCommands: answer.availableCommands }));
    }
    // Version 1's older way to say the mode. Kept, and not offered: no agent we have tried needs it.
    if (answer.configOptions == null && answer.modes != null) emit(session.id, { kind: 'extra', name: 'modes', data: answer.modes });
    await setOptions(session, readOptions(session, answer), wantedOptions(request));
  }

  async function setOptions(session: Session, before: SessionOption[], wanted: WantedOption[]): Promise<SessionOption[]> {
    let options = before;
    for (const each of wanted) {
      const { name, value } = each;
      const id = wantedIn(options, each)?.id;
      if (id === undefined) throw new Error(`The agent has no option "${name}", which had to be "${value}"`);
      if (isSet(options, each)) continue;
      const change = { sessionId: session.id, configId: id, ...dialect.optionValue(value) };
      options = await line.request('session/set_config_option', change, (changed) => readOptions(session, isRecord(changed) ? changed : {}));
    }
    // Only now: setting one option can change another.
    for (const each of wanted) {
      if (!isSet(options, each)) throw new Error(`The agent did not set its option "${each.name}" to "${each.value}"`);
    }
    return options;
  }

  function readOptions(session: Session, { configOptions }: Record<string, unknown>): SessionOption[] {
    const details = session.readUpdate({ sessionUpdate: 'config_option_update', configOptions: configOptions ?? [] });
    emit(session.id, details);
    return session.options;
  }

  async function close(id: string): Promise<void> {
    const session = ownSession(id);
    dropHeld(session, new Error('The session was closed'));
    // A child can work on after its parent's turn. Read before the questions go, as one that asks works.
    const unfinished = [...familyOf(id)].filter((member) => sessionOf(member).state !== 'idle');
    withdrawQuestions(familyOf(id));
    const isStopped = (member: string): boolean => abilities.close || member === id || sessionOf(member).cancellable;
    if (abilities.close) {
      await line.request('session/close', { sessionId: id }, () => undefined, (refusal) => {
        if (refusal.code !== SESSION_NOT_FOUND) throw refusal;
      });
    } else if (unfinished.length > 0) {
      for (const member of new Set([id, ...unfinished])) if (isStopped(member)) line.notify('session/cancel', { sessionId: member });
    }
    for (const member of familyOf(id)) {
      const stopped = isStopped(member);
      if (isAtWork(sessionOf(member).state)) emit(member, stopped ? { kind: 'state', state: 'idle', stopped: 'cancelled' } : UNKNOWN);
      // One we could not stop can still be heard of, and is still a child.
      if (stopped || sessionOf(member).state === 'idle') sessions.delete(member);
    }
  }

  const setupParams = ({ folder, tools = [], meta, instructions }: SessionRequest): Record<string, unknown> => ({
    cwd: folder, mcpServers: dialect.tools(tools), ...(meta && { _meta: meta }),
    // `append` keeps the agent's own instructions, and is the mode every agent that takes any has.
    ...(instructions && abilities.instructions && { systemPrompt: { mode: 'append', content: [{ type: 'text', text: instructions }] } satisfies kit2.SystemPrompt }),
  });

  function aheadOf({ instructions, background }: SessionRequest): string | undefined {
    const told = [abilities.instructions ? undefined : instructions, background].filter(Boolean).join('\n\n');
    return told === '' ? undefined : told + AHEAD_ENDS;
  }

  async function greet(): Promise<{ identity: string; abilities: AgentAbilities }> {
    // Both versions' fields in one request: an agent of version 1 reads its own, and answers 1. Sent
    // version 2's alone, it would think we can show no form (agents-decision-2).
    const elicitation = { form: {} };
    // An agent sends some things only to who says it knows them, so what records.ts reads is named here.
    const capabilities: kit2.ClientCapabilities = { elicitation, session: { rewind: {} } };
    const clientCapabilities: kit1.ClientCapabilities = {
      elicitation, plan: {}, subagents: {}, session: { configOptions: { boolean: {} }, cursors: {}, notices: {}, rewind: {} },
    };
    const greeting = { protocolVersion: 2, info: app, capabilities, clientInfo: app, clientCapabilities };
    let timer: NodeJS.Timeout | undefined;
    const tooLate = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`The agent did not say which version it speaks in ${patienceMs / 1000} s`)), patienceMs);
    });
    try {
      return await Promise.race([tooLate, line.request('initialize', greeting, (answer) => {
        const spoken = [version1, version2].find(({ version }) => isRecord(answer) && answer.protocolVersion === version);
        if (spoken === undefined || !isRecord(answer)) throw new Error('The agent speaks no version of ACP this app knows');
        dialect = spoken;
        const named = spoken.identity(answer);
        return { identity: isRecord(named) ? `${named.name} ${named.version}` : 'unnamed', abilities: spoken.abilities(answer) };
      })]);
    } finally {
      clearTimeout(timer);
    }
  }

  const { identity, abilities } = await greet();

  return {
    version: dialect.version,
    identity,
    abilities,
    signedIn: async () => (abilities.signInState ? line.request('auth/status', {}, signedInOf, () => null) : null),
    limits: async () => (abilities.quota ? line.request('quota/status', {}, limitsOf, () => []) : []),
    open: async (request) => {
      const { session, answer } = await line.request('session/new', setupParams(request), (opened) => {
        if (!isRecord(opened) || typeof opened.sessionId !== 'string') throw new Error('The agent started a session and did not say which');
        return { session: ownSession(opened.sessionId), answer: opened };
      });
      session.ahead = aheadOf(request);
      await setUp(session, answer, request);
      return session.id;
    },
    resume: async (id, request) => {
      if (!abilities.resume) throw new Error('This agent cannot go on with an earlier session');
      if (resuming.has(id)) throw new Error('This session is already being resumed');
      const wasOpen = sessions.get(id)?.isOurs === true;
      const session = ownSession(id);
      forgetChildren(id);
      const replay: Replay = { ended: new Set(), spokenTo: new Set() };
      if (abilities.replay) {
        session.replay = replay;
        endMessage(session);
      }
      const { method, params } = dialect.resume(abilities.replay);
      resuming.add(id);
      const answer = await line.request(method, { sessionId: id, ...params, ...setupParams(request) }, (resumed) => {
        // Version 2 has marked the end of the history by now. In version 1 this answer is the mark.
        for (const replayed of [...sessions.values()]) if (replayed.replay === replay) emit(replayed.id, { kind: 'history-end' }, true);
        // It can have been stopped before its first message arrived. An agent that repeats no history cannot
        // say, and is told again: twice does no harm, and never does.
        session.ahead = replay.spokenTo.has(id) ? undefined : aheadOf(request);
        return isRecord(resumed) ? resumed : {};
      }, (refusal) => {
        const family = familyOf(id);
        for (const member of family) {
          const replayed = sessionOf(member);
          if (replayed.replay === undefined) continue;
          replayed.replay = undefined;
          endMessage(replayed);
        }
        // One that was open stays open, with its questions and the messages it holds. Of any other, what
        // came after the history goes too.
        if (!wasOpen) {
          dropHeld(session, refusal);
          withdrawQuestions(family);
        }
        forgetChildren(id);
        takeBackHistory();
        if (!wasOpen) {
          if (isAtWork(session.state)) emit(id, UNKNOWN);
          for (const member of family) sessions.delete(member);
        }
        throw refusal;
      }).finally(() => resuming.delete(id));
      await setUp(session, answer, request);
    },
    send: async (id, content) => {
      if (gone !== undefined) throw gone;
      const session = ownSession(id);
      if (abilities.messageDuringTurn || !isAtWork(session.state)) return deliver(session, content);
      const message = randomUUID();
      emit(id, { kind: 'held', id: message, content });
      return new Promise((taken, reject) => { session.held.push({ id: message, content, taken, reject }); });
    },
    withdraw: (id, message) => {
      const { held } = ownSession(id);
      const at = held.findIndex((each) => each.id === message);
      if (at === -1) throw new Error('The agent has already read that message');
      emit(id, { kind: 'held', id: message, isGone: true });
      held.splice(at, 1)[0].taken();
    },
    choose: async (id, choice) => {
      const session = ownSession(id);
      const refusal = await setOptions(session, session.options, wantedOptions(choice)).then(() => null, (error: unknown) => error);
      // Also after a refusal: the agent can have changed something all the same.
      const options = await setOptions(session, session.options, wantedOptions({ options: session.required })).catch(async (error: unknown) => {
        await close(id).catch(() => undefined);
        throw new SessionLost('The session was closed, as the change took away an option it has to have', { cause: error });
      });
      if (refusal !== null) throw refusal as Error;
      return { model: settingOf(options, 'model')?.value ?? null, effort: settingOf(options, 'effort')?.value ?? null };
    },
    cancel: (id) => {
      const session = sessions.get(id);
      if (session?.parent !== undefined && !session.cancellable) throw new Error('This subagent cannot be stopped on its own. Stop the session that started it');
      line.notify('session/cancel', { sessionId: id });
      // Version 1 leaves its open questions to us. Version 2 takes back those it no longer needs. A child
      // may go on, and then so do its questions.
      if (dialect.answerEndsTurn) withdrawQuestions([id]);
    },
    answer: (id, answer, by) => {
      const question = questions.get(id);
      if (question === undefined) throw new Error('This question is no longer open');
      const refusal = answerRefusal(answer, question.choices);
      if (refusal !== null) throw new Error(refusal);
      settle(question, answer, by);
    },
    close,
  };
}

// A word this app does not know says nothing, as the protocol asks.
function signedInOf(answer: unknown): boolean | null {
  const state = isRecord(answer) ? answer.state : undefined;
  if (state === 'unauthenticated') return false;
  return state === 'authenticated' || state === 'not_required' ? true : null;
}

function limitsOf(answer: unknown): AccountLimit[] {
  const record = quotaRecord(answer);
  return record.kind === 'quota' ? record.limits : [];
}

type WantedOption = { by: 'id' | 'category'; name: string; value: string | boolean };

// The effort last: which efforts there are depends on the model.
function wantedOptions({ options = {}, model = null, effort = null }: Pick<SessionRequest, 'options' | 'model' | 'effort'>): WantedOption[] {
  return [
    ...Object.entries(options).map(([name, value]) => ({ by: 'id' as const, name, value })),
    ...(model === null ? [] : [{ by: 'category' as const, name: SETTING_CATEGORIES.model, value: model }]),
    ...(effort === null ? [] : [{ by: 'category' as const, name: SETTING_CATEGORIES.effort, value: effort }]),
  ];
}

const wantedIn = (options: SessionOption[], { by, name }: WantedOption): SessionOption | undefined => options.find((option) => option[by] === name);

function isSet(options: SessionOption[], wanted: WantedOption): boolean {
  const option = wantedIn(options, wanted);
  return option !== undefined && 'value' in option && option.value === wanted.value;
}

// Why the answer is none to its question, or null. `choices` is a permission's; a form has none. To a permission `declined` is no answer: the protocol only
// has "cancelled" for it, which stops the turn. A no to the one call is a choice that rejects.
export function answerRefusal(answer: QuestionAnswer, choices: string[] | undefined): string | null {
  const fits = choices === undefined ? !('choice' in answer)
    : 'choice' in answer ? choices.includes(answer.choice) : 'none' in answer && answer.none === 'cancelled';
  return fits ? null : 'That is no answer to this question';
}

function permissionOutcome(answer: QuestionAnswer): unknown {
  return { outcome: 'choice' in answer ? { outcome: 'selected', optionId: answer.choice } : { outcome: 'cancelled' } };
}

function formOutcome(answer: QuestionAnswer): unknown {
  if ('values' in answer) return { action: 'accept', content: answer.values };
  return { action: 'none' in answer && answer.none === 'declined' ? 'decline' : 'cancel' };
}
