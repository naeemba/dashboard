import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { failureText } from '../../shared/errors/failure';
import type { AgentEvent, Content, SessionState } from '../../shared/agents/agent-record';
import { connectAgent, type AgentConnection } from '../agents/acp/agent-connection';
import { workingFolder } from '../sandbox/sandbox-request';
import { answerAgain, answerFor, answerText } from './permission-level';
import type { AgentStart, FromRunner, Question, RunnerCall, ToRunner } from './runner-protocol';
import { createSpool, headerOf, spoolFile, type ClosedReason, type Spool } from './spool';
import type { StartAgent, StartedAgent } from './start-agent';

// The runner's half: the agents, each with its sandbox and its spool, kept working whether or not an app
// is connected (docs/agents/README.md#the-runner). runner-entry.ts is the socket around it.
//
// With no app, or one that said `finish`, the runner is on its way out: a turn runs to its end, an agent
// with none is stopped at once, and so is one that asks what only the person can answer. It exits after
// the last. An app that comes back in time takes over what still runs.

// How long turns may go on after the app went.
export const FINISH_LIMIT_MS = 2 * 60 * 60 * 1000;
// How long an agent has to go by itself once its input ends, and then once it is told to.
const GO_BY_ITSELF_MS = 2000;
// What an agent left running can hold its output open after it ended (message-line.ts).
const AFTER_EXIT_MS = 1500;

type Held = {
  start: AgentStart;
  spool: Spool;
  process: StartedAgent;
  isProtected: boolean;
  // Set once the agent has opened the session.
  agent?: { connection: AgentConnection; session: string };
  state: SessionState;
  // Messages the agent has not taken yet. One of them can start a turn after this one.
  sending: number;
  questions: Map<string, Question>;
  // Why it is being stopped. Nothing it says from then on is written: it would tell the stop as an answer
  // or an end of the agent's own.
  closing?: ClosedReason;
};

export type RunnerPorts = {
  folder: string;
  start: StartAgent;
  app: { name: string; version: string };
  // Nothing is left to run and nobody is there: the process exits.
  idle(): void;
  // Ends what an agent without a sandbox left running.
  stopScope(unit: string): Promise<void>;
  finishLimitMs?: number;
};

export function runnerServer({ folder, start: startAgent, app, idle, stopScope, finishLimitMs = FINISH_LIMIT_MS }: RunnerPorts) {
  const sessions = new Map<string, Held>();
  // Sessions whose agent is on its way up, which are in no list yet.
  let starting = 0;
  let send: ((message: FromRunner) => void) | null = null;
  let isTold = false;
  let limit: NodeJS.Timeout | undefined;
  const isLeaving = (): boolean => send === null || isTold;

  const isBusy = ({ state, sending }: Held): boolean => state === 'running' || state === 'needs-you' || sending > 0;

  // Called whenever something ended or the app went: stops what has no reason to go on.
  function settle(): void {
    if (!isLeaving()) return;
    for (const held of sessions.values()) {
      if (held.questions.size > 0) close(held, 'question');
      else if (held.agent !== undefined && !isBusy(held)) close(held, 'finished');
    }
    if (sessions.size === 0 && starting === 0) idle();
  }

  function leave(): void {
    limit ??= setTimeout(() => { for (const held of sessions.values()) close(held, 'time-limit'); }, finishLimitMs);
    settle();
  }

  // On the disk first, and only then told: an app that hears of it finds it there.
  function write(held: Held, entry: Parameters<Spool['append']>[0]): void {
    try {
      held.spool.append(entry);
    } catch {
      // A full disk. Going on would lose what the agent does next without a word. With no last line in its
      // spool, the app tells the session as interrupted.
      if (held.closing === undefined) {
        held.closing = 'stopped';
        void stop(held.process);
      }
      return;
    }
    send?.({ type: 'grew', session: held.start.session });
  }

  function close(held: Held, reason: ClosedReason, detail?: string): void {
    if (held.closing !== undefined) return;
    held.closing = reason;
    write(held, { kind: 'closed', reason, ...(detail !== undefined && { detail }) });
    void stop(held.process);
  }

  // Its input ended, which ends an agent that listens; then told, then killed. In the sandbox the last two
  // take everything the agent started with it.
  async function stop({ process: child, ended }: StartedAgent): Promise<void> {
    const isOver = (): Promise<boolean> => Promise.race([ended.then(() => true, () => true), new Promise<boolean>((resolve) => { setTimeout(() => resolve(false), GO_BY_ITSELF_MS).unref(); })]);
    child.stdin?.end();
    for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
      if (await isOver()) return;
      child.kill(signal);
    }
  }

  // Once the agent is gone and its sandbox with it, whoever ended it.
  async function whenEnded(held: Held): Promise<void> {
    const { process: child, ended } = held.process;
    const exited = new Promise<void>((resolve) => { child.once('exit', () => setTimeout(resolve, AFTER_EXIT_MS)); });
    const cleaned = ended.catch((error: unknown) => ({ code: child.exitCode, signal: child.signalCode, reason: failureText(error) }));
    const end = await Promise.race([cleaned, exited.then(() => ({ code: child.exitCode, signal: child.signalCode, reason: undefined }))]);
    const detail = end.reason ?? (end.signal === null ? `exit code ${end.code}` : end.signal);
    if (held.closing === undefined) {
      held.closing = 'agent-ended';
      write(held, { kind: 'closed', reason: 'agent-ended', detail });
    }
    // The sandbox takes all of its own with it.
    const { unit } = held.start.scope;
    if (!held.isProtected && unit !== null) await stopScope(unit).catch(() => undefined);
    held.spool.close();
    sessions.delete(held.start.session);
    send?.({ type: 'ended', session: held.start.session });
    settle();
  }

  function hear(held: Held, { session, record, replayed }: AgentEvent): void {
    // The records have it from when it was said.
    if (held.closing !== undefined || replayed) return;
    write(held, { kind: 'event', session, record });
    const isOwn = session === (held.agent?.session ?? held.start.resume?.session);
    if (record.kind === 'state' && isOwn) {
      // The answer it was stopped for counts in the turn it was given to, and not for the same thing later.
      if (record.state === 'idle' && held.state !== 'unknown' && held.state !== 'idle') delete held.start.resume?.answered;
      held.state = record.state;
    }
    if (record.kind === 'question') {
      if ('asks' in record) {
        held.questions.set(record.id, record);
        // The connection takes an answer once it has told the question, which it is doing now.
        queueMicrotask(() => decide(held, record));
      } else held.questions.delete(record.id);
    }
    if (record.kind === 'state' && isLeaving()) queueMicrotask(settle);
  }

  function decide(held: Held, question: Question): void {
    const connection = connections.get(held);
    if (held.closing !== undefined || connection === undefined || !held.questions.has(question.id)) return;
    const { resume, level } = held.start;
    const again = resume?.answered === undefined ? null : answerAgain(resume.answered, question);
    if (again !== null && resume !== undefined) delete resume.answered;
    const choice = again ?? answerFor(level, held.isProtected, question);
    if (choice !== null) return connection.answer(question.id, { choice }, again === null ? 'app' : 'person');
    if (isLeaving()) close(held, 'question');
  }
  // Known before the session is open: an agent can ask while it opens one.
  const connections = new Map<Held, AgentConnection>();

  async function begin(start: AgentStart): Promise<void> {
    if (sessions.has(start.session)) throw new Error('This session is running already');
    const started = await startAgent(start);
    if ('refused' in started) throw new Error(started.refused);
    let spool: Spool;
    try {
      spool = createSpool(spoolFile(folder, start.session), headerOf(start, workingFolder(start.sandbox)), start.after);
    } catch (error: unknown) {
      await stop(started);
      throw error;
    }
    const held: Held = { start, spool, process: started, isProtected: started.protection.isProtected, state: 'unknown', sending: 0, questions: new Map() };
    sessions.set(start.session, held);
    void whenEnded(held).finally(() => connections.delete(held));
    try {
      const connection = await connectAgent(started.process as ChildProcessWithoutNullStreams, { app, listen: (event) => hear(held, event) });
      connections.set(held, connection);
      const { resume, options, meta } = start;
      const request = { folder: workingFolder(start.sandbox), options, meta };
      if (resume !== undefined) await connection.resume(resume.session, request);
      const session = resume?.session ?? await connection.open(request);
      if (held.closing !== undefined) throw new Error('The session was stopped as it started');
      held.agent = { connection, session };
      write(held, { kind: 'opened', session, protection: started.protection });
      if (resume?.answered === undefined) return;
      const { question, answer } = resume.answered;
      write(held, { kind: 'event', session, record: { kind: 'question', id: question.id, answer, by: 'person' } });
      say(held, [{ type: 'text', text: answerText(resume.answered) }]);
    } catch (error: unknown) {
      close(held, 'could-not-start', failureText(error));
      throw error;
    }
  }

  const heldBy = (session: string): Held & { agent: NonNullable<Held['agent']> } => {
    const held = sessions.get(session);
    if (held?.agent === undefined || held.closing !== undefined) throw new Error('This session is not running');
    return held as Held & { agent: NonNullable<Held['agent']> };
  };

  // Not waited for: an agent that takes no message during a turn takes this one after it, maybe hours
  // later. One it never took is said in the session, where the person looks.
  function say(held: Held, content: Content[]): void {
    const { connection, session } = heldBy(held.start.session).agent;
    held.sending += 1;
    connection.send(session, content).catch((error: unknown) => {
      if (held.closing !== undefined && held.closing !== 'agent-ended') return;
      write(held, { kind: 'event', session, record: { kind: 'notice', severity: 'error', title: 'A message did not reach the agent', description: failureText(error) } });
    }).finally(() => {
      held.sending -= 1;
      settle();
    });
  }

  async function perform(call: RunnerCall): Promise<void> {
    if (call.type === 'start') {
      if (isLeaving()) throw new Error('The runner is finishing and starts nothing new');
      starting += 1;
      return begin(call.start).finally(() => { starting -= 1; settle(); });
    }
    const held = heldBy(call.session);
    const { connection, session } = held.agent;
    if (call.type === 'send') say(held, call.content);
    else if (call.type === 'cancel') connection.cancel(session);
    else if (call.type === 'answer') connection.answer(call.question, call.answer, 'person');
    else close(held, 'stopped');
  }

  return {
    connect(answer: (message: FromRunner) => void): void {
      send = answer;
      // The app that said so has gone. One that wants the same says it again.
      isTold = false;
      clearTimeout(limit);
      limit = undefined;
      answer({ type: 'runner', sessions: [...sessions.keys()] });
    },
    disconnect(): void {
      send = null;
      leave();
    },
    receive(message: ToRunner): void {
      if (message.type === 'hello') return;
      if (message.type === 'finish' || message.type === 'stop-all') {
        isTold = true;
        if (message.type === 'stop-all') for (const held of sessions.values()) close(held, 'stopped');
        return leave();
      }
      const { id } = message;
      perform(message).then(() => send?.({ type: 'reply', id }), (error: unknown) => send?.({ type: 'reply', id, refused: failureText(error) }));
    },
    // Nobody came: the app that started this process went before it could say hello.
    leaveIfAlone(): void {
      if (send === null) settle();
    },
  };
}
