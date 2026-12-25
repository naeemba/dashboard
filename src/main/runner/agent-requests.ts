import { isRecord } from '../../shared/app/is-record';
import { sessionReply } from '../actions/action';
import type { AgentActions } from '../actions/agent/agent-actions';
import { parsedJson } from '../app/parsed-json';
import { crossProjectRefusal } from '../workers/cross-project';
import { refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { AGENT_REQUEST } from './agent-cli';

// The `agent` command's door on the session socket: [AGENT_REQUEST, verb, the action's input as JSON].
// Anything else is `otherwise`'s.

// Undefined where there is none, which the action refuses by itself.
type ProjectOf = { folder(folder: string): string | undefined; session(id: string): string | undefined };

// The rest are the screen's, and check no project.
const isCommand = (verb: string): boolean => ['start', 'send', 'answer', 'cancel', 'stop', 'list', 'read'].includes(verb);

export function agentRequests(
  actions: AgentActions,
  projectOf: ProjectOf,
  otherwise: (request: SessionRequest) => Promise<SessionReply>,
): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => {
    const [word, verb, json] = request.args;
    if (word !== AGENT_REQUEST) return otherwise(request);
    const action = Object.entries(actions).find(([name]) => name === verb && isCommand(name))?.[1];
    const read = parsedJson(json);
    if (action === undefined || !isRecord(read)) return refused('the agent request was not one the app could read');
    const input = verb === 'start' ? { ...read, folder: request.directory } : read;
    // A message or an answer starts work too: it resumes an agent that is stopped.
    const project = verb === 'start' ? projectOf.folder(request.directory) : verb === 'send' || verb === 'answer' ? projectOf.session(String(read.session)) : undefined;
    const refusal = project === undefined ? null : crossProjectRefusal(request, project);
    return refusal === null ? sessionReply(await action.call(input)) : refused(refusal);
  };
}
