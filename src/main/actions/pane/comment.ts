import type { Refused } from '../../../shared/app/bridge';
import { baseName } from '../../../shared/app/base-name';
import { paneFromId, paneLabel } from '../../../shared/panes/terminals';
import { action, isRefused } from '../action';
import { isFilledText, isFilledTextOrNull, isSlot } from '../input';
import { pageFolder } from '../../projects/page-folder';

// A person's comments on a branch's diff, sent from Explorer to the agent at work in that folder. They are
// the person's words, not main's: typed as pane.send types, but with no line asking for a report, so the
// turn they start is a conversation with the person and main is told nothing of it (prompt-source.ts).
//
// With no agent there `start` opens one on them: a Claude that reports to nobody, as a resume from the
// drawer is. Without it the answer is `nobody`, and the screen asks first.
type PaneCommentInput = { slot: number; root: string; text: string; start: boolean; focused: string | null };

export type PaneCommentPorts = {
  projectPath(slot: number): string | undefined;
  // The workers whose agents are at work in the folder (agent-in-worktree.ts).
  agentsAtWorkIn(root: string): string[];
  // panePrompt: why nothing was typed, or null.
  prompt(id: string, text: string): string | null;
  // Why the folder is not one of the project's to start an agent in (run-folder.ts).
  checkFolder(projectPath: string, folder: string): Promise<unknown>;
  open(input: { slot: number; directory: string; kind: 'claude'; prompt: string }): Promise<{ output: string; index: number } | Refused>;
};

// `pane`: the worker they were typed to, `project` its project's name when it is on another page. `index`: the pane opened on them.
type PaneCommentAnswer = { output: string; pane?: string; project?: string; index?: number; nobody?: true };

const AND_LIST = new Intl.ListFormat('en-GB', { type: 'conjunction' });

// The name of a pane's project when the pane is on another page than this one.
function projectAway(ports: PaneCommentPorts, slot: number, id: string | undefined): string | undefined {
  if (id === undefined || paneFromId(id).slot === slot) return undefined;
  const folder = ports.projectPath(paneFromId(id).slot);
  return folder === undefined ? undefined : baseName(folder);
}

export const paneComment = action<PaneCommentPorts, PaneCommentInput, PaneCommentAnswer>('pane.comment', {
  words: [],
  input({ slot, root, text, start, focused = null }) {
    if (!isSlot(slot) || !isFilledText(root) || !isFilledText(text) || !isFilledTextOrNull(focused)) return { refused: 'no comments were given to send' };
    return { slot, root, text, start: start === true, focused };
  },
  async run(ports, { slot, root, text, start, focused }) {
    const everywhere = ports.agentsAtWorkIn(root);
    // A repository can be open as two projects, so the folder's agents can be on another page than this one.
    const here = everywhere.filter((id) => paneFromId(id).slot === slot);
    const holders = here.length > 0 ? here : everywhere;
    // The one the person is with; with several and none of them that, typing to the first is a guess.
    const holder = holders.find((id) => id === focused) ?? holders[0];
    const away = projectAway(ports, slot, holder);
    if (holders.length > 1 && holder !== focused) {
      const labels = AND_LIST.format(holders.map((id) => paneLabel(paneFromId(id).index, projectAway(ports, slot, id))));
      return { refused: `${labels} are at work there: ${here.length > 0 ? 'focus the one to send them to first' : 'send them from that project\'s own tab, the one to send them to focused'}` };
    }
    if (holder !== undefined) {
      const refused = ports.prompt(holder, text);
      return refused === null ? { output: `typed into ${holder}`, pane: holder, ...(away !== undefined && { project: away }) } : { refused };
    }
    if (!start) return { output: `no agent is at work in ${root}`, nobody: true };
    const project = pageFolder(ports, slot);
    if (typeof project !== 'string') return project;
    const checked = await ports.checkFolder(project, root);
    if (isRefused(checked)) return checked;
    const opened = await ports.open({ slot, directory: root, kind: 'claude', prompt: text });
    return isRefused(opened) ? opened : { output: opened.output, index: opened.index };
  },
});
