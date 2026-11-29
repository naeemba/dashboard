import type { Refused } from '../../shared/app/bridge';
import { isRefused } from '../actions/action';
import { livePane } from '../panes/live-pane';
import type { SessionCommand } from './session-cli';

// The command with the pane it names as its asker's own read as this run numbers it (livePane): a
// hook's notify, a StopFailure's failed, `pr wait`'s ci, and the pane `pr land` or a board move ran in.
// Each is sent by the pane's own shell as the id it was spawned with, which a restart that moved its
// project's page has made another project's pane. `paneProject` is the folder that shell was spawned
// in, sent with every request from a pane (session-socket.ts); failed names its own. Every other id
// is one typed off `pane list`, already this run's. The switch has no default, so a new command does
// not typecheck until it says whether it names its own pane.
export function liveOwnPane(ports: { slotOf(projectPath: string): number }, command: SessionCommand, paneProject: string | undefined): SessionCommand | Refused {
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
    case 'release':
    case 'finish':
    case 'report':
    case 'status':
      return command;
  }
}
