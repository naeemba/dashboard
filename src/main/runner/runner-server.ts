import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { failureText } from '../../shared/errors/failure';
import type { AgentEvent, Content, QuestionAnswer, SessionState } from '../../shared/agents/agent-record';
import { answerRefusal, connectAgent, type AgentConnection } from '../agents/acp/agent-connection';
import { workingFolder } from '../sandbox/sandbox-request';
import { answerAgain, answerFor, answerText } from './permission-level';
import { NOT_RUNNING, type AgentStart, type FromRunner, type Question, type RunnerCall, type ToRunner } from './runner-protocol';
import { createSpool, headerOf, spoolFile, type ClosedReason, type Spool } from './spool';
import type { StartAgent, StartedAgent } from './start-agent';

// The runner's half: the agents, each with its sandbox and its spool, kept working whether or not an app
// is connected (docs/agents/README.md#the-runner). runner-entry.ts is the socket around it.
//
// With no app, or one that said `finish`, the runner is on its way out: a turn runs to its end, an agent
// with none is stopped at once, and so is one that asks what only the person can answer. It exits after
// the last. An app that comes back in time takes over what still runs.

// How long turns may go on after the app went.
const FINISH_LIMIT_MS = 2 * 60 * 60 * 1000;
// How long an agent has to open a session. Long, as one it resumes can have hours to tell again.
const OPEN_LIMIT_MS = 3 * 60 * 1000;
// How long an agent has to go by itself once its input ends, and then once it is told to.
const GO_BY_ITSELF_MS = 2000;
// What an agent left running can hold its output open after it ended (message-line.ts).
const AFTER_EXIT_MS = 1500;
const YES = 'yes';
// The ids of the app's own questions begin with it.
const OWN = 'app-';

type Held = {
  start: AgentStart;
  spool: Spool;
  process: StartedAgent;
  // Known before the session is open: an agent can ask while it opens one.
  connection?: AgentConnection;
  // The agent's own name for the session, once it has opened it.
  session?: string;
  state: SessionState;
  // Messages the agent has not taken yet. One of them can start a turn after this one.
  sending: number;
  questions: Map<string, Question>;
  // The app's own, which only the person answers, and which stop nobody: the agent goes on with other work.
  // Each with what takes the choice.
  asked: Map<string, { question: Question; choose(choice: string): void }>;
  // The agent is started again after its turn: a file closed to it is open to it now.
  isStale?: boolean;
  // While it opens its session: starts its time for that again, or stops it while a question is open.
  timeOpening?: () => void;
  // Why it is being stopped. Nothing it says from then on is written: it would tell the stop as an answer
  // or an end of the agent's own.
  closing?: ClosedReason;
  // Settled once the agent is gone and the app has been told.
  over?: Promise<void>;
};

type RunnerPorts = {
  folder: string;
  start: StartAgent;
  app: { name: string; version: string };
  // Nothing is left to run and nobody is there: the process exits.
  idle(): void;
  // Ends what an agent without a sandbox left running.
  stopScope(unit: string): Promise<void>;
  finishLimitMs?: number;
  openLimitMs?: number;
};

export function runnerServer({ folder, start: startAgent, app, idle, stopScope, finishLimitMs = FINISH_LIMIT_MS, openLimitMs = OPEN_LIMIT_MS }: RunnerPorts) {
  const sessions = new Map<string, Held>();
  // Sessions whose agent is on its way up, which are in no list yet.
  let starting = 0;
  let send: ((message: FromRunner) => void) | null = null;
  let isTold = false;
  let limit: NodeJS.Timeout | undefined;
  const isLeaving = (): boolean => send === null || isTold;

  // One that opens its session is busy only with an answer to hand over: a message comes after the start,
  // and the app that would send it has gone.
  const isBusy = ({ state, sending, session, start }: Held): boolean =>
    state === 'running' || state === 'needs-you' || sending > 0 || (session === undefined && start.resume?.answered !== undefined);

  // Called whenever something ended or the app went: stops what has no reason to go on.
  function settle(): void {
    if (!isLeaving()) return;
    for (const held of sessions.values()) {
      if (held.questions.size > 0) close(held, 'question');
      else if (!isBusy(held)) close(held, held.asked.size > 0 ? 'question' : 'finished');
    }
    if (sessions.size === 0 && starting === 0) idle();
  }

  function leave(): void {
    limit ??= setTimeout(() => { for (const held of sessions.values()) close(held, held.asked.size > 0 ? 'question' : 'time-limit'); }, finishLimitMs);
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
    if (!held.process.protection.isProtected && unit !== null) await stopScope(unit).catch(() => undefined);
    for (const line of held.process.door?.close() ?? []) {
      write(held, { kind: 'event', session: held.session ?? null, record: { kind: 'notice', severity: 'warning', title: 'A file closed to the agent was changed after the update you agreed to, and was put back', description: line } });
    }
    held.spool.close();
    sessions.delete(held.start.session);
    send?.({ type: 'ended', session: held.start.session });
    settle();
  }

  function hear(held: Held, { session, record, replayed }: AgentEvent): void {
    // The records have it from when it was said.
    if (held.closing !== undefined || replayed) return;
    write(held, { kind: 'event', session, record });
    const isOwn = session === (held.session ?? held.start.resume?.session);
    if (record.kind === 'state' && isOwn) {
      // The answer it was stopped for counts in the turn it was given to, and not for the same thing later.
      // One of the app's own names the very commits it is about, so its answer stays until it is asked again.
      if (record.state === 'idle' && held.state !== 'unknown' && held.state !== 'idle' && !held.start.resume?.answered?.question.id.startsWith(OWN)) delete held.start.resume?.answered;
      held.state = record.state;
      if (record.state === 'idle' && held.isStale && held.sending === 0) queueMicrotask(() => close(held, 'finished'));
    }
    if (record.kind === 'question') {
      if ('asks' in record) {
        held.questions.set(record.id, record);
        // The connection takes an answer once it has told the question, which it is doing now.
        queueMicrotask(() => decide(held, record));
      } else held.questions.delete(record.id);
      held.timeOpening?.();
    }
    if (record.kind === 'state' && isLeaving()) queueMicrotask(settle);
  }

  function decide(held: Held, question: Question): void {
    const { connection } = held;
    if (held.closing !== undefined || connection === undefined || !held.questions.has(question.id)) return;
    const { resume, level } = held.start;
    const again = resume?.answered === undefined ? null : answerAgain(resume.answered, question);
    if (again !== null && resume !== undefined) delete resume.answered;
    const choice = again ?? answerFor(level, held.process.protection.isProtected, question);
    if (choice !== null) return connection.answer(question.id, { choice }, again === null ? 'app' : 'person');
    if (isLeaving()) close(held, 'question');
  }

  // A question of the app's own, in the agent's session. The answer the agent was stopped at counts here too.
  async function askPerson(held: Held, { title, description, command }: { title: string; description: string; command: string }): Promise<boolean> {
    const question: Question = {
      kind: 'question', id: `${OWN}${randomUUID()}`, asks: 'permission', title, description, command, folder: workingFolder(held.start.sandbox),
      choices: [{ id: YES, name: 'Yes, change them', effect: 'allow_once' }, { id: 'no', name: 'No', effect: 'reject_once' }],
    };
    const { resume } = held.start;
    const again = resume?.answered === undefined ? null : answerAgain(resume.answered, question);
    if (again !== null && resume !== undefined) {
      delete resume.answered;
      return again === YES;
    }
    return new Promise((resolve) => {
      held.asked.set(question.id, { question, choose: (choice) => resolve(choice === YES) });
      write(held, { kind: 'event', session: held.session ?? null, record: question });
    });
  }

  // Whether it was one of the app's own questions.
  function answerOwn(held: Held, id: string, answer: QuestionAnswer): boolean {
    const own = held.asked.get(id);
    if (own === undefined) return false;
    const refusal = answerRefusal(answer, own.question.asks === 'permission' ? own.question.choices.map((choice) => choice.id) : undefined);
    if (refusal !== null) throw new Error(refusal);
    held.asked.delete(id);
    write(held, { kind: 'event', session: held.session ?? null, record: { kind: 'question', id, answer, by: 'person' } });
    own.choose('choice' in answer ? answer.choice : 'no');
    return true;
  }

  // What the person takes over a question asked meanwhile does not count: the time starts again after it.
  async function inTime<Answer>(held: Held, opening: Promise<Answer>): Promise<Answer> {
    let timer: NodeJS.Timeout | undefined;
    const tooLate = new Promise<never>((_, reject) => {
      held.timeOpening = () => {
        clearTimeout(timer);
        if (held.questions.size === 0) timer = setTimeout(() => reject(new Error(`The agent did not open the session in ${openLimitMs / 1000} s`)), openLimitMs);
      };
      held.timeOpening();
    });
    return Promise.race([opening, tooLate]).finally(() => {
      clearTimeout(timer);
      delete held.timeOpening;
    });
  }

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
    const held: Held = { start, spool, process: started, state: 'unknown', sending: 0, questions: new Map(), asked: new Map() };
    sessions.set(start.session, held);
    held.over = whenEnded(held);
    started.door?.attach({
      ask: (question) => askPerson(held, question),
      tell(text) {
        if (held.closing === undefined && held.session !== undefined) say(held, [{ type: 'text', text }]);
      },
      restart() {
        held.isStale = true;
        if (!isBusy(held)) close(held, 'finished');
      },
    });
    // Its first line says whose it is: from here on the app knows the session, and can stop it.
    send?.({ type: 'grew', session: start.session });
    try {
      const connection = await connectAgent(started.process as ChildProcessWithoutNullStreams, { app, listen: (event) => hear(held, event) });
      held.connection = connection;
      // The app may have gone while the agent came up.
      settle();
      const { resume, options, model, effort, meta } = start;
      const request = { folder: workingFolder(start.sandbox), options, model, effort, meta };
      if (resume !== undefined) await inTime(held, connection.resume(resume.session, request));
      const session = resume?.session ?? await inTime(held, connection.open(request));
      if (held.closing !== undefined) throw new Error(NOT_RUNNING);
      held.session = session;
      write(held, { kind: 'opened', session, protection: started.protection });
      if (resume?.answered === undefined) return;
      const { question, answer } = resume.answered;
      write(held, { kind: 'event', session, record: { kind: 'question', id: question.id, answer, by: 'person' } });
      say(held, [{ type: 'text', text: answerText(resume.answered) }]);
    } catch (error: unknown) {
      if (held.closing === 'stopped') throw new Error('The session was stopped as it started', { cause: error });
      close(held, 'could-not-start', failureText(error));
      throw error;
    }
  }

  function openedOf({ connection, session, closing }: Held): { connection: AgentConnection; session: string } {
    if (closing !== undefined) throw new Error(NOT_RUNNING);
    if (connection === undefined || session === undefined) throw new Error('This session is still starting');
    return { connection, session };
  }

  // Not waited for: an agent that takes no message during a turn takes this one after it, maybe hours
  // later. One it never took is said in the session, where the person looks.
  function say(held: Held, content: Content[]): void {
    const { connection, session } = openedOf(held);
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
    const held = sessions.get(call.session);
    if (held === undefined) throw new Error(NOT_RUNNING);
    // Both start the session again once its agent is gone, and `ended` tells the app that it is
    // (runner-client.ts).
    if (held.closing !== undefined && (call.type === 'send' || call.type === 'answer')) await held.over;
    if (call.type === 'send') return say(held, call.content);
    if (call.type === 'stop') return close(held, 'stopped');
    if (call.type === 'answer') {
      if (held.closing !== undefined || held.connection === undefined) throw new Error(NOT_RUNNING);
      if (answerOwn(held, call.question, call.answer)) return;
      return held.connection.answer(call.question, call.answer, 'person');
    }
    if (call.type === 'cancel') {
      const { connection, session } = openedOf(held);
      return connection.cancel(session);
    }
    // From an app of a later build.
    throw new Error('This runner does not know what it was asked');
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
