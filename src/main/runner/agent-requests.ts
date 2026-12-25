import { isRecord } from '../../shared/app/is-record';
import { sessionReply } from '../actions/action';
import type { AgentActions } from '../actions/agent/agent-actions';
import { crossProjectRefusal } from '../workers/cross-project';
import { refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { AGENT_REQUEST } from './agent-cli';

// The `agent` command's door on the session socket: [AGENT_REQUEST, verb, the action's input as JSON].
// Anything else is `otherwise`'s.
export function agentRequests(actions: AgentActions, otherwise: (request: SessionRequest) => Promise<SessionReply>): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => {
    const [word, verb, json] = request.args;
    if (word !== AGENT_REQUEST) return otherwise(request);
    const action = Object.entries(actions).find(([name]) => name === verb)?.[1];
    let input: unknown;
    try {
      input = JSON.parse(json);
    } catch {
      input = undefined;
    }
    if (action === undefined || !isRecord(input)) return refused('the agent request was not one the app could read');
    if (verb === 'start') {
      const refusal = crossProjectRefusal(request, request.directory);
      if (refusal !== null) return refused(refusal);
    }
    return sessionReply(await action.call({ ...input, ...(verb === 'start' && { folder: request.directory }) }));
  };
}
