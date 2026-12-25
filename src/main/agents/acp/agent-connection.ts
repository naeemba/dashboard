import { randomUUID } from 'node:crypto';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { AgentAbilities, AgentEvent, AgentRecord, ChildRecord, Content, QuestionAnswer, SessionOption, SessionState } from '../../../shared/agents/agent-record';
import { isRecord } from '../../../shared/app/is-record';
import type { AcpDialect, ToolProgram } from './dialect';
import { messageLine, type IncomingRequest } from './message-line';
import { askedToolCall, blockOf, permissionQuestion, quotaRecord, recordReader } from './records';
import { version1 } from './version-1';
import { version2 } from './version-2';

// The one door to an agent, whatever it is and whichever version of ACP it speaks: calls go in, and
// everything it says comes out as AgentEvent. The caller starts the process, so that it can put a
// sandbox round it, and stops it.

type SessionRequest = {
  folder: string;
  tools?: ToolProgram[];
  // What the session's own options have to be, by id: a recipe's, such as the mode, or a chosen model.
  // A session that cannot have one is refused.
  options?: Record<string, string | boolean>;
  // Passed to the agent under ACP's `_meta`.
  meta?: Record<string, unknown>;
};

export type AgentConnection = {
  version: 1 | 2;
  // The agent's own name and version, for the log. What it can do is in `abilities`.
  identity: string;
  abilities: AgentAbilities;
  open(request: SessionRequest): Promise<string>;
  // With the `replay` ability the kept conversation comes first, up to `history-end`.
  resume(session: string, request: SessionRequest): Promise<void>;
  // Resolves when the agent took the message in. Without the `messageDuringTurn` ability a message sent
  // in a turn is held until the turn ends; to send it at once, cancel the turn.
  send(session: string, content: Content[]): Promise<void>;
  cancel(session: string): void;
  answer(question: string, answer: QuestionAnswer, by: 'person' | 'app'): void;
  close(session: string): Promise<void>;
};

type ConnectOptions = {
  // How the app names itself to the agent.
  app: { name: string; version: string };
  listen(event: AgentEvent): void;
  // How long the agent has to say which version it speaks. Long, as a first start may download it.
  patienceMs?: number;
};

type Session = {
  id: string;
  // The session that named this one as its child.
  parent?: string;
  state: SessionState;
  // What it goes back to once its open questions are answered. Work left in the background can ask one
  // when no turn runs, and nothing would say `idle` after that.
  stateBeforeQuestion: SessionState;
  // Set while a resume repeats its history: its own, or its parent's.
  replay?: Replay;
  readUpdate(update: Record<string, unknown>): AgentRecord;
  // Messages for after the turn, for an agent that takes none during it.
  held: { content: Content[]; taken(): void; reject(error: Error): void }[];
};
// One resume, shared by its session and that one's children. A child can be named again after its history
// ended, as its parent repeats its state.
type Replay = { ended: Set<string> };
type Question = { id: string; session: string | null; request: IncomingRequest; choices?: string[] };

const PATIENCE_MS = 60_000;
const NOT_SERVED = -32601;
const SESSION_NOT_FOUND = -32002;
const SHOWN_OF_A_LINE = 300;

export async function connectAgent(child: ChildProcessWithoutNullStreams, { app, listen, patienceMs = PATIENCE_MS }: ConnectOptions): Promise<AgentConnection> {
  const sessions = new Map<string, Session>();
  const questions = new Map<string, Question>();
  let order = 0;
  let dialect: AcpDialect = version2;
  let gone: Error | undefined;

  function emit(session: string | null, record: AgentRecord): void {
    const known = session === null ? undefined : sessions.get(session);
    if (known !== undefined && record.kind === 'state') known.state = record.state;
    const child = known !== undefined && record.kind === 'child' ? childOf(known, record) : undefined;
    listen({ order: ++order, time: new Date().toISOString(), session, replayed: known?.replay !== undefined, record });
    if (known !== undefined && record.kind === 'history-end') {
      known.replay?.ended.add(known.id);
      known.replay = undefined;
    }
    if (child?.state === 'idle') deliverHeld(child);
  }

  function childOf(parent: Session, { id, state }: ChildRecord): Session {
    const child = sessionOf(id);
    child.parent = parent.id;
    // A replay that names a child repeats the child's history as well.
    if (parent.replay !== undefined && !parent.replay.ended.has(id)) child.replay = parent.replay;
    if (state === undefined) return child;
    // Version 1 tells a child's state here and nowhere else. One that waits for the person is in the
    // middle of its work, and null takes back what was said.
    const told = state ?? 'unknown';
    child.stateBeforeQuestion = told === 'needs-you' ? 'running' : told;
    if (!dialect.answerEndsTurn || !isAsking(id)) child.state = told;
    return child;
  }

  const isAsking = (session: string): boolean => [...questions.values()].some((question) => question.session === session);

  // The session and every one below it. A set, as an agent could name two sessions as each other's child.
  function familyOf(id: string): Set<string> {
    const family = new Set([id]);
    for (const member of family) for (const session of sessions.values()) if (session.parent === member) family.add(session.id);
    return family;
  }

  // Made at the first word of it: a child session is only ever heard of, never opened.
  function sessionOf(id: string): Session {
    const known = sessions.get(id);
    if (known !== undefined) return known;
    const session: Session = { id, state: 'idle', stateBeforeQuestion: 'idle', readUpdate: recordReader(dialect), held: [] };
    sessions.set(id, session);
    return session;
  }

  const line = messageLine(child, {
    notification: (method, params) => {
      const fields = isRecord(params) ? params : {};
      const session = typeof fields.sessionId === 'string' ? fields.sessionId : null;
      if (method === '$/cancel_request') return withdraw(fields.requestId);
      if (method === 'session/update' && session !== null && isRecord(fields.update)) {
        return emit(session, sessionOf(session).readUpdate(fields.update));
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
        for (const { reject } of session.held.splice(0)) reject(gone);
        if (session.state !== 'idle') emit(session.id, { kind: 'state', state: 'idle', stopped: 'agent-ended', error: reason });
      }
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
      if (session.state !== 'needs-you') session.stateBeforeQuestion = session.state;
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
    emit(session.id, { kind: 'state', state: session.stateBeforeQuestion });
    if (session.stateBeforeQuestion === 'idle') deliverHeld(session);
  }

  function withdraw(requestId: unknown): void {
    const question = [...questions.values()].find(({ request }) => request.id === requestId);
    if (question !== undefined) settle(question, { none: 'cancelled' }, 'agent');
  }

  // A child's questions go with its parent's turn: the agent waits for those as well.
  function withdrawAll(id: string): void {
    const family = familyOf(id);
    for (const question of [...questions.values()]) if (question.session !== null && family.has(question.session)) settle(question, { none: 'cancelled' }, 'app');
  }

  function deliver(session: Session, content: Content[]): Promise<void> {
    const params = { sessionId: session.id, prompt: content.map(blockOf) };
    if (!dialect.answerEndsTurn) return line.request('session/prompt', params, () => undefined);
    session.readUpdate = recordReader(dialect);
    // Version 1 repeats no message of ours, and says neither that a turn began nor that it ended.
    emit(session.id, { kind: 'message', id: randomUUID(), who: 'person', content });
    emit(session.id, { kind: 'state', state: 'running' });
    // It fails only when the agent ended, and `ended` has told that.
    line.request('session/prompt', params, (answer) => endTurn(session, answer), (refusal) => {
      endTurn(session, { stopReason: 'error' }, refusal.message);
    }).catch(() => undefined);
    return Promise.resolve();
  }

  function deliverHeld(session: Session): void {
    const next = session.held.shift();
    if (next !== undefined) deliver(session, next.content).then(next.taken, next.reject);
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
  async function setUp(session: Session, answer: Record<string, unknown>, wanted?: Record<string, string | boolean>): Promise<void> {
    try {
      await applyAnswer(session, answer, wanted);
    } catch (error) {
      await close(session.id).catch(() => undefined);
      throw error;
    }
  }

  // What the agent answered to a start or a resume, and then the options that have to be otherwise.
  async function applyAnswer(session: Session, answer: Record<string, unknown>, wanted: Record<string, string | boolean> = {}): Promise<void> {
    if (Array.isArray(answer.availableCommands)) {
      emit(session.id, session.readUpdate({ sessionUpdate: 'available_commands_update', availableCommands: answer.availableCommands }));
    }
    // Version 1's older way to say the mode. Kept, and not offered: no agent we have tried needs it.
    if (answer.configOptions == null && answer.modes != null) emit(session.id, { kind: 'extra', name: 'modes', data: answer.modes });
    let options = readOptions(session, answer);
    for (const [id, value] of Object.entries(wanted)) {
      if (!options.some((option) => option.id === id)) throw new Error(`The agent has no option "${id}", which had to be "${value}"`);
      if (isSetTo(options, id, value)) continue;
      const change = { sessionId: session.id, configId: id, ...dialect.optionValue(value) };
      options = await line.request('session/set_config_option', change, (changed) => readOptions(session, isRecord(changed) ? changed : {}));
    }
    // Only now: setting one option can change another.
    for (const [id, value] of Object.entries(wanted)) {
      if (!isSetTo(options, id, value)) throw new Error(`The agent did not set its option "${id}" to "${value}"`);
    }
  }

  function readOptions(session: Session, { configOptions }: Record<string, unknown>): SessionOption[] {
    const details = session.readUpdate({ sessionUpdate: 'config_option_update', configOptions: configOptions ?? [] });
    emit(session.id, details);
    return details.kind === 'details' ? details.options ?? [] : [];
  }

  async function close(id: string): Promise<void> {
    const session = sessionOf(id);
    for (const member of familyOf(id)) for (const { reject } of sessionOf(member).held.splice(0)) reject(new Error('The session was closed'));
    withdrawAll(id);
    if (abilities.close) {
      await line.request('session/close', { sessionId: id }, () => undefined, (refusal) => {
        if (refusal.code !== SESSION_NOT_FOUND) throw refusal;
      });
    } else if (session.state !== 'idle') {
      line.notify('session/cancel', { sessionId: id });
    }
    for (const member of familyOf(id)) {
      if (sessionOf(member).state !== 'idle') emit(member, { kind: 'state', state: 'idle', stopped: 'cancelled' });
      sessions.delete(member);
    }
  }

  const setupParams = ({ folder, tools = [], meta }: SessionRequest): Record<string, unknown> =>
    ({ cwd: folder, mcpServers: dialect.tools(tools), ...(meta && { _meta: meta }) });

  async function greet(): Promise<{ identity: string; abilities: AgentAbilities }> {
    // Both versions' fields in one request: an agent of version 1 reads its own, and answers 1. Sent
    // version 2's alone, it would think we can show no form (agents-decision-2).
    const elicitation = { form: {} };
    const greeting = {
      protocolVersion: 2, info: app, capabilities: { elicitation, session: { rewind: {} } },
      clientInfo: app, clientCapabilities: { elicitation, session: { cursors: {}, rewind: {} } },
    };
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
    open: async (request) => {
      const { session, answer } = await line.request('session/new', setupParams(request), (opened) => {
        if (!isRecord(opened) || typeof opened.sessionId !== 'string') throw new Error('The agent started a session and did not say which');
        return { session: sessionOf(opened.sessionId), answer: opened };
      });
      await setUp(session, answer, request.options);
      return session.id;
    },
    resume: async (id, request) => {
      if (!abilities.resume) throw new Error('This agent cannot go on with an earlier session');
      const session = sessionOf(id);
      const replay: Replay = { ended: new Set() };
      if (abilities.replay) session.replay = replay;
      const { method, params } = dialect.resume(abilities.replay);
      const answer = await line.request(method, { sessionId: id, ...params, ...setupParams(request) }, (resumed) => {
        // Version 2 has marked the end of the history by now. In version 1 this answer is the mark.
        for (const replayed of [...sessions.values()]) if (replayed.replay === replay) emit(replayed.id, { kind: 'history-end' });
        return isRecord(resumed) ? resumed : {};
      }, (refusal) => {
        sessions.delete(id);
        throw refusal;
      });
      await setUp(session, answer, request.options);
    },
    send: async (id, content) => {
      if (gone !== undefined) throw gone;
      const session = sessionOf(id);
      if (abilities.messageDuringTurn || session.state === 'idle') return deliver(session, content);
      return new Promise((taken, reject) => { session.held.push({ content, taken, reject }); });
    },
    cancel: (id) => {
      line.notify('session/cancel', { sessionId: id });
      // Version 1 leaves its open questions to us. Version 2 takes back those it no longer needs.
      if (dialect.answerEndsTurn) withdrawAll(id);
    },
    answer: (id, answer, by) => {
      const question = questions.get(id);
      if (question === undefined) throw new Error('This question is no longer open');
      const { choices } = question;
      if (!fits(answer, choices)) throw new Error('That is no answer to this question');
      settle(question, answer, by);
    },
    close,
  };
}

const isSetTo = (options: SessionOption[], id: string, value: string | boolean): boolean =>
  options.some((option) => option.id === id && 'value' in option && option.value === value);

// `choices` is a permission's; a form has none. To a permission `declined` is no answer: the protocol only
// has "cancelled" for it, which stops the turn. A no to the one call is a choice that rejects.
function fits(answer: QuestionAnswer, choices: string[] | undefined): boolean {
  if (choices === undefined) return !('choice' in answer);
  return 'choice' in answer ? choices.includes(answer.choice) : 'none' in answer && answer.none === 'cancelled';
}

function permissionOutcome(answer: QuestionAnswer): unknown {
  return { outcome: 'choice' in answer ? { outcome: 'selected', optionId: answer.choice } : { outcome: 'cancelled' } };
}

function formOutcome(answer: QuestionAnswer): unknown {
  if ('values' in answer) return { action: 'accept', content: answer.values };
  return { action: 'none' in answer && answer.none === 'declined' ? 'decline' : 'cancel' };
}
