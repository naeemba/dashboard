import type { Refused } from '../../../shared/app/bridge';
import type { QuestionAnswer } from '../../../shared/agents/agent-record';
import { isRecord } from '../../../shared/app/is-record';
import { failureText } from '../../../shared/errors/failure';
import { answerRefusal } from '../../agents/acp/agent-connection';
import type { StartChoice } from '../../agents/profiles/start-choice';
import type { AgentPlace } from '../../runner/agent-place';
import type { AgentSetup, Launch } from '../../runner/agent-launch';
import type { AgentStore, StoredSession } from '../../runner/agent-store';
import { SessionEnded, type AgentRunners } from '../../runner/runner-client';
import type { AnsweredQuestion } from '../../runner/runner-protocol';
import { oneAtATime } from '../../ship/ship';
import { action, bind, isRefused } from '../action';
import { isFilledText } from '../input';

// The sessions of agents over ACP, in the runner (docs/agents/README.md#the-runner). A session whose
// agent is not running is started again by what is said to it: a message, or the answer to the question
// it was stopped at.

type AgentPorts = {
  runners: AgentRunners;
  store: AgentStore;
  newId(): string;
  place(folder: string): AgentPlace | Refused;
  // The profile a new session gets there: the one named for it, or what the rules give the place.
  choose(place: AgentPlace, named?: string): Promise<StartChoice | Refused>;
  prepare(setup: AgentSetup, place: AgentPlace): Promise<Launch | Refused>;
};

// A message, and whatever starts an agent again, goes in turn per session: two that come together would
// both start it.
//
// `unanswered` is what was said and has no answer yet: a stop marks what it finds there, which must not
// start the agent after it.
type Said = { session: string; isStopped: boolean };
type Turns = { inTurn: ReturnType<typeof oneAtATime>; unanswered: Set<Said> };

const NO_SESSION: Refused = { refused: 'There is no such session' };
const STOPPED_SINCE: Refused = { refused: 'The session was stopped after this was sent' };
const NEVER_OPENED: Refused = { refused: 'Its agent never opened this session, so there is nothing to go on with. Start a new one.' };

async function untilAnswered<Answer>({ unanswered }: Turns, session: string, run: (said: Said) => Promise<Answer>): Promise<Answer> {
  const said: Said = { session, isStopped: false };
  unanswered.add(said);
  return run(said).finally(() => unanswered.delete(said));
}

const failed = (error: unknown): Refused => ({ refused: failureText(error) });
const isAnswer = (value: unknown): value is QuestionAnswer =>
  isRecord(value) && (isFilledText(value.choice) || isRecord(value.values) || value.none === 'declined' || value.none === 'cancelled');

type SessionInput = { session: string };
const sessionInput = (raw: Record<string, unknown>): SessionInput | Refused => (isFilledText(raw.session) ? { session: raw.session } : NO_SESSION);

// Says something to the session's agent, and answers the number of its last line before that. Null when it
// has none: one that was being stopped is gone by then.
async function told({ runners, store }: AgentPorts, session: string, tell: () => Promise<void>): Promise<number | null> {
  await runners.ready;
  if (runners.holds(session)) {
    const before = store.session(session)?.copied ?? 0;
    try {
      await tell();
      return before;
    } catch (error: unknown) {
      if (!(error instanceof SessionEnded)) throw error;
    }
  }
  return null;
}

// What the records say of a session whose agent is not running, with the last of what it said.
//
// Only for a session the records know: the id is the caller's word, and it names the file that is copied
// and then deleted.
async function stopped({ runners, store }: AgentPorts, session: string): Promise<StoredSession | undefined> {
  if (store.session(session) === undefined) return undefined;
  await runners.catchUp(session);
  return store.session(session);
}

// The session, and the number of its last line before this: what comes after it is what the caller asked for.
const following = (session: string, after: number): { output: string } => ({ output: `${session} ${after}` });

// Starts the agent of a session that is not running, with what it was when it last ran.
async function resume({ runners, place, prepare }: AgentPorts, stored: StoredSession, said: Said, answered?: AnsweredQuestion): Promise<Refused | null> {
  if (stored.agentSession === null) return NEVER_OPENED;
  // Asked again, not kept: the folder may be no worktree of the app's any more.
  const placed = place(stored.folder);
  if (isRefused(placed)) return placed;
  if (placed.role.role !== stored.role || placed.project !== stored.project) return { refused: `${stored.folder} is no longer what it was when this session started` };
  const launch = await prepare({ ...stored, sandbox: stored.switches }, placed);
  if (isRefused(launch)) return launch;
  if (said.isStopped) return STOPPED_SINCE;
  await runners.start({ ...launch, session: stored.id, after: stored.copied, resume: { session: stored.agentSession, ...(answered && { answered }) } });
  return null;
}

const agentStart = action('agent.start', {
  words: ['prompt'],
  input(raw): { folder: string; profile?: string; prompt: string } | Refused {
    const { folder, profile, prompt } = raw;
    if (!isFilledText(folder)) return { refused: 'no folder was given' };
    if (profile !== undefined && !isFilledText(profile)) return { refused: 'no profile was given' };
    if (!isFilledText(prompt)) return { refused: 'no prompt was given' };
    return { folder, profile, prompt };
  },
  async run({ runners, newId, place, choose, prepare }: AgentPorts, { folder, profile, prompt }) {
    const placed = place(folder);
    if (isRefused(placed)) return placed;
    const session = newId();
    try {
      const choice = await choose(placed, profile);
      if (isRefused(choice)) return choice;
      const launch = await prepare(choice.profile, placed);
      if (isRefused(launch)) return launch;
      await runners.start({ ...launch, session, after: 0 });
      await runners.send(session, [{ type: 'text', text: prompt }]);
      // Why this profile, after the line the command follows: a rule passed over is told at the start.
      return { output: [following(session, 0).output, ...choice.why].join('\n') };
    } catch (error: unknown) {
      return failed(error);
    }
  },
});

const agentSend = action('agent.send', {
  words: ['session', 'text'],
  input: (raw): { session: string; text: string } | Refused =>
    (!isFilledText(raw.session) ? NO_SESSION : !isFilledText(raw.text) ? { refused: 'no message was given' } : { session: raw.session, text: raw.text }),
  async run(ports: AgentPorts & Turns, { session, text }) {
    return untilAnswered(ports, session, (said) => ports.inTurn(session, async () => {
      try {
        const say = (): Promise<void> => ports.runners.send(session, [{ type: 'text', text }]);
        const before = await told(ports, session, say);
        if (before !== null) return following(session, before);
        const stored = await stopped(ports, session);
        if (stored === undefined) return NO_SESSION;
        const refused = await resume(ports, stored, said);
        if (refused !== null) return refused;
        await say();
        return following(session, stored.copied);
      } catch (error: unknown) {
        return failed(error);
      }
    }));
  },
});

const agentAnswer = action('agent.answer', {
  words: ['session', 'question', 'answer'],
  input: (raw): { session: string; question: string; answer: QuestionAnswer } | Refused =>
    (!isFilledText(raw.session) ? NO_SESSION : !isFilledText(raw.question) ? { refused: 'no question was named' }
      : !isAnswer(raw.answer) ? { refused: 'the answer is a choice, the values of a form, or none' } : { session: raw.session, question: raw.question, answer: raw.answer }),
  async run(ports: AgentPorts & Turns, { session, question, answer }) {
    const { runners, store, inTurn } = ports;
    return untilAnswered(ports, session, async (said) => {
      try {
        // Not in turn: a message can be waiting for a session that asks this while it opens.
        const before = await told(ports, session, () => runners.answer(session, question, answer));
        if (before !== null) return following(session, before);
        return await inTurn(session, async () => {
          const stored = await stopped(ports, session);
          if (stored === undefined) return NO_SESSION;
          const asked = store.openQuestions(session).find(({ id }) => id === question);
          if (asked === undefined) return { refused: 'This question is not waiting for an answer' };
          const refusal = answerRefusal(answer, asked.asks === 'permission' ? asked.choices.map(({ id }) => id) : undefined);
          if (refusal !== null) return { refused: refusal };
          return await resume(ports, stored, said, { question: asked, answer }) ?? following(session, stored.copied);
        });
      } catch (error: unknown) {
        return failed(error);
      }
    });
  },
});

// The two that only a running agent takes. A stop also takes what would start one.
const onRunning = (name: 'agent.cancel' | 'agent.stop', tell: (ports: AgentPorts & Turns, session: string) => Promise<void>) => action(name, {
  words: ['session'],
  input: sessionInput,
  run: (ports: AgentPorts & Turns, { session }) => tell(ports, session).then(() => ({ output: session }), failed),
});
const agentCancel = onRunning('agent.cancel', ({ runners }, session) => runners.cancel(session));
const agentStop = onRunning('agent.stop', async ({ runners, unanswered }, session) => {
  const waiting = [...unanswered].filter((said) => said.session === session);
  for (const said of waiting) said.isStopped = true;
  try {
    await runners.stop(session);
  } catch (error: unknown) {
    if (waiting.length === 0 || !(error instanceof SessionEnded)) throw error;
  }
});

const agentList = action('agent.list', {
  words: [],
  input: () => ({}),
  async run({ runners, store }: AgentPorts) {
    await runners.ready;
    return { output: store.sessions().map(({ id, agent, state, reason, folder }) => [id, agent, reason === null ? state : `${state} (${reason})`, folder].join('  ')).join('\n') };
  },
});

// What the session said after line `after`, each as the records keep it (SpoolLine), one JSON a line.
const agentRead = action('agent.read', {
  words: ['session', 'after'],
  input(raw): { session: string; after: number } | Refused {
    const after = Number(raw.after ?? 0);
    if (!isFilledText(raw.session)) return NO_SESSION;
    return Number.isInteger(after) && after >= 0 ? { session: raw.session, after } : { refused: 'after is the number of a line' };
  },
  async run({ runners, store }: AgentPorts, { session, after }) {
    await runners.ready;
    if (store.session(session) === undefined) return NO_SESSION;
    return { output: store.lines(session, after).map((line) => JSON.stringify(line)).join('\n') };
  },
});

export function agentActions(ports: AgentPorts) {
  const kept = { ...ports, inTurn: oneAtATime(), unanswered: new Set<Said>() };
  return {
    start: bind(agentStart, ports), send: bind(agentSend, kept), answer: bind(agentAnswer, kept),
    cancel: bind(agentCancel, kept), stop: bind(agentStop, kept), list: bind(agentList, ports), read: bind(agentRead, ports),
  };
}
export type AgentActions = ReturnType<typeof agentActions>;
