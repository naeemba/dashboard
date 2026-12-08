import type { ProjectNamed } from '../projects/project-named';
import { flagOf } from '../command/flags';
import { homeDirectoryRefusal } from './board-cli';

// Which project's board a `board` command works on. The folder it was run in, or the project above it
// that has a board or a repository (projectRoot), unless --project names one from
// ~/.dashboard/projects.yaml. A folder in no project, /tmp after a `cd`, is the project of the pane
// the command runs in (DASHBOARD_PANE_PROJECT). Neither is ever guessed: a folder in no project outside
// a pane is refused, and so is a name that is not exactly a project's name or aka (projectNamed). --project and its word (or
// --project=<name>) may stand anywhere in the words; the rest go to the board's own parser untouched.
// `named` says which of the two it was, for a caller that treats a named project differently.

export type BoardTarget = { ok: true; project: string; named: boolean; commandArguments: string[] } | { ok: false; message: string };

export type BoardTargetPorts = {
  isHome(directory: string): boolean;
  projectRoot(directory: string): string | null;
  named(word: string): ProjectNamed;
  // The project of the pane the command runs in, absent in a plain terminal.
  paneProject?: string;
};

export function boardTarget(commandArguments: readonly string[], directory: string, ports: BoardTargetPorts): BoardTarget {
  const flags = commandArguments.map(flagOf);
  const at = flags.findIndex((flag) => flag?.name === 'project');
  if (at !== -1) {
    const joined = flags[at]?.value;
    const word = joined ?? commandArguments[at + 1];
    if (word === undefined || word === '' || word.startsWith('--')) return { ok: false, message: '--project needs a project\'s name or aka from ~/.dashboard/projects.yaml' };
    const found = ports.named(word);
    if (!found.ok) return found;
    const skip = joined === undefined ? 2 : 1;
    return { ok: true, project: found.path, named: true, commandArguments: [...commandArguments.slice(0, at), ...commandArguments.slice(at + skip)] };
  }
  if (ports.isHome(directory)) return { ok: false, message: homeDirectoryRefusal() };
  const { paneProject } = ports;
  const project = ports.projectRoot(directory) ?? (paneProject === undefined || ports.isHome(paneProject) ? null : ports.projectRoot(paneProject));
  if (project === null) {
    return { ok: false, message: `${directory} is in no project: no .dashboard or git repository above it — cd into one, or pass --project <name>` };
  }
  return { ok: true, project, named: false, commandArguments: [...commandArguments] };
}
