import { MAIN_INDEX, paneFromId } from '../../shared/panes/terminals';
import { failureText } from '../../shared/errors/failure';
import { isRefused, sessionReply, type BoundAction } from '../actions/action';
import { livePane } from '../workers/own-pane';
import { refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { MESSAGE_REQUEST, messageUsage, OUTSIDE_PANE } from './message-cli';
import type { Address } from './message-store';

// The `message` command's door on the session socket. Who sends is the pane the command ran in, as this
// run numbers it (livePane), and only while a session runs there: a plain shell is nobody to answer.

export type MessageRequestPorts = {
  slotOfProject(projectPath: string): number;
  agentIn(pane: string): boolean;
  // Where the pane's session gets its own messages.
  addressOfPane(pane: string): Address | null;
  send: BoundAction;
  exchangeLimit(): number;
};

export function messageRequests(
  ports: MessageRequestPorts,
  otherwise: (request: SessionRequest) => Promise<SessionReply>,
): (request: SessionRequest) => Promise<SessionReply> {
  return async (request) => {
    const [word, to, text] = request.args;
    if (word !== MESSAGE_REQUEST) return otherwise(request);
    if (to === undefined) return { ok: true, output: messageUsage(ports.exchangeLimit()) };
    if (request.pane === undefined || request.paneProject === undefined) return refused(OUTSIDE_PANE);
    const pane = livePane(ports, request.pane, request.paneProject);
    if (isRefused(pane)) return refused(pane.refused);
    if (paneFromId(pane).index !== MAIN_INDEX && !ports.agentIn(pane)) return refused(OUTSIDE_PANE);
    return ports.send.call({ from: ports.addressOfPane(pane), to, text }).then(sessionReply, (error: unknown) => refused(failureText(error)));
  };
}
