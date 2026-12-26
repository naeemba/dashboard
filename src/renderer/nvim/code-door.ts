import type { DashboardBridge } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { isViewOn } from '../../shared/features/features';
import type { HandoverVoices } from './handover';

// Whether a file goes to VS Code rather than where the app would open it itself (nvim-decision-3): the
// Files view and nvim ask here first, and open it their own way when VS Code does not take it.
export type CodeDoor = {
  // Files open in VS Code: chosen in Settings, or the one editor left with nvim turned off.
  wants(project: string): boolean;
  // The file or folder handed to VS Code. False when it is gone, or VS Code cannot be opened here, said once a
  // run when it was chosen; a VS Code that failed is an error, and counts as handled.
  open(project: string, file: string, line?: number): Promise<boolean>;
  // Whether there is an editor for a project's files: nvim, or VS Code with nvim turned off.
  hasEditor(project: string): Promise<boolean>;
};

export function createCodeDoor(
  bridge: Pick<DashboardBridge, 'openFileInCode' | 'hasCode'>, isChosen: () => boolean, say: HandoverVoices,
): CodeDoor {
  let isSaid = false;
  return {
    wants: (project) => isChosen() || !isViewOn('nvim', project),
    async open(project, file, line) {
      try {
        const reply = await bridge.openFileInCode(project, file, line ?? null);
        if (reply === 'opened') return true;
        if (reply !== 'missing' && isChosen() && !isSaid) {
          isSaid = true;
          say.onNotice(`Not opened in VS Code, as Settings asks. ${reply.refused}`);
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
