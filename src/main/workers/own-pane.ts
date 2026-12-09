import type { Refused } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { isCommandPaneId, paneFromId, terminalId } from '../../shared/panes/terminals';
import { isRefused } from '../actions/action';
import type { SessionCommand } from './session-cli';

// Why a request names no pane this app has open.
export const notOpen = (pane: string): Refused => ({ refused: `pane ${pane} is not open in this app` });

// The pane a request from a shell is for, as this run numbers it: its place in the project it was
// opened in. A shell the pane host kept through a restart still sends the id it was spawned with,
// which names another project's pane once a project closed before the restart has moved the ones
// after it. The manager's page never moves. Called here and by the browser door, whose words are
// not a session command; own-pane.test.ts fails on a call anywhere else.
export function livePane(ports: { slotOfProject(projectPath: string): number }, sent: string, paneProject: string): string | Refused {
  if (!isCommandPaneId(sent)) return notOpen(sent);
  const { slot, index } = paneFromId(sent);
  if (slot === MANAGER_SLOT) return sent;
  const live = ports.slotOfProject(paneProject);
  return live === -1 ? { refused: `pane ${sent} is of ${paneProject}, which is not open in this app` } : terminalId(live, index);
}

// The command with the pane it names as its asker's own read as this run numbers it (livePane): a
// hook's notify, a StopFailure's failed, `pr wait`'s ci, and the pane `pr land` or a board move ran in.
// Each is sent by the pane's own shell as the id it was spawned with, which a restart that moved its
// project's page has made another project's pane. `paneProject` is the path of the project the pane
// belongs to, its DASHBOARD_PANE_PROJECT (set by leasedPaneEnvironment), never the folder its shell runs in (a
// worker's is its worktree); it is sent with every request from a pane (session-socket.ts), and failed
// names its own. Every other id is one typed off `pane list`, already this run's. The switch has no
// default, so a new command does not typecheck until it says whether it names its own pane.
export function liveOwnPane(ports: { slotOfProject(projectPath: string): number }, command: SessionCommand, paneProject: string | undefined): SessionCommand | Refused {
  const project = command.kind === 'failed' ? command.project : paneProject;
  if (project === undefined) return command;
  switch (command.kind) {
    case 'notify':
    case 'failed':
    case 'ci-wait':
    case 'ci-resume': {
      const id = livePane(ports, command.id, project);
      return isRefused(id) ? id : { ...command, id };
    }
    case 'landed':
    case 'conflicted': {
      if (command.from === null) return command;
      const from = livePane(ports, command.from, project);
      return isRefused(from) ? from : { ...command, from };
    }
    case 'claim':
    case 'run':
    case 'start':
    case 'queue':
    case 'unqueue':
    case 'list':
    case 'send':
    case 'model':
    case 'release':
    case 'finish':
    case 'report':
    case 'status':
    case 'held':
      return command;
  }
}
