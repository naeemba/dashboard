import type { Refused } from '../../../shared/app/bridge';
import { isAgentPick, type AgentPick } from '../../../shared/agents/agent-pick';
import type { Content, QuestionAnswer, SessionSetting } from '../../../shared/agents/agent-record';
import { isRecord } from '../../../shared/app/is-record';
import { failureText } from '../../../shared/errors/failure';
import { answerRefusal } from '../../agents/acp/agent-connection';
import type { Profile } from '../../agents/profiles/profile';
import type { StartChoice } from '../../agents/profiles/start-choice';
import { heldTo, mostToGive } from '../../sandbox/looser-switches';
import { FIRST_SWITCHES } from '../../sandbox/sandbox-request';
import { placeOfSession, type AgentPlace } from '../../runner/agent-place';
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
  // The profile a new session gets for the purpose there: the one named for it, or what the rules give.
  choose(place: AgentPlace, purpose: string, named?: string): Promise<StartChoice | Refused>;
  // The same for an agent and a model the person picked on the screen. `before` is the session it goes on from.
  chooseAs(place: AgentPlace, purpose: string, pick: AgentPick, before?: StoredSession): Promise<StartChoice | Refused>;
  // Saves what the new session is told of the one it goes on from, for `prepare` to find.
  carry(session: string, before: StoredSession): void;
  prepare(session: string, setup: AgentSetup, place: AgentPlace): Promise<Launch | Refused>;
};

// A message, and whatever starts an agent again, goes in turn per session: two that come together would
// both start it.
//
// `unanswered` is what was said and has no answer yet: a stop marks what it finds there, which must not
// start the agent after it.
type Said = { session: string; isStopped: boolean };
type Turns = { inTurn: ReturnType<typeof oneAtATime>; unanswered: Set<Said> };

type Answer = { output: string } | Refused;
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
async function stopped({ runners, store }: AgentPorts, session: string): Promise<StoredSession | undefined> {
  await runners.catchUp(session);
  return store.session(session);
}

// The session, and the number of its last line before this: what comes after it is what the caller asked for.
const following = (session: string, after: number): { output: string } => ({ output: `${session} ${after}` });

// Starts the agent of a session that is not running, with what it was when it last ran.
async function resume({ runners, place, prepare }: AgentPorts, stored: StoredSession, said: Said, answered?: AnsweredQuestion): Promise<Refused | null> {
  if (stored.agentSession === null) return NEVER_OPENED;
  const placed = placeOfSession(stored, place);
  if (isRefused(placed)) return placed;
  const launch = await prepare(stored.id, { ...stored, sandbox: stored.switches }, placed);
  if (isRefused(launch)) return launch;
  if (said.isStopped) return STOPPED_SINCE;
  await runners.start({ ...launch, session: stored.id, after: stored.copied, resume: { session: stored.agentSession, ...(answered && { answered }) } });
  return null;
}

// `isWorker`: a main or another agent started it. `askedBy` is that agent's session.
// `pick`: what the person picked in place of what the rules give. `from`: the session it goes on from.
type NewSession = { folder: string; profile?: string; session: string; isWorker?: true; askedBy?: string; pick?: AgentPick; from?: string };

// A worker of an agent gets nothing its asker does not have, or starting one would be a way out of the
// asker's own sandbox.
const heldToAsker = (profile: Profile, asker: StoredSession): Profile =>
  ({ ...profile, sandbox: { ...profile.sandbox, ...heldTo({ ...FIRST_SWITCHES, ...profile.sandbox }, mostToGive(asker)) } });

// Starts an agent for a new session, and answers why it got the profile it has.
async function begin({ runners, store, place, choose, chooseAs, carry, prepare }: AgentPorts, { folder, profile, session, isWorker, askedBy, pick, from }: NewSession): Promise<string[] | Refused> {
  const placed = place(folder);
  if (isRefused(placed)) return placed;
  const before = from === undefined ? undefined : store.session(from);
  if (from !== undefined && before === undefined) return { refused: 'The chat this one goes on from has no session any more' };
  const purpose = isWorker ? 'worker' : placed.role.role;
  const choice = await (pick === undefined ? choose(placed, purpose, profile) : chooseAs(placed, purpose, pick, before));
  if (isRefused(choice)) return choice;
  const asker = askedBy === undefined ? undefined : store.session(askedBy);
  if (askedBy !== undefined && asker === undefined) return { refused: 'The agent that asked for this worker has no session any more' };
  // The folder was looked at before, and an agent can have changed a link in it since.
  if (asker !== undefined && asker.role !== 'manager' && asker.project !== placed.project) return { refused: `${folder} is not in the project of the agent that asked` };
  if (asker?.level === 'read-only') return { refused: 'An agent that only reads starts no worker' };
  const held = asker === undefined ? choice.profile : heldToAsker(choice.profile, asker);
  // One without a worktree of its own is in the checkout of the main agent, and the person's.
  const isGuest = isWorker && placed.role.role !== 'worker';
  if (before !== undefined) carry(session, before);
  const launch = await prepare(session, isGuest ? { ...held, level: 'read-only' } : held, placed);
  if (isRefused(launch)) return launch;
  await runners.start({ ...launch, session, after: 0 });
  return choice.why;
}

// Tells the session's agent something, which is started again for it when it is not running.
const startingIfStopped = (ports: AgentPorts & Turns, session: string, tell: () => Promise<void>): Promise<Answer> =>
  untilAnswered(ports, session, (said) => ports.inTurn(session, async () => {
    try {
      const before = await told(ports, session, tell);
      if (before !== null) return following(session, before);
      const stored = await stopped(ports, session);
      if (stored === undefined) return NO_SESSION;
      const refused = await resume(ports, stored, said);
      if (refused !== null) return refused;
      await tell();
      return following(session, stored.copied);
    } catch (error: unknown) {
      return failed(error);
    }
  }));

const agentStart = action('agent.start', {
  words: ['prompt'],
  input(raw): { folder: string; profile?: string; prompt: string } | Refused {
    const { folder, profile, prompt } = raw;
    if (!isFilledText(folder)) return { refused: 'no folder was given' };
    if (profile !== undefined && !isFilledText(profile)) return { refused: 'no profile was given' };
    if (!isFilledText(prompt)) return { refused: 'no prompt was given' };
    return { folder, profile, prompt };
  },
  async run(ports: AgentPorts, { folder, profile, prompt }) {
    const session = ports.newId();
    try {
      const why = await begin(ports, { folder, profile, session });
      if (isRefused(why)) return why;
      await ports.runners.send(session, [{ type: 'text', text: prompt }]);
      // Why this profile, after the line the command follows: a rule passed over is told at the start.
      return { output: [following(session, 0).output, ...why].join('\n') };
    } catch (error: unknown) {
      return failed(error);
    }
  },
});

// For a screen: the agent is up before anything is said to it, so the screen knows what it can do. The
// caller names the session, to hear of it while it opens.
const agentOpen = action('agent.open', {
  words: ['folder', 'session'],
  input({ folder, session, isWorker, askedBy, pick, from }): NewSession | Refused {
    if (!isFilledText(folder) || !isFilledText(session)) return { refused: 'no folder or no session was given' };
    if (askedBy !== undefined && !isFilledText(askedBy)) return { refused: 'the asking session was not one the app could read' };
    if ((pick !== undefined && !isAgentPick(pick)) || (from !== undefined && !isFilledText(from))) return { refused: 'the agent that was picked was not one the app could read' };
    return { folder, session, ...(pick !== undefined && { pick }), ...(from !== undefined && { from }), ...(isWorker === true && { isWorker }), ...(askedBy !== undefined && { askedBy }) };
  },
  async run(ports: AgentPorts, input) {
    if (ports.store.session(input.session) !== undefined) return { refused: 'There is such a session already' };
    try {
      const why = await begin(ports, input);
      return isRefused(why) ? why : { output: why.join('\n') };
    } catch (error: unknown) {
      return failed(error);
    }
  },
});

const isContent = (value: unknown): value is Content[] => Array.isArray(value) && value.length > 0
  && value.every((part) => isRecord(part) && (part.type === 'text' ? isFilledText(part.text) : part.type === 'image' && isFilledText(part.data) && isFilledText(part.mimeType)));

const agentSend = action('agent.send', {
  words: ['session', 'text'],
  // `content` is a screen's, which can have images.
  input(raw): { session: string; content: Content[] } | Refused {
    if (!isFilledText(raw.session)) return NO_SESSION;
    const content = isFilledText(raw.text) ? [{ type: 'text' as const, text: raw.text }] : raw.content;
    return isContent(content) ? { session: raw.session, content } : { refused: 'no message was given' };
  },
  run: (ports: AgentPorts & Turns, { session, content }) => startingIfStopped(ports, session, () => ports.runners.send(session, content)),
});

const agentChoose = action('agent.choose', {
  words: ['session', 'option', 'value'],
  input: ({ session, option, value }): { session: string; option: SessionSetting; value: string } | Refused =>
    (!isFilledText(session) ? NO_SESSION : (option !== 'model' && option !== 'effort') || !isFilledText(value) ? { refused: 'the choice is a model or an effort' } : { session, option, value }),
  run: (ports: AgentPorts & Turns, { session, option, value }) => startingIfStopped(ports, session, () => ports.runners.choose(session, option, value)),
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

const agentWithdraw = action('agent.withdraw', {
  words: ['session', 'message'],
  input: ({ session, message }): { session: string; message: string } | Refused =>
    (!isFilledText(session) ? NO_SESSION : isFilledText(message) ? { session, message } : { refused: 'no message was named' }),
  run: ({ runners }: AgentPorts & Turns, { session, message }) => runners.withdraw(session, message).then(() => ({ output: session }), failed),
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

// What the session said after line `after`, each as the records keep it (SessionLine), one JSON a line.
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
    start: bind(agentStart, ports), open: bind(agentOpen, ports), send: bind(agentSend, kept), choose: bind(agentChoose, kept), withdraw: bind(agentWithdraw, kept),
    answer: bind(agentAnswer, kept), cancel: bind(agentCancel, kept), stop: bind(agentStop, kept), list: bind(agentList, ports), read: bind(agentRead, ports),
  };
}
export type AgentActions = ReturnType<typeof agentActions>;
