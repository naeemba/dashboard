import path from 'node:path';
import { isManagerPath } from '../../shared/manager/manager';
import { MAIN_INDEX, paneFromId } from '../../shared/panes/terminals';
import { mainSessionName, workerSessionName } from './dispatch';
import type { SessionRequest } from './session-cli';

// Work in another project goes through that project's main, which runs it on its own board and with
// its own workers and reports back (workers-decision-19). A main that opened a pane there itself left a
// worker reporting to a main that never heard of the task, and you relaying between the two.

// Who sent a request, as the command's environment says: the pane it ran in (DASHBOARD_PANE) and the
// project that pane is of (DASHBOARD_PANE_PROJECT). Both are absent in a terminal outside the app.
export type Asker = Pick<SessionRequest, 'pane' | 'paneProject'>;

// The project whose main sent the request, or null when no main did.
function mainsProject({ pane, paneProject }: Asker): string | null {
  return pane !== undefined && paneProject !== undefined && paneFromId(pane).index === MAIN_INDEX ? paneProject : null;
}

// The session a request came from, for a line saying who did something: the main or worker in the pane
// it ran in, or you, typing it outside the app.
export function askerName({ pane, paneProject }: Asker): string {
  if (pane === undefined || paneProject === undefined) return 'a command typed outside the app';
  return mainsProject({ pane, paneProject }) === null ? workerSessionName(paneProject, paneFromId(pane).index) : mainSessionName(paneProject);
}

// Why a request to start work in `targetPath` (a pane start or claim with --project, a board ship,
// review or move into either) is refused, or null. Only a project's main is refused: the manager's main
// is about no project and dispatches into every one by --project, a worker is no main, and a command
// you type in a terminal, outside the app or in a worker pane's shell, is yours to aim anywhere.
export function crossProjectRefusal(asker: Asker, targetPath: string): string | null {
  const paneProject = mainsProject(asker);
  if (paneProject === null || isManagerPath(paneProject) || path.resolve(targetPath) === path.resolve(paneProject)) return null;
  return `${targetPath} is another project's: a main never starts work on another project's page.`
    + ` Ask its main instead: \`node "$DASHBOARD_COMMAND" project open <its name>\` opens it if it is closed`
    + ` and prints its main's session name (${mainSessionName(targetPath)} unless another folder took that slug),`
    + ` then SendMessage that session the task, saying you are ${mainSessionName(paneProject)}, so it`
    + ' reports back to you when the work is done.';
}
