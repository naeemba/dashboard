import type { QuestionAnswer } from '../../shared/agents/agent-record';
import { isRecord } from '../../shared/app/is-record';
import { parsedJson } from '../app/parsed-json';
import { readFlagMap } from '../command/flags';
import type { SessionLine } from '../../shared/agents/session-line';

// The words of `dashboard agent`, the development command that drives a session over ACP while it has no
// screen: what each means, and when what a session says is over.

// The first word on the session socket: [AGENT_REQUEST, verb, the action's input as JSON].
export const AGENT_REQUEST = 'agent-request';

export const AGENT_USAGE = `agent — try an agent over ACP, in the sandbox and in the runner (for development)

  agent start [--profile <name>] <prompt>
                                  a session in this folder: a worktree of the app's, a project, or ~/.dashboard,
                                  on the profile your rules give a worker, a main or the manager, or on the one named
  agent send <session> <text>     a message; one whose agent is not running is resumed
  agent answer <session> <question> <answer>
                                  a choice's id, the values of a form as JSON, or decline, or cancel
  agent cancel <session>          stop its turn
  agent stop <session>            stop its agent
  agent list                      every session, with its state
  agent read <session> [<after>]  what it said, after the line of that number

start, send and answer print what the session says, one JSON a line, until its turn ends or it asks.`;

type AgentCommand = {
  verb: string;
  input: Record<string, unknown>;
  // Print what the session says from here on.
  follows: boolean;
};

const USAGE = { message: AGENT_USAGE };

function answerOf(word: string): QuestionAnswer | null {
  if (word === 'decline') return { none: 'declined' };
  if (word === 'cancel') return { none: 'cancelled' };
  if (!word.startsWith('{')) return { choice: word };
  const values = parsedJson(word);
  return isRecord(values) ? { values } : null;
}

export function parseAgentCommand([verb = '', ...words]: readonly string[]): AgentCommand | { message: string } {
  const read = readFlagMap(words, verb === 'start' ? ['profile'] : []);
  if ('message' in read) return read;
  const { flags, positional } = read;
  const [session, second, third] = positional;
  switch (verb) {
    case 'start': return positional.length === 1 ? { verb, input: { prompt: session, ...Object.fromEntries(flags) }, follows: true } : USAGE;
    case 'send': return positional.length === 2 ? { verb, input: { session, text: second }, follows: true } : USAGE;
    case 'answer': {
      const answer = positional.length === 3 ? answerOf(third) : null;
      return answer === null ? USAGE : { verb, input: { session, question: second, answer }, follows: true };
    }
    case 'cancel':
    case 'stop': return positional.length === 1 ? { verb, input: { session }, follows: false } : USAGE;
    case 'list': return positional.length === 0 ? { verb, input: {}, follows: false } : USAGE;
    case 'read': return positional.length === 1 || positional.length === 2 ? { verb, input: { session, after: second ?? 0 }, follows: false } : USAGE;
    default: return USAGE;
  }
}

// Reads a session's lines in order and says when there is nothing more to wait for: its turn ended, it
// asks something, its agent is gone, or a message did not reach it. An idle from before the turn began
// is no end, and neither is a question answered in the same lines: the app answers some by itself. What
// the person says during a turn can go into that one, with no new "running": the end is then the idle
// after it.
export function turnWatcher(): (lines: readonly SessionLine[]) => boolean {
  let hasBegun = false;
  const open = new Set<string>();
  const isEnd = (line: SessionLine): boolean => {
    if (line.kind === 'closed') return true;
    if (line.kind !== 'event') return false;
    const { record } = line;
    if (record.kind === 'question') {
      if ('asks' in record) open.add(record.id);
      else {
        open.delete(record.id);
        hasBegun ||= record.by === 'person';
      }
      return false;
    }
    if (record.kind === 'notice') return record.severity === 'error';
    if (record.kind === 'message') hasBegun ||= record.who === 'person';
    if (record.kind !== 'state') return false;
    hasBegun ||= record.state === 'running';
    return hasBegun && record.state === 'idle';
  };
  return (lines) => lines.some(isEnd) || open.size > 0;
}
