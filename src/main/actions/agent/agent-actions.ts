import type { Refused } from '../../../shared/app/bridge';
import type { QuestionAnswer } from '../../../shared/agents/agent-record';
import { isRecord } from '../../../shared/app/is-record';
import { failureText } from '../../../shared/errors/failure';
import type { AgentPlace } from '../../runner/agent-place';
import type { Launch } from '../../runner/agent-launch';
import type { AgentStore, StoredSession } from '../../runner/agent-store';
import type { AgentRunners } from '../../runner/runner-client';
import type { AnsweredQuestion, PermissionLevel } from '../../runner/runner-protocol';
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
  prepare(agent: string, place: AgentPlace, level: PermissionLevel): Promise<Launch | Refused>;
};

const LEVELS: readonly PermissionLevel[] = ['ask', 'go-ahead', 'read-only'];
const NO_SESSION: Refused = { refused: 'There is no such session' };
const NEVER_OPENED: Refused = { refused: 'Its agent never opened this session, so there is nothing to go on with. Start a new one.' };

const refusal = (error: unknown): Refused => ({ refused: failureText(error) });
const isAnswer = (value: unknown): value is QuestionAnswer =>
  isRecord(value) && (isFilledText(value.choice) || isRecord(value.values) || value.none === 'declined' || value.none === 'cancelled');

type SessionInput = { session: string };
const sessionInput = (raw: Record<string, unknown>): SessionInput | Refused => (isFilledText(raw.session) ? { session: raw.session } : NO_SESSION);

// Starts the agent of a session that is not running, with what it was when it last ran.
async function resume({ runners, store, place, prepare }: AgentPorts, stored: StoredSession, answered?: AnsweredQuestion): Promise<Refused | null> {
  if (stored.agentSession === null) return NEVER_OPENED;
  // Asked again, not kept: the folder may be no worktree of the app's any more.
  const placed = place(stored.folder);
  if (isRefused(placed)) return placed;
  if (placed.role.role !== stored.role || placed.project !== stored.project) return { refused: `${stored.folder} is no longer what it was when this session started` };
  const launch = await prepare(stored.agent, placed, stored.level);
  if (isRefused(launch)) return launch;
  // Read again: the last run may have been copied since.
  const after = store.session(stored.id)?.copied ?? stored.copied;
  await runners.start({ ...launch, session: stored.id, after, resume: { session: stored.agentSession, ...(answered && { answered }) } });
  return null;
}

const agentStart = action('agent.start', {
  words: ['prompt'],
  input(raw): { folder: string; agent: string; level: PermissionLevel; prompt: string } | Refused {
    const { folder, agent = 'claude', level = 'ask', prompt } = raw;
    if (!isFilledText(folder)) return { refused: 'no folder was given' };
    if (!isFilledText(agent)) return { refused: 'no agent was given' };
    if (!isFilledText(prompt)) return { refused: 'no prompt was given' };
    const known = LEVELS.find((each) => each === level);
    return known === undefined ? { refused: `the level is one of ${LEVELS.join(', ')}` } : { folder, agent, level: known, prompt };
  },
  async run({ runners, newId, place, prepare }: AgentPorts, { folder, agent, level, prompt }) {
    const placed = place(folder);
    if (isRefused(placed)) return placed;
    const session = newId();
    try {
      const launch = await prepare(agent, placed, level);
      if (isRefused(launch)) return launch;
      await runners.start({ ...launch, session, after: 0 });
      await runners.send(session, [{ type: 'text', text: prompt }]);
      return { output: session };
    } catch (error: unknown) {
      return refusal(error);
    }
  },
});

const agentSend = action('agent.send', {
  words: ['session', 'text'],
  input: (raw): { session: string; text: string } | Refused =>
    (!isFilledText(raw.session) ? NO_SESSION : !isFilledText(raw.text) ? { refused: 'no message was given' } : { session: raw.session, text: raw.text }),
  async run(ports: AgentPorts, { session, text }) {
    const { runners, store } = ports;
    try {
      await runners.ready;
      if (!runners.holds(session)) {
        const stored = store.session(session);
        const refused = stored === undefined ? NO_SESSION : await resume(ports, stored);
        if (refused !== null) return refused;
      }
      await runners.send(session, [{ type: 'text', text }]);
      return { output: session };
    } catch (error: unknown) {
      return refusal(error);
    }
  },
});

const agentAnswer = action('agent.answer', {
  words: ['session', 'question', 'answer'],
  input: (raw): { session: string; question: string; answer: QuestionAnswer } | Refused =>
    (!isFilledText(raw.session) ? NO_SESSION : !isFilledText(raw.question) ? { refused: 'no question was named' }
      : !isAnswer(raw.answer) ? { refused: 'the answer is a choice, the values of a form, or none' } : { session: raw.session, question: raw.question, answer: raw.answer }),
  async run(ports: AgentPorts, { session, question, answer }) {
    const { runners, store } = ports;
    try {
      await runners.ready;
      if (runners.holds(session)) {
        await runners.answer(session, question, answer);
        return { output: session };
      }
      const stored = store.session(session);
      if (stored === undefined) return NO_SESSION;
      const asked = store.openQuestions(session).find(({ id }) => id === question);
      if (asked === undefined) return { refused: 'This question is not waiting for an answer' };
      return await resume(ports, stored, { question: asked, answer }) ?? { output: session };
    } catch (error: unknown) {
      return refusal(error);
    }
  },
});

// The two that only a running agent takes.
const told = (name: 'agent.cancel' | 'agent.stop', tell: (runners: AgentRunners, session: string) => Promise<void>) => action(name, {
  words: ['session'],
  input: sessionInput,
  run: ({ runners }: AgentPorts, { session }) => tell(runners, session).then(() => ({ output: session }), refusal),
});
const agentCancel = told('agent.cancel', (runners, session) => runners.cancel(session));
const agentStop = told('agent.stop', (runners, session) => runners.stop(session));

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

export const agentActions = (ports: AgentPorts) => ({
  start: bind(agentStart, ports), send: bind(agentSend, ports), answer: bind(agentAnswer, ports),
  cancel: bind(agentCancel, ports), stop: bind(agentStop, ports), list: bind(agentList, ports), read: bind(agentRead, ports),
});
export type AgentActions = ReturnType<typeof agentActions>;
