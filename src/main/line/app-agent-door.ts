import { paneFromId } from '../../shared/panes/terminals';
import type { WorktreeEntry } from '../../shared/app/bridge';
import type { appMail } from '../messages/app-mail';
import type { browserActions } from '../actions/browser/browser-actions';
import { browserFileFolder } from '../browser/browser-files';
import { recordFriction } from '../friction/friction-log';
import type { AgentPanes } from '../runner/agent-panes';
import type { AgentStore } from '../runner/agent-store';
import type { SessionRequest, SessionReply } from '../workers/session-cli';
import type { QueueEntry } from '../workers/pane-pool';
import { realPath } from '../app/real-path';
import { agentDoor } from './agent-door';

// The door for the runner's agents, on what core.ts holds: who sits in which pane, whose worker is whose, the
// queue, the worktrees and the browser's tabs.

type AppAgentDoor = {
  userData: string;
  agents: { panes: Pick<AgentPanes, 'paneOf' | 'askerIn' | 'askerOf'>; session: AgentStore['session'] };
  projectPath(slot: number): string | undefined;
  // The page whose books each worker is on.
  mainsWorkers: ReadonlyMap<string, string>;
  queued(): readonly { entry: QueueEntry }[];
  worktrees(): readonly WorktreeEntry[];
  mail: Pick<ReturnType<typeof appMail>, 'paneNamed'>;
  browser: Pick<ReturnType<typeof browserActions>, 'showsFile'>;
  answer(request: SessionRequest): Promise<SessionReply>;
};

export function appAgentDoor({ userData, agents, projectPath, mainsWorkers, queued, worktrees, mail, browser, answer }: AppAgentDoor) {
  const { panes } = agents;
  return agentDoor({
    session: agents.session,
    placeOf(session) {
      const pane = panes.paneOf(session);
      const project = pane === undefined ? undefined : projectPath(paneFromId(pane).slot);
      return pane === undefined || project === undefined ? undefined : { pane, place: paneFromId(pane).index, project };
    },
    sessionNamed(name) {
      const pane = mail.paneNamed(name);
      return pane === undefined ? undefined : panes.askerIn(pane)?.session;
    },
    hearsOf(pane) {
      const [asker, project] = [panes.askerOf(pane), mainsWorkers.get(pane)];
      return asker === undefined || project === undefined ? undefined : { asker, project };
    },
    askedFor(queueId) {
      const entry = queued().find((one) => one.entry.id === queueId)?.entry;
      return entry?.work.kind === 'run' && entry.work.asker !== undefined ? { asker: entry.work.asker, project: entry.dispatcherPath } : undefined;
    },
    cardOf(worktree) {
      const made = worktrees().find((one) => realPath(one.worktreePath) === worktree);
      return made && { id: made.cardId, project: made.projectPath };
    },
    showsFile: browser.showsFile,
    realPath,
    browserFiles: browserFileFolder(userData),
    recordFeedback: (draft) => recordFriction(userData, draft),
    answer,
  });
}
