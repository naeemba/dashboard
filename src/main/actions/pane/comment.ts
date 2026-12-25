import type { Refused } from '../../../shared/app/bridge';
import { action, isRefused } from '../action';
import { isFilledText, isSlot } from '../input';
import { pageFolder } from '../../projects/page-folder';

// A person's comments on a branch's diff, sent from Explorer to the agent at work in that folder. They are
// the person's words, not main's: typed as pane.send types, but with no line asking for a report, so the
// turn they start is a conversation with the person and main is told nothing of it (prompt-source.ts).
//
// With no agent there `start` opens one on them: a Claude that reports to nobody, as a resume from the
// drawer is. Without it the answer is `nobody`, and the screen asks first.
type PaneCommentInput = { slot: number; root: string; text: string; start: boolean };

export type PaneCommentPorts = {
  projectPath(slot: number): string | undefined;
  // The worker whose agent is at work in the folder (agent-in-worktree.ts).
  agentAtWorkIn(root: string): string | undefined;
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
  input({ slot, root, text, start }) {
    if (!isSlot(slot) || !isFilledText(root) || !isFilledText(text)) return { refused: 'no comments were given to send' };
    return { slot, root, text, start: start === true };
  },
  async run(ports, { slot, root, text, start }) {
    const holder = ports.agentAtWorkIn(root);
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
