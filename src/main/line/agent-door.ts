import type { Refused } from '../../shared/app/bridge';
import { isRefused } from '../actions/action';
import { BROWSER_REQUEST } from '../browser/browser-cli';
import { FEEDBACK_REQUEST } from '../friction/feedback-cli';
import type { FrictionDraft } from '../../shared/friction/friction-entry';
import { FIRST_SWITCHES, heldSwitches } from '../sandbox/sandbox-request';
import type { StoredSession } from '../runner/agent-store';
import { answered, refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { asAgent, type AskingSession, type RightsPorts } from './agent-rights';
import { browserOnLine } from './browser-line';

// Answers what an agent of the runner's asks over its line: the doors of the session socket do, once the
// request says who asks and is one the agent may make (agent-rights.ts).

export type AgentDoorPorts = Omit<RightsPorts, 'receiver'> & {
  session(id: string): Pick<StoredSession, 'role' | 'folder' | 'level' | 'switches'> | undefined;
  // The pane the session is in, with its place there and its page's project. Undefined for one in none.
  placeOf(session: string): { pane: string; place: number; project: string } | undefined;
  // The session in the pane of that name.
  sessionNamed(name: string): string | undefined;
  browserFiles: string;
  recordFeedback(draft: FrictionDraft): boolean;
  answer(request: SessionRequest): Promise<SessionReply>;
};

const IN_NO_PANE = 'This session is in no pane of the app, so nothing here can be asked for it.';

const rightsOf = ({ level, switches }: Pick<StoredSession, 'level' | 'switches'>) => {
  const readOnly = level === 'read-only';
  return { readOnly, switches: heldSwitches({ readOnly, switches: { ...FIRST_SWITCHES, ...switches } }) };
};

export function agentDoor(ports: AgentDoorPorts) {
  function asking(session: string): AskingSession | Refused {
    const [stored, at] = [ports.session(session), ports.placeOf(session)];
    if (stored === undefined || at === undefined) return { refused: IN_NO_PANE };
    return { asker: { session, place: at.place }, pane: at.pane, project: at.project, role: stored.role, folder: stored.folder, ...rightsOf(stored) };
  }
  const rights: RightsPorts = {
    ...ports,
    receiver(name) {
      const session = ports.sessionNamed(name);
      if (session === undefined) return undefined;
      const [stored, at] = [ports.session(session), ports.placeOf(session)];
      return stored && at && { project: at.project, ...rightsOf(stored) };
    },
  };
  return async (session: string, request: SessionRequest): Promise<SessionReply> => {
    const who = asking(session);
    if (isRefused(who)) return refused(who.refused);
    const allowed = asAgent(request, who, rights);
    if (isRefused(allowed)) return refused(allowed.refused);
    const [word, level, text] = allowed.args;
    if (word === BROWSER_REQUEST) return browserOnLine(allowed, ports.browserFiles, ports.answer);
    if (word !== FEEDBACK_REQUEST) return ports.answer(allowed);
    const draft = { folder: allowed.directory, project: who.project, pane: who.pane, session, level, kind: 'feedback', text } as FrictionDraft;
    return ports.recordFeedback(draft) ? answered(`feedback recorded as ${level}; thank you`) : refused('feedback not recorded: the app could not write its log');
  };
}
