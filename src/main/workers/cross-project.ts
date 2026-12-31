import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MAIN_INDEX, paneFromId } from '../../shared/panes/terminals';
import { realPath } from '../app/real-path';
import type { ProjectNamed } from '../projects/project-named';
import type { Address } from '../messages/message-store';
import { mainSessionName, sessionNameAt } from './dispatch';
import type { SessionRequest } from './session-cli';

// Work in another project goes through that project's main, which runs it on its own board and with
// its own workers and reports back (workers-decision-19). A main that opened a pane there itself left a
// worker reporting to a main that never heard of the task, and you relaying between the two.

// Who sent a request, as the command's environment says: the pane it ran in (DASHBOARD_PANE) and the
// project that pane is of (DASHBOARD_PANE_PROJECT). Both are absent in a terminal outside the app.
export type Asker = Pick<SessionRequest, 'pane' | 'paneProject'>;

// The session a request came from, for a line saying who did something: the main or worker in the pane
// it ran in, or you, typing it outside the app.
export function askerName({ pane, paneProject }: Asker): string {
  if (pane === undefined || paneProject === undefined) return 'a command typed outside the app';
  return sessionNameAt(paneProject, paneFromId(pane).index);
}

// Where the session a request came from gets its messages, or null for a command typed outside the app.
export function askerAddress({ pane, paneProject }: Asker): Address | null {
  return pane === undefined || paneProject === undefined ? null : { project: paneProject, place: paneFromId(pane).index };
}

// The project whose main sent the request, or null when no project's main did. The manager's main is
// known by its slot, which never moves (own-pane.ts): its pane's project is its own folder, ~/.dashboard.
function mainsProject({ pane, paneProject }: Asker): string | null {
  if (pane === undefined || paneProject === undefined) return null;
  const { slot, index } = paneFromId(pane);
  return index === MAIN_INDEX && slot !== MANAGER_SLOT ? paneProject : null;
}

// Why a request to start work in `targetPath` (a pane start or claim with --project, a board ship
// or a move into a column with an instruction) is refused, or null. Only a project's main is refused: the manager's main
// is about no project and dispatches into every one by --project, a worker is no main, and a command
// you type in a terminal, outside the app or in a worker pane's shell, is yours to aim anywhere.
export function crossProjectRefusal(asker: Asker, targetPath: string): string | null {
  const paneProject = mainsProject(asker);
  // Compared in real paths: a board verb's folder is the command's process.cwd(), symlinks resolved,
  // and the pane's project keeps the spelling projects.yaml gives it.
  if (paneProject === null || realPath(path.resolve(targetPath)) === realPath(path.resolve(paneProject))) return null;
  return `${targetPath} is another project's: a main never starts work on another project's page.`
    + ` Ask its main instead: \`node "$DASHBOARD_COMMAND" project open <its name>\` opens it if it is closed`
    + ` and prints its main's session name (${mainSessionName(targetPath)} unless another folder took that slug),`
    + ' then give that session the task with `node "$DASHBOARD_COMMAND" message send <that name> "<the task>"`:'
    + ' the app tells it who asks, and it reports back to you when the work is done.';
}

// The project a --project word names (null for no word), or why the asker may not start work there:
// the look-up and refusal `pane start` and `pane claim` share.
export function projectAsked(asker: Asker, word: string | null, findProject: (word: string) => ProjectNamed): { path: string | null } | Refused {
  if (word === null) return { path: null };
  const found = findProject(word);
  if (!found.ok) return { refused: found.message };
  const refusal = crossProjectRefusal(asker, found.path);
  return refusal === null ? { path: found.path } : { refused: refusal };
}
