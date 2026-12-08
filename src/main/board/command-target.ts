import { isManagerHomeDirectory, projectRoot } from './board-store';
import { projectNamedInFile } from '../projects/project-named';
import type { BoardTargetPorts } from './board-target';

// boardTarget's ports in a command's own process: the files, and the project of the pane it runs in,
// an empty variable read as none.
export function commandTargetPorts(): BoardTargetPorts {
  return { isHome: isManagerHomeDirectory, projectRoot, named: projectNamedInFile, paneProject: process.env.DASHBOARD_PANE_PROJECT || undefined };
}
