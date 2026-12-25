import type { Refused } from '../../../shared/app/bridge';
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

// `pane`: the worker they were typed to. `index`: the pane opened on them.
type PaneCommentAnswer = { output: string; pane?: string; index?: number; nobody?: true };

export const paneComment = action<PaneCommentPorts, PaneCommentInput, PaneCommentAnswer>('pane.comment', {
  words: [],
  input({ slot, root, text, start, focused = null }) {
    if (!isSlot(slot) || !isFilledText(root) || !isFilledText(text) || !isFilledTextOrNull(focused)) return { refused: 'no comments were given to send' };
    return { slot, root, text, start: start === true, focused };
  },
  async run(ports, { slot, root, text, start, focused }) {
    const holders = ports.agentsAtWorkIn(root);
    // The one the person is with; with several and none of them that, typing to the first is a guess.
    const holder = holders.find((id) => id === focused) ?? holders[0];
    if (holders.length > 1 && holder !== focused) {
      return { refused: `${holders.map((id) => paneLabel(paneFromId(id).index)).join(' and ')} are both at work there: focus the one to send them to first` };
    }
    if (holder !== undefined) {
      const refused = ports.prompt(holder, text);
      return refused === null ? { output: `typed into ${holder}`, pane: holder } : { refused };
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
