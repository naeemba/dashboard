import type { DashboardBridge } from '../../shared/app/bridge';
import { codePlace, nameInProject } from '../../shared/drawer/file-tabs';
import { failureText } from '../../shared/errors/failure';
import { isViewOn } from '../../shared/features/features';
import type { HandoverVoices } from './handover';

// Whether a file goes to VS Code rather than where the app would open it itself (nvim-decision-3): the
// Files view and nvim ask here first, and open it their own way when VS Code does not take it.
export type CodeDoor = {
  // Files open in VS Code: chosen in Settings, or the one editor left with nvim turned off.
  wants(project: string): boolean;
  // The file or folder handed to VS Code. False when it cannot be opened here, said once a run when VS Code
  // was chosen; a VS Code that failed is an error, and counts as handled.
  open(project: string, file: string, line?: number): Promise<boolean>;
  // Whether there is an editor for a project's files: nvim, or VS Code with nvim turned off.
  hasEditor(project: string): Promise<boolean>;
};

// The folder VS Code opens beside the file: the innermost of the project's checkout and worktrees that holds
// it, so a worktree's file comes up in the worktree's window.
export function codeRoot(project: string, folders: readonly string[], file: string): string {
  return folders.filter((folder) => folder === file || nameInProject(folder, file) !== file)
    .reduce((longest, folder) => (folder.length > longest.length ? folder : longest), project);
}

export function createCodeDoor(
  bridge: Pick<DashboardBridge, 'openCode' | 'hasCode' | 'explorerPlaces'>, isChosen: () => boolean, say: HandoverVoices,
): CodeDoor {
  let isSaid = false;
  return {
    wants: (project) => isChosen() || !isViewOn('nvim', project),
    async open(project, file, line) {
      const places = await bridge.explorerPlaces(project).catch(() => []);
      const { root, name } = codePlace(codeRoot(project, places.map((place) => place.path), file), file);
      try {
        const refusal = await bridge.openCode(root, name, line ?? null);
        if (refusal === null) return true;
        if (isChosen() && !isSaid) {
          isSaid = true;
          say.onNotice(`Not opened in VS Code, as Settings asks. ${refusal.refused}`);
        }
        return false;
      } catch (error) {
        say.onError(`Could not open VS Code: ${failureText(error)}`);
        return true;
      }
    },
    hasEditor: async (project) => isViewOn('nvim', project) || bridge.hasCode().catch(() => false),
  };
}
