import type { Refused } from '../../../shared/app/bridge';
import { nextPaneIndex } from '../../../shared/panes/pane-layout';
import { terminalId } from '../../../shared/panes/terminals';
import { action, isRefused } from '../action';
import { isPaneKindOrNull, NEW_PANES, type NewPane, type PaneKind } from '../../../shared/panes/pane-kind';
import { NOT_A_PANE_KIND, type PaneDispatchInput } from './dispatch';
import { NO_CHOICE } from '../../../shared/workers/worker-choice';
import { isFilledTextOrNull, isSlot } from '../input';
import { pageProject } from '../../projects/page-folder';

// A new worker pane on a page, at the lowest number going: a plain shell, a Claude screen waiting for
// its first prompt (New Claude), started on one (pane.comment) or carrying a conversation on (the
// drawer's resume), or an agent of the
// runner's (New Agent). Every Claude in it is started by pane.dispatch, so nothing here types
// `claude --resume` into a shell.

type PaneOpenInput = {
  slot: number;
  // Where it stands, or null for the project's own folder.
  directory: string | null;
  kind: NewPane;
  // The conversation a Claude carries on.
  resume: string | null;
  // What `resume`'s conversation last ran as, which it opens as again, or null for unknown.
  as: PaneKind | null;
  // A new Claude's first prompt, the person's own (pane.comment), or null for one that waits for you to type.
  prompt: string | null;
};

export type PaneOpenPorts = {
  // The page's project, or undefined for a slot that holds none.
  project(slot: number): { path: string; missing: boolean } | undefined;
  openPanes(slot: number): readonly number[];
  // A plain shell in the folder, the pane opening with it.
  shell(id: string, directory: string): void;
  // A session of the runner's in the pane, over its shell.
  agent(id: string, projectPath: string, directory: string): void;
  dispatch(input: PaneDispatchInput): Promise<{ output: string } | Refused>;
};

function paneOpenInput(raw: Record<string, unknown>): PaneOpenInput | Refused {
  const { slot, directory = null, kind = 'terminal', resume = null, as = null, prompt = null } = raw;
  if (!isSlot(slot)) return { refused: 'no page was given' };
  const known = NEW_PANES.find((each) => each === kind);
  if (!isFilledTextOrNull(directory) || known === undefined || !isFilledTextOrNull(resume) || !isFilledTextOrNull(prompt)) {
    return { refused: 'the pane request was not one the app could read' };
  }
  if (!isPaneKindOrNull(as)) return NOT_A_PANE_KIND;
  return { slot, directory, kind: known, resume, as, prompt };
}

export const paneOpen = action<PaneOpenPorts, PaneOpenInput, { output: string; index: number }>('pane.open', {
  words: [],
  input: paneOpenInput,
  async run(ports, { slot, directory, kind, resume, as, prompt }) {
    const project = pageProject(ports, slot);
    if (isRefused(project)) return project;
    // Its own folder is not there to stand in. A folder handed over (a resume's) is checked by its door.
    if (project.missing && directory === null) return { refused: `${project.path} is not there` };
    const index = nextPaneIndex(ports.openPanes(slot));
    const id = terminalId(slot, index);
    const folder = directory ?? project.path;
    if (kind !== 'claude') {
      ports.shell(id, folder);
      if (kind === 'agent') ports.agent(id, project.path, folder);
      return { output: `opened ${id}`, index };
    }
    const started = await ports.dispatch({
      id, projectPath: project.path, directory: folder, prompt, resume, cardId: null, dispatcherPath: null, as, choice: NO_CHOICE, name: null,
    });
    return isRefused(started) ? started : { output: started.output, index };
  },
});
