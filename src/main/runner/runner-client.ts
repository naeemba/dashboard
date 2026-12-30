import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import type net from 'node:net';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import type { Content, QuestionAnswer, SessionSetting } from '../../shared/agents/agent-record';
import { failureText } from '../../shared/errors/failure';
import type { OfferAnswer } from '../agents/profiles/agent-offer';
import { orMissing } from '../app/missing-file';
import { attempt, greet, reachHost, type LaunchFailure } from '../panes/host-socket';
import { line } from '../panes/pane-host-protocol';
import { removeClosedPathsLeftBehind } from '../sandbox/closed-paths';
import { putBackLinksLeftBehind, type Found } from '../sandbox/settings-links';
import { endDeadHostAt, hostPidFile, recordedPid } from '../workers/dead-host';
import type { AgentStore, SpoolPlace } from './agent-store';
import { takeNotices } from './kept-notices';
import { isRunnerSocket, NOT_RUNNING, type AgentAsk, type AgentStart, type FromRunner, type RunnerAnswer, type RunnerCall, type ToRunner } from './runner-protocol';
import { spoolFile, spoolFolder } from './spool';

// The app's half of the runner: finds the ones that run, starts its own build's when there is work for
// one, and copies what their agents say from the spools into the records. The spool is the only way in:
// over the socket a runner says no more than that a file grew, so an app that was away reads the same
// thing as one that was there.

export type AgentRunners = {
  // Settled once every runner found has said what it holds, and the records have what was said meanwhile.
  ready: Promise<void>;
  // Resolves when the agent has opened the session, and the records say so.
  start(start: AgentStart): Promise<void>;
  // What an agent says it has, with no session.
  ask(ask: AgentAsk): Promise<OfferAnswer>;
  // Why this machine holds no agent in the sandbox, or null when it does.
  machineRefusal(): Promise<string | null>;
  // Whether an agent has the session now, one that is being stopped included.
  holds(session: string): boolean;
  // The records have all that a session nobody holds or starts said, so it can start again. Throws when
  // they cannot.
  catchUp(session: string): Promise<void>;
  // Both throw SessionEnded for a session that was being stopped, once its agent is gone.
  send(session: string, content: Content[]): Promise<void>;
  cancel(session: string): Promise<void>;
  answer(session: string, question: string, answer: QuestionAnswer): Promise<void>;
  // Takes back a message that waits for the turn to end.
  withdraw(session: string, message: string): Promise<void>;
  choose(session: string, option: SessionSetting, value: string): Promise<void>;
  // One on its way up is stopped as soon as a runner has it. Throws SessionEnded when none does.
  stop(session: string): Promise<void>;
  // For a quit: every agent stopped now, and settled once they are gone. What a question found from here
  // on is told at the next launch.
  stopAll(): Promise<void>;
  // The app lets go: turns run to their end without it.
  leave(): void;
};

// Nothing was done with the call, and the session can be started again.
export class SessionEnded extends Error {
  constructor() {
    super(NOT_RUNNING);
    this.name = 'SessionEnded';
  }
}

type Runner = {
  isOwn: boolean;
  sessions: Set<string>;
  send(message: ToRunner): void;
  call(call: RunnerCall): Promise<RunnerAnswer>;
  end(): void;
  gone: Promise<void>;
};

// A process just killed still answers to its number for a moment, and until it is gone its group is left
// alone (dead-host.ts).
async function endedWithIts(socketPath: string): Promise<void> {
  for (let tried = 0; tried < 40; tried += 1) {
    endDeadHostAt(socketPath);
    if (recordedPid(hostPidFile(socketPath)) === null) return;
    await pause(50);
  }
}

// Too short to see on a screen, and a few chunks of an answer long.
const COPY_PAUSE_MS = 50;
// A silent one takes seconds to give up on, and every command waits for this.
const BUSY_LIMIT_MS = 2000;
const BUSY_PAUSE_MS = 100;
// Longer than an agent is given to go by itself (runner-server.ts).
const STOP_WAIT_MS = 10_000;
// A known reason already says what is wrong with the shell or its `node`. A path too long for a socket only
// shows as a runner that ended with 1, a reason that names the socket: any other is not about it.
function noRunner(socketPath: string, why?: string): string {
  const failed = `No runner started (${why ?? 'nothing answered'}), so no agent can.`;
  if (why !== undefined && !why.includes(socketPath)) return failed;
  return `${failed} It needs ${why === undefined ? `\`node\` on the PATH of your login shell (${process.env.SHELL ?? '$SHELL is not set'}), and ` : ''}a socket at ${socketPath}, a path of about 100 letters at most.`;
}
const NOT_ON_WINDOWS = 'Agents over ACP do not run on Windows yet';
const RUNNER_ENDED = 'The runner ended';
const RUNS_ALREADY = 'This session is running already';
const NOT_COPIED = 'What this session said last is not in the records yet, so it cannot go on. The log of the app says why.';

export function agentRunners({ folder, socket: ownSocket, launch, store, warn, tell }: {
  folder: string;
  // This build's, or null where there is no runner (runnerSocket).
  socket: string | null;
  launch(socket: string): LaunchFailure;
  store: AgentStore;
  warn(message: string): void;
  // Something the person has to know, and no session tells.
  tell(found: Found): void;
}): AgentRunners {
  const runners = new Set<Runner>();
  const places = new Map<string, SpoolPlace>();
  let hasLeft = false;
  let isStoppingAll = false;

  // Copied once for the many lines of a burst: each copy is a file read and a transaction on the
  // app's main thread.
  const waiting = new Set<string>();
  function grew(session: string): void {
    if (waiting.size === 0) setTimeout(() => {
      const sessions = [...waiting];
      waiting.clear();
      sessions.forEach(copy);
    }, COPY_PAUSE_MS);
    waiting.add(session);
  }

  // False when the records do not have what the file holds, which then stays.
  function copy(session: string): boolean {
    if (hasLeft) return false;
    try {
      const place = store.copy(spoolFile(folder, session), places.get(session));
      if (place !== undefined) places.set(session, place);
      return true;
    } catch (error: unknown) {
      warn(`What an agent said was not copied into the records: ${failureText(error)}`);
      return false;
    }
  }

  // The last copy of a spool nobody writes in any more, and the end of it. False when it has to stay.
  function finish(session: string): boolean {
    if (hasLeft) return false;
    waiting.delete(session);
    const isWhole = copy(session);
    places.delete(session);
    if (!isWhole) return false;
    try {
      // Before the file goes: a power cut could keep the delete and lose the copy (records-decision-1).
      store.flush();
    } catch (error: unknown) {
      warn(`What an agent said is not safely on the disk, so its spool was kept: ${failureText(error)}`);
      return false;
    }
    rmSync(spoolFile(folder, session), { force: true });
    return true;
  }

  const heldSessions = (): string[] => [...runners].flatMap(({ sessions }) => [...sessions]);
  const holding = (session: string): Runner | undefined => [...runners].find(({ sessions }) => sessions.has(session));

  function tellInterrupted(): void {
    if (hasLeft) return;
    try {
      store.interruptOthers(heldSessions());
    } catch (error: unknown) {
      warn(`An agent that ended was not marked as interrupted: ${failureText(error)}`);
    }
  }

  // A runner that was killed looked at nothing its agents did last.
  async function putBackLinks(): Promise<void> {
    if (hasLeft) return;
    try {
      await putBackLinksLeftBehind(folder, tell);
    } catch (error: unknown) {
      warn(`The links to settings that a killed runner left were not looked at: ${failureText(error)}`);
    }
  }

  function tellKept(): void {
    // Everything is stopped only to quit, and the window can be gone before the person has read it: the
    // next launch tells it.
    if (hasLeft || isStoppingAll) return;
    try {
      takeNotices(folder, tell);
    } catch (error: unknown) {
      warn(`What an agent changed as it was asked what it has was not told: ${failureText(error)}`);
    }
  }

  // The runners that went and whose spools are not finished yet.
  const goings = new Set<Promise<void>>();

  async function join(socketPath: string, socket: net.Socket): Promise<Runner | null> {
    const calls = new Map<number, { call: RunnerCall; resolve(answer: RunnerAnswer): void; reject(error: Error): void }>();
    let lastCall = 0;
    let isGone: () => void = () => undefined;
    const send = (message: ToRunner): void => { socket.write(line(message)); };
    const runner: Runner = {
      isOwn: socketPath === ownSocket, sessions: new Set(), send,
      call: (call) => new Promise((resolve, reject) => {
        const id = (lastCall += 1);
        calls.set(id, { call, resolve, reject });
        send({ ...call, id });
      }),
      end: () => socket.end(),
      gone: new Promise((resolve) => { isGone = resolve; }),
    };
    const isTaken = await greet<FromRunner>(socket, {
      taken(message) {
        if (message.type !== 'runner') return false;
        message.sessions.forEach((session) => runner.sessions.add(session));
        runners.add(runner);
        return true;
      },
      heard(message) {
        if (message.type === 'grew') {
          runner.sessions.add(message.session);
          starting.get(message.session)?.resolve();
          grew(message.session);
        } else if (message.type === 'ended') {
          runner.sessions.delete(message.session);
          finish(message.session);
          tellInterrupted();
          // It waited for this: the runner answers any other at once.
          for (const [id, { call, reject }] of calls) {
            if ((call.type !== 'send' && call.type !== 'answer') || call.session !== message.session) continue;
            calls.delete(id);
            reject(new SessionEnded());
          }
        } else if (message.type === 'found') {
          if (message.unkept !== undefined) tell(message.unkept);
          tellKept();
        } else if (message.type === 'reply') {
          const pending = calls.get(message.id);
          calls.delete(message.id);
          if (message.refused === undefined) pending?.resolve(message);
          else pending?.reject(new Error(message.refused));
        }
      },
      closed() {
        runners.delete(runner);
        for (const pending of calls.values()) pending.reject(new Error(RUNNER_ENDED));
        // Killed, or done and gone before its last word was read. What it left running ends first.
        const going = endedWithIts(socketPath).then(async () => {
          runner.sessions.forEach(finish);
          tellInterrupted();
          tellKept();
          await putBackLinks();
          goings.delete(going);
          isGone();
        });
        goings.add(going);
      },
    });
    if (!isTaken) return null;
    // Of another build: it brings its turns to an end, and starts nothing.
    if (!runner.isOwn) send({ type: 'finish' });
    runner.sessions.forEach(copy);
    return runner;
  }

  // The runner on the socket, or why there is none: nothing answers there, or what does took no app. An app
  // that just went can still count as connected, so that one is asked again for a while.
  async function reached(socketPath: string): Promise<Runner | 'none' | 'not-taken'> {
    for (const start = Date.now(); Date.now() - start < BUSY_LIMIT_MS;) {
      const socket = await attempt(socketPath);
      if (socket === null) return 'none';
      const runner = await join(socketPath, socket);
      if (runner !== null) return runner;
      await pause(BUSY_PAUSE_MS);
    }
    return 'not-taken';
  }

  // What ran while no app was there: the runners that still do, then the spools of those that do not.
  async function takeUp(): Promise<void> {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const sockets = readdirSync(folder).filter(isRunnerSocket).map((name) => path.join(folder, name));
    const found = await Promise.all(sockets.map(async (socketPath) => {
      const runner = await reached(socketPath);
      if (runner === 'none') {
        await endedWithIts(socketPath);
        rmSync(socketPath, { force: true });
      }
      return runner;
    }));
    tellKept();
    // One of the spools is that runner's, and nothing says which.
    if (found.includes('not-taken')) throw new Error('a runner is there and did not answer');
    const held = heldSessions();
    const spools = (orMissing(() => readdirSync(spoolFolder(folder))) ?? []).flatMap((name) => /^(.+)\.jsonl$/.exec(name)?.[1] ?? []);
    for (const session of spools) if (!held.includes(session)) finish(session);
    tellInterrupted();
    await putBackLinks();
    removeClosedPathsLeftBehind(folder);
  }

  // One try for the starts that ask at once. A runner on its way out can close as it is reached, and the
  // next try starts another.
  let reaching: Promise<Runner> | null = null;
  async function reach(): Promise<Runner> {
    if (ownSocket === null) throw new Error(NOT_ON_WINDOWS);
    for (let tried = 0; tried < 3; tried += 1) {
      const running = [...runners].find(({ isOwn }) => isOwn);
      if (running !== undefined) return running;
      const socket = await reachHost(ownSocket, launch);
      if (socket !== null && 'notStarted' in socket) throw new Error(noRunner(ownSocket, socket.notStarted));
      const runner = socket === null ? null : await join(ownSocket, socket);
      if (runner !== null) return runner;
      await pause(BUSY_PAUSE_MS);
    }
    throw new Error(noRunner(ownSocket));
  }
  async function ownRunner(): Promise<Runner> {
    await ready;
    reaching ??= reach().finally(() => { reaching = null; });
    return reaching;
  }

  // From the call to the runner's answer. Its spool is there before the runner has said whose it is, and
  // looks like one left behind. Each settles once a runner has the session, or the start is over.
  const starting = new Map<string, PromiseWithResolvers<void>>();

  // Set when a spool here may be one that a runner still writes in.
  let isUnsure = false;
  const ready = takeUp().catch((error: unknown) => {
    isUnsure = true;
    warn(`The agents that ran while the app was closed were not looked up: ${failureText(error)}`);
  });

  async function callFor(session: string, call: RunnerCall): Promise<void> {
    await ready;
    const runner = holding(session);
    if (runner === undefined) throw new SessionEnded();
    await runner.call(call);
  }

  return {
    ready,
    async start(start) {
      const { session } = start;
      if (starting.has(session)) throw new Error(RUNS_ALREADY);
      const held = Promise.withResolvers<void>();
      starting.set(session, held);
      try {
        const runner = await ownRunner();
        if (holding(session) !== undefined) throw new Error(RUNS_ALREADY);
        await runner.call({ type: 'start', start });
        copy(session);
      } finally {
        starting.delete(session);
        held.resolve();
      }
    },
    async ask(ask) {
      const { offer } = await (await ownRunner()).call({ type: 'ask', ask });
      if (offer === undefined) throw new Error('The runner did not say what the agent has');
      return offer;
    },
    async machineRefusal() {
      const { unprotected } = await (await ownRunner()).call({ type: 'try-sandbox' });
      if (unprotected === undefined) throw new Error('The runner did not say whether the sandbox works');
      return unprotected;
    },
    holds: (session) => holding(session) !== undefined,
    async catchUp(session) {
      await ready;
      await Promise.all(goings);
      if (starting.has(session) || holding(session) !== undefined) return;
      // The id can be anybody's word, and it names the file that is copied and then deleted: only one in the
      // folder itself. One whose first copy failed has no project in the records to check the caller by, so
      // it is left for the next launch.
      if (orMissing(() => readdirSync(spoolFolder(folder)))?.includes(`${session}.jsonl`) !== true) return;
      if (store.session(session) === undefined || isUnsure || !finish(session)) throw new Error(NOT_COPIED);
    },
    send: (session, content) => callFor(session, { type: 'send', session, content }),
    cancel: (session) => callFor(session, { type: 'cancel', session }),
    answer: (session, question, answer) => callFor(session, { type: 'answer', session, question, answer }),
    withdraw: (session, message) => callFor(session, { type: 'withdraw', session, message }),
    choose: (session, option, value) => callFor(session, { type: 'choose', session, option, value }),
    async stop(session) {
      await starting.get(session)?.promise;
      return callFor(session, { type: 'stop', session });
    },
    async stopAll() {
      isStoppingAll = true;
      const gone = Promise.all([...runners].map((runner) => {
        runner.send({ type: 'stop-all' });
        return runner.gone;
      }));
      // A quit waits on this. A runner that hangs is told again by its socket closing.
      await Promise.race([gone, new Promise((resolve) => { setTimeout(resolve, STOP_WAIT_MS).unref(); })]);
    },
    leave() {
      hasLeft = true;
      for (const runner of runners) runner.end();
    },
  };
}
