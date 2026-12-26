import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { failureText } from '../../shared/errors/failure';
import { isAtWork, type AgentEvent, type Content, type Question, type QuestionAnswer, type SessionState } from '../../shared/agents/agent-record';
import type { ClosedReason } from '../../shared/agents/session-line';
import { answerRefusal, connectAgent, HeldMessageLost, SessionLost, type AgentConnection } from '../agents/acp/agent-connection';
import { agentOffer, notSignedIn, signInRefusal, type OfferAnswer } from '../agents/profiles/agent-offer';
import { instructionText } from '../agents/instructions/instruction-parts';
import type { Asked } from '../door/person-asked';
import { workingFolder } from '../sandbox/sandbox-request';
import { keepNotice, type Notice } from './kept-notices';
import { isTimeToLook } from './look-time';
import { answerAgain, answerFor, answerText } from './permission-level';
import { NOT_RUNNING, type AgentAsk, type AgentStart, type FromRunner, type RunnerAnswer, type RunnerCall, type ToRunner } from './runner-protocol';
import { createSpool, headerOf, spoolFile, type Spool } from './spool';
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
const [YES, NO] = ['yes', 'no'];
const isYes = (answer: QuestionAnswer): boolean => 'choice' in answer && answer.choice === YES;
// The ids of the app's own questions begin with it.
const OWN = 'app-';
const GOES_ON = 'This chat goes on from an earlier one. The agent gets a summary of it with your first message, and can read the whole conversation.';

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
  // Each with what takes the answer.
  asked: Map<string, (isYes: boolean) => void>;
  // The agent is stopped after its turn: a file closed to it is open to it now.
  isStale?: boolean;
  // While it opens its session: starts its time for that again, or stops it while a question is open.
  timeOpening?: () => void;
  // Why it is being stopped. Nothing it says from then on is written: it would tell the stop as an answer
  // or an end of the agent's own.
  closing?: ClosedReason;
  // The looks at what the agent changed, one after the other. `isLookDue`: the last of them has not begun,
  // so it will see what happens now as well.
  looks: Promise<void>;
  isLookDue: boolean;
  // Settled once the agent is gone and the app has been told.
  over?: Promise<void>;
};

type RunnerPorts = {
  folder: string;
  start: StartAgent;
  // Why this machine holds no agent in the sandbox, or null when it does.
  machineRefusal(): Promise<string | null>;
  app: { name: string; version: string };
  // Nothing is left to run and nobody is there: the process exits.
  idle(): void;
  // Ends what an agent without a sandbox left running.
  stopScope(unit: string): Promise<void>;
  finishLimitMs?: number;
  openLimitMs?: number;
};

export function runnerServer({ folder, start: startAgent, machineRefusal, app, idle, stopScope, finishLimitMs = FINISH_LIMIT_MS, openLimitMs = OPEN_LIMIT_MS }: RunnerPorts) {
  const sessions = new Map<string, Held>();
  // Sessions whose agent is on its way up, which are in no list yet.
  let starting = 0;
  // Agents asked what they have, until they are gone.
  const asking = new Set<StartedAgent>();
  let send: ((message: FromRunner) => void) | null = null;
  let isTold = false;
  let limit: NodeJS.Timeout | undefined;
  const isLeaving = (): boolean => send === null || isTold;

  // One that opens its session is busy only with an answer to hand over: a message comes after the start,
  // and the app that would send it has gone.
  const isBusy = ({ state, sending, session, start }: Held): boolean =>
    isAtWork(state) || sending > 0 || (session === undefined && start.resume?.answered !== undefined);

  // Called whenever something ended or the app went: stops what has no reason to go on, and what must not.
  function settle(): void {
    const leaving = isLeaving();
    // Nobody is there for its answer.
    if (leaving) for (const { process: child } of asking) child.kill('SIGKILL');
    for (const held of sessions.values()) {
      if (!leaving && !held.isStale) continue;
      if (leaving && held.questions.size > 0) close(held, 'question');
      else if (!isBusy(held)) close(held, held.asked.size > 0 ? 'question' : 'finished');
    }
    if (leaving && sessions.size === 0 && starting === 0 && asking.size === 0) idle();
  }

  function leave(): void {
    limit ??= setTimeout(() => { for (const held of sessions.values()) close(held, held.asked.size > 0 ? 'question' : 'time-limit'); }, finishLimitMs);
    settle();
  }

  // On the disk first, and only then told: an app that hears of it finds it there.
  function write(held: Held, entry: Parameters<Spool['append']>[0]): boolean {
    try {
      held.spool.append(entry);
    } catch {
      // A full disk. Going on would lose what the agent does next without a word. With no last line in its
      // spool, the app tells the session as interrupted.
      if (held.closing === undefined) {
        held.closing = 'stopped';
        void stop(held.process);
      }
      return false;
    }
    send?.({ type: 'grew', session: held.start.session });
    return true;
  }

  // Looks for what the agent changed that would run outside the sandbox. What is found goes into the
  // session, also with no app there: it reads that when it is back.
  function look(held: Held): Promise<void> {
    if (held.isLookDue) return held.looks;
    held.isLookDue = true;
    held.looks = held.looks.then(() => {
      held.isLookDue = false;
      const session = held.session ?? held.start.resume?.session ?? null;
      return held.process.look?.(({ title, description }) => write(held, { kind: 'event', session, record: { kind: 'notice', severity: 'warning', title, description, by: 'app' } }));
    });
    return held.looks;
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
    for (const notice of (await held.process.door?.close()) ?? []) {
      write(held, { kind: 'event', session: held.session ?? null, record: { kind: 'notice', severity: 'warning', ...notice } });
    }
    // The last one: nothing the agent left in the background is there any more to change anything. After the
    // door has put closed files back, or what it is about to undo would be told as well.
    await look(held);
    held.process.release?.();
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
    const isDue = isTimeToLook(record, held.state, isOwn);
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
      held.timeOpening?.();
    }
    // One that is stopped now gets its last look once it is gone (whenEnded), with the closed files put back.
    if (isDue && !(held.isStale && !isBusy(held))) void look(held);
    if (record.kind === 'state' && (isLeaving() || held.isStale)) queueMicrotask(settle);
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

  // A question of the app's own, in the agent's session.
  function askPerson(held: Held, { title, description, command, yes }: Asked): Promise<boolean> {
    const id = `${OWN}${randomUUID()}`;
    return new Promise((resolve) => {
      held.asked.set(id, resolve);
      write(held, { kind: 'event', session: held.session ?? null, record: {
        kind: 'question', id, asks: 'permission', title, description, command, folder: workingFolder(held.start.sandbox),
        choices: [{ id: YES, name: yes, effect: 'allow_once' }, { id: NO, name: 'No', effect: 'reject_once' }],
      } });
    });
  }

  // Whether it was one of the app's own questions.
  function answerOwn(held: Held, id: string, answer: QuestionAnswer): boolean {
    const give = held.asked.get(id);
    if (give === undefined) return false;
    const refusal = answerRefusal(answer, [YES, NO]);
    if (refusal !== null) throw new Error(refusal);
    held.asked.delete(id);
    write(held, { kind: 'event', session: held.session ?? null, record: { kind: 'question', id, answer, by: 'person' } });
    give(isYes(answer));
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
      started.release?.();
      throw error;
    }
    const held: Held = { start, spool, process: started, state: 'unknown', sending: 0, questions: new Map(), asked: new Map(), looks: Promise.resolve(), isLookDue: false };
    sessions.set(start.session, held);
    held.over = whenEnded(held);
    const answered = start.resume?.answered;
    started.door?.attach({
      ask: (question) => askPerson(held, question),
      tell(text) {
        if (held.closing === undefined && held.session !== undefined) say(held, [{ type: 'text', text }]);
      },
      stopAfterTurn() {
        held.isStale = true;
        settle();
      },
      ...(answered?.question.asks === 'permission' && answered.question.id.startsWith(OWN) && {
        answered: { question: { yes: '', description: '', command: '', ...answered.question }, isYes: isYes(answered.answer) },
      }),
    });
    // Its first line says whose it is: from here on the app knows the session, and can stop it.
    send?.({ type: 'grew', session: start.session });
    try {
      const connection = await connectAgent(started.process as ChildProcessWithoutNullStreams, { app, listen: (event) => hear(held, event) });
      held.connection = connection;
      // The app may have gone while the agent came up.
      settle();
      const { resume, options, model, effort, meta, background } = start;
      const instructions = instructionText(start.instructions, { ...connection.abilities, sandbox: started.protection.isProtected });
      const request = { folder: workingFolder(start.sandbox), options, model, effort, meta, instructions, background };
      if (resume !== undefined) {
        // No offer was asked before a resume, and an agent can open a session signed out and refuse its first message.
        if (await inTime(held, connection.signedIn()) === false) throw new Error(notSignedIn(start).refused);
        await inTime(held, connection.resume(resume.session, request));
      }
      const session = resume?.session ?? await inTime(held, connection.open(request));
      if (held.closing !== undefined) throw new Error(NOT_RUNNING);
      held.session = session;
      write(held, { kind: 'opened', session, protection: started.protection, abilities: connection.abilities });
      if (background !== undefined && resume === undefined) write(held, { kind: 'event', session, record: { kind: 'notice', severity: 'info', title: GOES_ON } });
      if (resume?.answered === undefined) return;
      const { question, answer } = resume.answered;
      write(held, { kind: 'event', session, record: { kind: 'question', id: question.id, answer, by: 'person' } });
      say(held, [{ type: 'text', text: answerText(resume.answered) }]);
    } catch (error: unknown) {
      if (held.closing === 'stopped') throw new Error('The session was stopped as it started', { cause: error });
      // An agent that does not say whether the person is signed in refuses the session instead.
      const reason = signInRefusal(error, start)?.refused ?? failureText(error);
      close(held, 'could-not-start', reason);
      throw new Error(reason, { cause: error });
    }
  }

  // Says what the agent has as soon as it is known, and stops it after that.
  async function ask(asked: AgentAsk): Promise<OfferAnswer> {
    const started = await startAgent(asked);
    if ('refused' in started) return started;
    asking.add(started);
    // The app may have gone while the agent came up.
    settle();
    const offer = await agentOffer(started.process as ChildProcessWithoutNullStreams, asked, workingFolder(asked.sandbox));
    void endAsked(started).finally(() => {
      asking.delete(started);
      settle();
    });
    return offer;
  }

  // It got no message, and what is in its own folder can still have run a program there: so the same look.
  async function endAsked(started: StartedAgent): Promise<void> {
    const { process: child, ended, look: lookAt, release } = started;
    // What an agent without a sandbox left running can hold them open, and `ended` waits for that.
    const letGo = (): void => { for (const pipe of [child.stdin, child.stdout, child.stderr]) pipe?.destroy(); };
    if (child.exitCode === null && child.signalCode === null) child.once('exit', letGo);
    else letGo();
    await stop(started);
    await ended.catch(() => undefined);
    await lookAt?.(tellApp);
    release?.();
  }

  // On the disk first, as in `write`. On a full one the app that is there is told all the same.
  function tellApp({ title, description }: Notice): boolean {
    const notice = { title, description };
    try {
      keepNotice(folder, notice);
      send?.({ type: 'found' });
      return true;
    } catch {
      send?.({ type: 'found', unkept: notice });
      return send !== null;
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
      if (error instanceof HeldMessageLost || (held.closing !== undefined && held.closing !== 'agent-ended')) return;
      write(held, { kind: 'event', session, record: { kind: 'notice', severity: 'error', title: 'A message did not reach the agent', description: failureText(error) } });
    }).finally(() => {
      held.sending -= 1;
      settle();
    });
  }

  async function perform(call: RunnerCall): Promise<RunnerAnswer | void> {
    if (call.type === 'try-sandbox') return { unprotected: await machineRefusal() };
    if (call.type === 'start' || call.type === 'ask') {
      if (isLeaving()) throw new Error('The runner is finishing and starts nothing new');
      starting += 1;
      return (call.type === 'ask' ? ask(call.ask).then((offer) => ({ offer })) : begin(call.start)).finally(() => { starting -= 1; settle(); });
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
    const { connection, session } = openedOf(held);
    if (call.type === 'cancel') return connection.cancel(session);
    if (call.type === 'withdraw') return connection.withdraw(session, call.message);
    if (call.type === 'choose') {
      const choice = call.option === 'model' ? { model: call.value } : { effort: call.value };
      const now = await connection.choose(session, choice).catch((error: unknown) => {
        if (error instanceof SessionLost) close(held, 'agent-ended', failureText(error));
        throw error;
      });
      write(held, { kind: 'chosen', ...now });
      return;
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
      perform(message).then((answer) => send?.({ type: 'reply', id, ...answer }), (error: unknown) => send?.({ type: 'reply', id, refused: failureText(error) }));
    },
    // Nobody came: the app that started this process went before it could say hello.
    leaveIfAlone(): void {
      if (send === null) settle();
    },
  };
}
