import { isInside } from '../panes/shell-directory';
import type { Refused } from '../../shared/app/bridge';
import { isRefused, wholeCardId } from '../actions/action';
import { releaseVerdict, type WorkerLook } from './auto-release';
import { worktreeWithin } from './run-folder';
import { answered, refused, type SessionReply } from './session-cli';
import type { SessionPorts } from './session-ports';

// Which of main's panes work in which worktree, and what `pane finish`, `pane landed` and
// `pane conflicted` do with the ones on a merged or conflicting branch. The ledger of who claimed and
// ran what stays in session-requests.ts; what is read of it comes in as `ledger`.

export type WorktreePorts = Pick<SessionPorts,
  'directoryOf' | 'exists' | 'holdsWorktree' | 'merged' | 'finishedCard' | 'cardWorktree' | 'branch' | 'released' | 'agentIn' | 'pool'>;

export type WorktreeLedger = {
  // The pane's own project, which is where its worker works and whose cards and worktrees it takes.
  paneProject(id: string): string | undefined;
  // Why the asking slot may not run or release the pane, or null when it may.
  worker(id: string, slot: number): string | null;
  // Every open pane of every open page, main's included.
  openPaneIds(): string[];
  // What auto-release.ts decides a worker's close on.
  look(id: string): WorkerLook;
  // Whether its last stop left something running that wakes it again.
  hasBackgroundWork(id: string): boolean;
  release(id: string): Promise<{ output: string } | Refused>;
  // Main's send, which makes the pane main's worker.
  send(id: string, slot: number, dispatcherPath: string, text: string): Promise<{ output: string } | Refused>;
  // `pane landed` kept the worker with its work in: `pane finish` is all that is left for it.
  keepWithWorkIn(id: string): void;
};

export function sessionWorktrees(ports: WorktreePorts, ledger: WorktreeLedger) {
  // The worktree the pane works in, when it is not the project's own checkout: that one has no branch
  // of its own, and the merged pull requests of the branch it is on are anybody's.
  // A folder inside the checkout (`run --in packages/web`) is the checkout too, unless it is in a
  // worktree nested there (`.claude/worktrees/x`). A folder already gone is handed back as it is, since
  // its `.git` file went with it: a nested worktree removed after its merge is then taken by the merge in
  // branchMerged. So is a deleted folder of the checkout, whose worker has nowhere left to work.
  function ownWorktree(id: string): string | undefined {
    const directory = ports.directoryOf(id);
    const project = ledger.paneProject(id);
    if (directory === undefined || project === undefined || !isInside(directory, project)) return directory;
    if (!ports.exists(directory)) return directory;
    return worktreeWithin(directory, project, ports.holdsWorktree);
  }

  // Whether the branch of the pane's own worktree merged, which is the card's too before the follow
  // moves it: what `pane finish` releases on beside the card. A worktree already gone was
  // taken by the merge (`gh pr merge --delete-branch`), and git cannot be asked in it: release says so.
  async function branchMerged(id: string): Promise<boolean> {
    const worktree = ownWorktree(id);
    return worktree !== undefined && (!ports.exists(worktree) || await ports.merged(worktree));
  }

  // Release once the work is in: the pane's card finished or cancelled, or its branch merged.
  async function finish(id: string): Promise<{ output: string } | Refused> {
    if (ports.finishedCard(id, { fresh: true }) === null && !(await branchMerged(id))) {
      const worktree = ownWorktree(id);
      return { refused: `${id}'s work is not in: no card of its is finished or cancelled${worktree === undefined ? '' : ` and ${worktree}'s branch has no merged pull request`}` };
    }
    return ledger.release(id);
  }

  // Whether the pane's own worktree is the card's, or on the branch. A worktree already gone, or one
  // git cannot answer in, is on no branch to match.
  async function worksOn(id: string, projectPath: string, by: 'branch' | 'card', name: string): Promise<boolean> {
    const worktree = ownWorktree(id);
    if (by === 'card') return worktree !== undefined && worktree === ports.cardWorktree(projectPath, name);
    if (worktree === undefined || !ports.exists(worktree)) return false;
    return (await ports.branch(worktree).catch(() => '')).trim() === name;
  }

  // Whether the pane is the asker's, on that branch or card, and not the pane the command ran in, which
  // is waiting on the answer: whom `pane landed` and `pane conflicted` act on.
  async function askersOn(id: string, slot: number, projectPath: string, by: 'branch' | 'card', name: string, from: string | null): Promise<boolean> {
    return id !== from && ledger.worker(id, slot) === null && worksOn(id, projectPath, by, name);
  }

  // Main's own command put the work in: each of the asker's panes on that branch or card released, or
  // kept for what auto-release.ts says, a line each. One at a time, so two releases never race over one
  // throwaway worktree. Nothing on it answers nothing. The pane the command ran in is never one: its
  // own land or move is waiting on this answer.
  async function landed(slot: number, projectPath: string, by: 'branch' | 'card', typed: string, from: string | null): Promise<SessionReply> {
    const name = by === 'card' ? wholeCardId(projectPath, typed, ports.pool.board) : typed;
    if (isRefused(name)) return refused(name.refused);
    const lines: string[] = [];
    for (const id of ledger.openPaneIds()) {
      if (await askersOn(id, slot, projectPath, by, name, from)) lines.push(await letGo(id, by === 'branch' ? `${name} merged` : 'card finished'));
    }
    return answered(lines.join('\n'));
  }

  // One worker whose work is in: released, or kept for `pane finish`, and which.
  async function letGo(id: string, why: string, verdict = releaseVerdict(ledger.look(id))): Promise<string> {
    const released = verdict.release ? await ledger.release(id) : { refused: verdict.why };
    if (isRefused(released)) {
      ledger.keepWithWorkIn(id);
      return `kept ${id}: ${released.refused}`;
    }
    ports.released(id, why, released.output);
    return `released ${id}`;
  }

  // The worker of a card whose pull request the app saw merge (columns/merge-ends.ts), by whatever hand.
  // Unlike `landed`, nothing names the pane that merged it: one with background work may be running that very
  // `pr land`, which has the checkout to bring up to date and a report to wake it for.
  async function closeMerged(id: string, title: string): Promise<void> {
    if (!ledger.openPaneIds().includes(id)) return;
    const verdict = releaseVerdict(ledger.look(id));
    await letGo(id, `the pull request of "${title}" merged`, verdict.release && ledger.hasBackgroundWork(id) ? { release: false, why: 'it has background work running' } : verdict);
  }

  // `pr land` found the branch conflicts with its base: the first of the asker's agents on it is asked
  // to resolve it, as main's own send would ask, never the pane the land runs in. One only, since
  // two agents resolving in one worktree write over each other.
  async function conflicted(slot: number, projectPath: string, branch: string, pullRequest: string, from: string | null): Promise<SessionReply> {
    for (const id of ledger.openPaneIds()) {
      if (!ports.agentIn(id) || !(await askersOn(id, slot, projectPath, 'branch', branch, from))) continue;
      const sent = await ledger.send(id, slot, projectPath, `Pull request ${pullRequest} conflicts with its base branch.`
        + ' Fetch the base and merge it into your branch, never a rebase. Resolve each conflict so that both sides\' changes'
        + ' hold, run the project\'s checks and push. When the two sides contradict each other and nothing says which one'
        + ' holds, abort the merge, push nothing, and say in your report which file and what they disagree on.');
      if (!isRefused(sent)) return answered(`asked ${id} to resolve the conflict on ${pullRequest}`);
    }
    return answered('');
  }

  return { finish, landed, closeMerged, conflicted };
}
