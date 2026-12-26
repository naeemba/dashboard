import path from 'node:path';
import type { Content, Question, QuestionAnswer, SessionSetting } from '../../shared/agents/agent-record';
import type { AgentToSignIn, OfferAnswer, OfferQuestion } from '../agents/profiles/agent-offer';
import type { InstructionPart } from '../agents/instructions/instruction-parts';
import type { PermissionLevel } from '../agents/profiles/profile';
import { hashed } from '../app/hashed';
import type { ScopedCommand } from '../processes/scope';
import type { SandboxRequest } from '../sandbox/sandbox-request';
import type { Program } from '../sandbox/start-in-sandbox';
import type { Notice } from './kept-notices';

// What the app and its runner say to each other: one JSON message per line over a unix socket, as the
// pane host's do (pane-host-protocol.ts).
//
// The build is in the socket's name, so an app only ever starts work in a runner of its own build. With an
// older one, which is finishing its turns, it exchanges all the rest: the shape of every message but
// `start` never changes, and a new one is refused there. What the agents said it reads from the spool,
// which has a version (spool.ts).

export function runnerFolder(userData: string): string {
  return path.join(userData, 'runner');
}

// Null on Windows, which has no runner yet: a named pipe there needs the proof the pane host gives
// (paneHostAddress).
export function runnerSocket(platform: string, userData: string, build: string): string | null {
  if (platform === 'win32') return null;
  return path.join(runnerFolder(userData), `${hashed(build, 12)}.sock`);
}

export const isRunnerSocket = (name: string): boolean => /^[0-9a-f]{12}\.sock$/.test(name);

// A question the agent was stopped at, and what the person said to it since.
export type AnsweredQuestion = { question: Question; answer: QuestionAnswer };

// Everything the runner has to know of a session. It knows no recipe and no project: the app has
// turned both into this, so an older runner misses nothing a newer recipe says.
export type AgentStart = AgentToSignIn & {
  // Ours, not the agent's: it names the spool.
  session: string;
  // The last number the records have of it. The spool goes on from there.
  after: number;
  // The recipe's id, for the records.
  agent: string;
  project: string;
  level: PermissionLevel;
  // In the agent's own words. Null is its own choice.
  model: string | null;
  effort: string | null;
  program: Program;
  sandbox: SandboxRequest;
  scope: ScopedCommand;
  options: Record<string, string | boolean>;
  meta: Record<string, unknown>;
  // What it is told about its place. The runner knows which of its abilities are there.
  instructions: InstructionPart[];
  // Of a session that goes on from one with another agent: what it is told of that one (carried-chat.ts).
  background?: string;
  // The agent's own id of an earlier session to go on with.
  resume?: { session: string; answered?: AnsweredQuestion };
};

// An agent asked what it has: started, asked and stopped, with no session and nothing in the records.
export type AgentAsk = Pick<AgentStart, 'program' | 'sandbox' | 'scope'> & OfferQuestion;

export const NOT_RUNNING = 'This session is not running';

// Each is answered by a `reply` with its id. A `send` or an `answer` to a session that is being stopped has
// its reply after the `ended`.
export type RunnerCall =
  | { type: 'start'; start: AgentStart }
  // Its reply has the `offer`.
  | { type: 'ask'; ask: AgentAsk }
  // Its reply has `unprotected`: whether the sandbox works here is known with no agent to start.
  | { type: 'try-sandbox' }
  | { type: 'send'; session: string; content: Content[] }
  | { type: 'cancel'; session: string }
  | { type: 'answer'; session: string; question: string; answer: QuestionAnswer }
  // `message` is the id of a `held` record. Refused when the agent has it already.
  | { type: 'withdraw'; session: string; message: string }
  | { type: 'choose'; session: string; option: SessionSetting; value: string }
  | { type: 'stop'; session: string };

export type ToRunner =
  | { type: 'hello' }
  | (RunnerCall & { id: number })
  // No new work: each turn that runs goes to its end, and then the runner exits.
  | { type: 'finish' }
  | { type: 'stop-all' };

// What a reply holds besides its id. `unprotected` is why this machine has no sandbox, null where it has.
export type RunnerAnswer = { offer?: OfferAnswer; unprotected?: string | null };

export type FromRunner =
  | { type: 'runner'; sessions: string[] }
  // Another app is connected.
  | { type: 'busy' }
  // The session's spool has more in it.
  | { type: 'grew'; session: string }
  // The runner is done with the session, and writes no more in its spool.
  | { type: 'ended'; session: string }
  // What an agent changed that was only asked what it has: there is no session to tell it in.
  // It is in a file (kept-notices.ts), or here when that could not be written.
  | { type: 'found'; unkept?: Notice }
  | ({ type: 'reply'; id: number; refused?: string } & RunnerAnswer);
