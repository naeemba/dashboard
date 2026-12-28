import { existsSync } from 'node:fs';
import type { CodeReply, Refused } from '../../shared/app/bridge';
import type { BranchPullRequest, CommentAgent } from '../../shared/drawer/changes';
import { terminalId } from '../../shared/panes/terminals';
import { parseEveryWorktree } from '../../shared/ship/git-worktrees';
import { bind, isRefused } from '../actions/action';
import { commentAgent, paneComment } from '../actions/pane/comment';
import type { Channels } from '../app/channels';
import { runProgram } from '../app/git';
import { realPath } from '../app/real-path';
import { loginShellSearchPath } from '../app/shell-path';
import { branchPullRequest } from '../board/merge-request';
import { pullRequestStatus } from '../board/pull-request-status';
import type { SlotPanes } from '../panes/slot-panes';
import { listWorktrees } from '../ship/worktree-scan';
import { checkRunFolder } from '../workers/run-folder';
import { readChangeDiff, readChanges } from './branch-changes';
import { explorerPlaces } from './explorer-places';
import { codeArguments, codeRefusal, codeRoot, isFolder } from './open-code';

const FORGE_ANSWER_TIMEOUT_MS = 20_000;
const CODE_TIMEOUT_MS = 15_000;

export type ChangesMain = {
  prompt(id: string, text: string): string | null;
  panes: Pick<SlotPanes, 'slotOfProject' | 'openPanes' | 'directoryOf' | 'agentsAtWorkIn'>;
  projectPath(slot: number): string | undefined;
};

// Explorer's channels for a branch's changes. Wiring only: what each answers is branch-changes.ts's,
// explorer-places.ts's, open-code.ts's and pane.comment's.
export function registerChanges(table: Channels, main: ChangesMain): void {
  table.handle('changes:places', async (_screen, projectPath: string) => {
    const slot = main.panes.slotOfProject(projectPath);
    const panes = (slot < 0 ? [] : main.panes.openPanes(slot)).flatMap((index) => {
      const id = terminalId(slot, index);
      const directory = main.panes.directoryOf(id);
      return directory === undefined ? [] : [{ id, directory }];
    });
    const worktrees = (await listWorktrees(projectPath, parseEveryWorktree)).filter((worktree) => existsSync(worktree.worktreePath));
    return explorerPlaces(projectPath, worktrees, panes, realPath);
  });
  table.handle('changes:read', (_screen, folder: string) => readChanges(folder));
  table.handle('changes:diff', (_screen, folder: string, name: string) => readChangeDiff(folder, name));
  // Null for a branch with none open. Apart from changes:read, so the tree never waits on the forge.
  table.handle('changes:pull', async (_screen, folder: string, branch: string): Promise<BranchPullRequest | null> => {
    const pull = await branchPullRequest(runProgram, folder, branch, FORGE_ANSWER_TIMEOUT_MS);
    return pull === null || pull.state !== 'OPEN' ? null : { number: pull.number, url: pull.url, status: pullRequestStatus(pull) };
  });

  const ports = { projectPath: main.projectPath, agentsAtWorkIn: main.panes.agentsAtWorkIn, checkFolder: checkRunFolder, prompt: main.prompt };
  table.handle('changes:agent', (_screen, slot: number, root: string, focused: string): Promise<CommentAgent | Refused> => commentAgent(ports, { slot, root, focused }));
  const comment = bind(paneComment, ports);
  table.handle('changes:comment', async (_screen, slot: number, root: string, text: string, focused: string): Promise<CommentAgent | Refused> => {
    const sent = await comment.call({ slot, root, text, focused });
    return isRefused(sent) ? sent : sent.agent;
  }, comment.name);

  table.handle('code:check', async (screen) => codeRefusal(screen, await loginShellSearchPath()) === null);
  // A file any door opens, put in the window of the checkout or worktree holding it. One that is gone, or
  // is no regular file, is answered, for the door to say so its own way. The manager's page has no project folder.
  table.handle('code:file', async (screen, project: string, file: string, line: number | null): Promise<CodeReply> => {
    const refusal = codeRefusal(screen, await loginShellSearchPath());
    if (refusal !== null) return refusal;
    if (isFolder(file) === undefined) return 'missing';
    const folders = project === '' ? [] : [project, ...(await listWorktrees(project, parseEveryWorktree)).map((worktree) => worktree.worktreePath)];
    const { root, name } = codeRoot(folders, file);
    await runProgram('code', codeArguments(root, name, line), root, { timeout: CODE_TIMEOUT_MS });
    return 'opened';
  });
  table.handle('code:open', async (screen, root: string, name: string | null, line: number | null): Promise<Refused | null> => {
    const refusal = codeRefusal(screen, await loginShellSearchPath());
    if (refusal !== null) return refusal;
    await runProgram('code', codeArguments(root, name, line), root, { timeout: CODE_TIMEOUT_MS });
    return null;
  });
}
