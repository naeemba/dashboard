import type { Refused } from '../../../shared/app/bridge';
import { baseName } from '../../../shared/app/base-name';
import type { CommentAgent } from '../../../shared/drawer/changes';
import { AND_LIST } from '../../app/and-list';
import { MAIN_INDEX, isWorker, paneFromId, paneLabel, terminalId } from '../../../shared/panes/terminals';
import { action, isRefused } from '../action';
import { isFilledText, isFilledTextOrNull, isSlot } from '../input';
import { pageFolder } from '../../projects/page-folder';

// Whose a person's comments on a branch's diff are, and those comments typed to a worker in a terminal.
// A Claude or agent screen has a message box they are copied into as they are written, and is sent by its
// own Enter (send-comments.ts), so only a terminal's come through this action. They are the person's
// words, not main's: typed as pane.send types, but with no line asking for a report, so the turn they
// start is a conversation with the person and main is told nothing of it (prompt-source.ts).
type CommentPlace = { slot: number; root: string; focused: string | null };

type CommentAgentPorts = {
  projectPath(slot: number): string | undefined;
  // The workers whose agents are at work in the folder (agent-in-worktree.ts).
  agentsAtWorkIn(root: string): string[];
  // Why the folder is not one of the project's (run-folder.ts).
  checkFolder(projectPath: string, folder: string): Promise<unknown>;
};

export type PaneCommentPorts = CommentAgentPorts & {
  // panePrompt: why nothing was typed, or null.
  prompt(id: string, text: string): string | null;
};

// The name of a pane's project when the pane is on another page than this one.
function projectAway(ports: CommentAgentPorts, slot: number, id: string): string | undefined {
  if (paneFromId(id).slot === slot) return undefined;
  const folder = pageFolder(ports, paneFromId(id).slot);
  return isRefused(folder) ? undefined : baseName(folder);
}

// The agent at work in the folder, else the page's main. Main only for a folder still of its own project: a
// worktree can have gone since its diff was drawn.
export async function commentAgent(ports: CommentAgentPorts, { slot, root, focused }: CommentPlace): Promise<CommentAgent | Refused> {
  const everywhere = ports.agentsAtWorkIn(root);
  // A repository can be open as two projects, so the folder's agents can be on another page than this one.
  const here = everywhere.filter((id) => paneFromId(id).slot === slot);
  const holders = here.length > 0 ? here : everywhere;
  if (holders.length === 0) {
    const project = pageFolder(ports, slot);
    if (isRefused(project)) return project;
    const checked = await ports.checkFolder(project, root);
    // In words of its own: the check's are for a folder someone typed.
    return isRefused(checked) ? { refused: `${root} is not a folder of ${baseName(project)} any more` } : { pane: terminalId(slot, MAIN_INDEX) };
  }
  // The one the person is with; with several and none of them that, the first is a guess.
  const holder = holders.find((id) => id === focused) ?? holders[0];
  if (holders.length > 1 && holder !== focused) {
    const labels = AND_LIST.format(holders.map((id) => paneLabel(paneFromId(id).index, projectAway(ports, slot, id))));
    return { refused: `${labels} are at work there: ${here.length > 0 ? 'focus the one they are for' : 'open that project\'s own tab, the one they are for focused'}, then send them` };
  }
  const away = projectAway(ports, slot, holder);
  return { pane: holder, ...(away !== undefined && { project: away }) };
}

export const paneComment = action<PaneCommentPorts, CommentPlace & { text: string }, { output: string; agent: CommentAgent }>('pane.comment', {
  words: [],
  input({ slot, root, text, focused = null }) {
    if (!isSlot(slot) || !isFilledText(root) || !isFilledText(text) || !isFilledTextOrNull(focused)) return { refused: 'no comments were given to send' };
    return { slot, root, text, focused };
  },
  async run(ports, { text, ...place }) {
    const agent = await commentAgent(ports, place);
    if (isRefused(agent)) return agent;
    // Main has a box of its own: the worker went between the question and this.
    if (!isWorker(paneFromId(agent.pane).index)) return { refused: 'no agent is at work there any more' };
    const refused = ports.prompt(agent.pane, text);
    return refused === null ? { output: `typed into ${agent.pane}`, agent } : { refused };
  },
});
