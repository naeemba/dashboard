import type { Refused, ShipRequest, ShipResult, WorktreeEntry } from '../../shared/app/bridge';
import { NO_CHOICE, type WorkerChoice } from '../../shared/workers/worker-choice';
import { terminalId } from '../../shared/panes/terminals';
import { isRefused } from '../actions/action';
import { ruledKind } from '../workers/ruled-kind';
import type { WorktreeHeld } from '../workers/worktree-held';
import type { LogDraft } from '../../shared/app/log-entry';
import { failureText } from '../../shared/errors/failure';
import { projectForge } from '../app/forge';
import { git, runProgram } from '../app/git';
import { baseBranch, type BaseBranch } from '../app/base-branch';
import { isManagerPath } from '../../shared/manager/manager';
import { blockingChanges } from './ship';
import { agentWorkPrompt, LOOK_BY_RECIPE, workPrompt } from './work-prompt';
import { fastForwardCheckout } from '../command/fast-forward-checkout';
import { answering } from '../command/gh-answer';
import { namedFiles } from '../../shared/ship/named-files';
import { entryForCard } from './worktree-store';
import { cardBrief, inFlightBranches } from './card-brief';
import { previewRecipe } from '../workers/project-brief';
import { reviewsByName, type Board } from '../../shared/board/board';
import { fetchOnce, fetchFailure, type ShipWorktree, type ShipWorktreeRequest } from '../actions/worktree/make';

// A card moved into Ship: the worktree, the branch and the pane. Out of main.ts because
// main had reached its 600-line ceiling; what it needs from there is the records and the panes, handed
// over as ports. The decisions inside are ship.ts's and are tested there.

export type ShipPorts = {
  worktrees(): readonly WorktreeEntry[];
  recordWorktree(entry: WorktreeEntry): WorktreeEntry;
  // worktree.make's card kind: a new branch off <remote>/<base>, in the folder every worktree goes in.
  makeWorktree(request: ShipWorktreeRequest): Promise<ShipWorktree>;
  // A free worker for the card's agent, or a new one; slot-panes.ts says how it picks.
  attachPane(entry: WorktreeEntry, slot: number, prompt: string, choice?: WorkerChoice): Promise<ShipResult>;
  // The agent of the runner's the rules name for the project's workers, null for a Claude's. The second starts it
  // on the card, in a sandbox and in the card's worktree, which it makes when there is none.
  workerAgent(projectPath: string): string | Refused | null;
  startAgentOnCard(projectPath: string, cardId: string, prompt: string): Promise<{ output: string } | Refused>;
  // Whether a card shipped in the project bumps its version: its projects.yaml entry, off by default.
  bumpsVersion(projectPath: string): boolean;
  // settings.review.autoLoop: whether the app starts a review once the card's pull request opens.
  autoLoop(): boolean;
  // The project's board, which the card and what else is in flight are read from for the prompt.
  board(projectPath: string): Board;
  // The worker at work in a worktree, if one is (agent-in-worktree.ts), and the refusal saying so
  // (worktree-held.ts).
  worktreeHeld(worktree: string, except?: string): WorktreeHeld | undefined;
  dropDeadWorktrees(): void;
  forgetReview(cardId: string): void;
  // Ships in one project run one after another, never together; ship.ts says why.
  queue<T>(projectPath: string, run: () => Promise<T>): Promise<T>;
  // The app log, for what a ship goes on past: a checkout its fast-forward left behind.
  log(draft: LogDraft): void;
};

export function shipFlow(ports: ShipPorts): (request: ShipRequest) => Promise<ShipResult> {
  // The cards whose ship is running right now. Two ships of one card both get past the already-shipped
  // check before either has recorded anything, and the second record replaces the first: two branches
  // and two folders on disk, and the one nothing points at can neither be seen nor removed from inside
  // the app.
  const shippingCards = new Set<string>();
  // Read at each ship, so a hand edit of projects.yaml or the settings screen holds from the next one.
  // Not async: a board that fails to read throws here, in the ship's try, rather than as a rejection
  // nobody awaits while the worktree is made.
  function prompt(projectPath: string, cardId: string, base: BaseBranch, inSandbox = false): Promise<string> {
    const board = ports.board(projectPath);
    const inFlight = inFlightBranches(board, cardId);
    const files = Promise.all(inFlight.map(async (other) => ({ ...other, files: await branchFiles(projectPath, base, other.branch) })));
    return Promise.all([files, projectForge(projectPath, runProgram)])
      .then(([withFiles, forge]) => {
        const recipe = previewRecipe(projectPath);
        const brief = [cardBrief(board, cardId, base, withFiles), recipe === '' ? '' : LOOK_BY_RECIPE, recipe].filter((part) => part !== '').join('\n\n');
        const bumps = ports.bumpsVersion(projectPath);
        return inSandbox ? agentWorkPrompt(bumps, base, forge, brief) : workPrompt(cardId, bumps, base, forge, ports.autoLoop() && reviewsByName(board), brief);
      });
  }

  // What a ship asks before it makes a worktree, whoever is to work in it: nothing uncommitted in the checkout,
  // and a base fetched now. The caller holds the project's queue.
  async function freshBase(projectPath: string): Promise<BaseBranch | Refused> {
    const dirty = blockingChanges(await git(['status', '--porcelain', '--untracked-files=no'], projectPath));
    if (dirty.length > 0) return { refused: `uncommitted changes in the checkout (${namedFiles(dirty)}) — commit or stash them first` };
    const base = await baseBranch(projectPath);
    // Capped like the throwaway's, since the queue is held: a stalled connection would otherwise keep
    // every later ship, review and `pane run --worktree` in this project waiting with no answer.
    try {
      await fetchOnce(git, projectPath, [base.remote, base.branch]);
    } catch (error) {
      return { refused: `fetching ${base.remote} ${base.branch} failed: ${fetchFailure(error)}` };
    }
    return base;
  }

  // The whole ship, in the order the design doc sets out. Each step's failure stops the flow and comes
  // back as a message the board's status bar prints; everything before it is left as it was. Every git
  // command below runs with the project's queue held, so nothing else here is touching this repository.
  async function runShip(request: ShipRequest): Promise<ShipResult> {
    const { projectPath, cardId, title, slot } = request;
    const base = await freshBase(projectPath);
    if (isRefused(base)) return { ok: false, message: base.refused };
    // The checkout on the base branch is brought up to it as `pr land` brings it, by the same call.
    // The worktree comes off <remote>/<base> either way, so a checkout left behind stops nothing: the
    // ship goes on, and the log says which checkout stayed behind and why.
    const forwarded = await fastForwardCheckout(answering('git'), projectPath, base.remote, base.branch, { fetch: false });
    if (forwarded.behind) ports.log({ level: 'warn', kind: 'ship', project: projectPath, message: forwarded.line });

    // Started beside the worktree rather than after it: the diffs only read objects, and the queue is held.
    const brief = prompt(projectPath, cardId, base);
    const { branch, worktreePath } = await ports.makeWorktree({ projectPath, title, cardId, base });

    // Recorded the moment the folder is on disk, and before the pane, so a worktree that exists is always
    // one the worktree list can show you and remove. An orphan worktree nothing knows about is the thing
    // that piles up unseen.
    //
    // The branch gets no board commit. The card's columns are the remote's default branch's, moved by the app (Doing
    // when the agent starts, then from the pull request); a card file on the branch rides the merge into
    // main and puts the card back in whatever column the branch said (ship-decision-3).
    const entry = ports.recordWorktree({
      cardId, title, projectPath, branch, worktreePath, pane: null, startedAt: new Date().toISOString(),
      reviewing: false,
    });
    return ports.attachPane(entry, slot, await brief, request.choice);
  }

  // The same onto an agent of the runner's. The project's queue is let go before the start, which takes it for
  // itself while it makes the worktree.
  async function shipToAgent({ projectPath, cardId, title, slot, choice = NO_CHOICE }: ShipRequest, agent: string | Refused, hasWorktree: boolean): Promise<ShipResult> {
    const kind = ruledKind({ as: null, choice }, agent);
    if (isRefused(kind)) return { ok: false, message: kind.refused };
    const base = hasWorktree ? await baseBranch(projectPath) : await ports.queue(projectPath, () => freshBase(projectPath));
    if (isRefused(base)) return { ok: false, message: base.refused };
    const started = await ports.startAgentOnCard(projectPath, cardId, await prompt(projectPath, cardId, base, true));
    if (isRefused(started)) return { ok: false, message: started.refused };
    const entry = entryForCard(ports.worktrees(), cardId);
    // Taken back in the moment since, by hand.
    if (entry === undefined || entry.pane === null) return { ok: false, message: `"${title}" was started and has no pane any more` };
    return { ok: true, entry, pane: terminalId(slot, entry.pane) };
  }

  return async function shipCard(request: ShipRequest): Promise<ShipResult> {
    const { projectPath, cardId, title, slot } = request;
    // The board already declines to ship from the manager's page. This is the second lock, for a caller
    // that gets past it: with no project behind it, git would run in whatever folder the app started in.
    if (isManagerPath(projectPath)) return { ok: false, message: `"${title}" is on the manager's board, which has no repository to ship from` };
    ports.dropDeadWorktrees();
    // A card being shipped is a card whose last review, if it had one, is over. Left marked, the pull
    // request this ship goes on to open would never be reviewed for the rest of the run, with nothing
    // saying why. This is half the mark; the other half is `reviewing` on the record, cleared below.
    ports.forgetReview(cardId);

    // Already shipped, and still being worked on — a second worktree for the same card is the mistake
    // the record exists to catch. The pane on the record is not the question: a record keeps naming its
    // pane after the agent exits, so Enter on the worktree list still lands on the shell it left behind,
    // and a worker `pane run --in` put in the worktree is on no record at all. What refuses the ship is an
    // agent actually at work in there, in any pane.
    const existing = entryForCard(ports.worktrees(), cardId);
    const holding = existing && ports.worktreeHeld(existing.worktreePath);
    if (holding) return { ok: false, message: `"${title}" is already shipped on ${existing.branch}, and ${holding.refused}` };

    // Two ships of one card are a mistake and are refused. Two of different cards in one project are
    // both wanted, so the second waits behind the first rather than racing it onto git's index lock.
    if (shippingCards.has(cardId)) return { ok: false, message: `"${title}" is already being shipped` };
    shippingCards.add(cardId);
    try {
      const agent = ports.workerAgent(projectPath);
      if (agent !== null) return await shipToAgent(request, agent, existing !== undefined);
      return await ports.queue(projectPath, async () => {
        if (!existing) return runShip(request);
        // An existing record that got past the refusal is a card nothing is running for: a ship that
        // stopped part way — the project closed mid-ship, or a step failed after the worktree was made —
        // or one whose agent has since exited. Either way the worktree is there and only the agent is
        // missing. Queued like a first ship so that its pane is picked after a first ship in flight
        // has attached its own, not at the same moment; the base-branch read itself takes no lock.
        // `reviewing: false` is the other half of the forget above. A record that was the review keeps
        // the flag through this spread otherwise, and the sweep skips the card for good: the pull
        // request this ship opens is never reviewed, with nothing on screen saying why.
        return ports.attachPane({ ...existing, reviewing: false }, slot, await prompt(projectPath, cardId, await baseBranch(projectPath)), request.choice);
      });
    } catch (error: unknown) {
      return { ok: false, message: `ship failed: ${failureText(error)}` };
    } finally {
      // In a finally, so a step that throws cannot leave the card locked for the rest of the run with
      // nothing on screen able to clear it.
      shippingCards.delete(cardId);
    }
  };
}

// The files a branch changes off the base: the local branch, which a worktree here commits to, else
// the remote's, for a card shipped from another machine; null when neither is here. The range starts
// with the remote's name, so a branch typed as `--output=x` is never read as an option.
async function branchFiles(projectPath: string, base: BaseBranch, branch: string): Promise<string[] | null> {
  for (const tip of [branch, `${base.remote}/${branch}`]) {
    const files = await git(['diff', '--name-only', `${base.remote}/${base.branch}...${tip}`], projectPath).then((output) => output.split('\n').filter(Boolean), () => null);
    if (files !== null) return files;
  }
  return null;
}
