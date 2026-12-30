import { BOARD_FOLDER_PATH, boardFolderPath, boardsWhenChanged, peekCard, readBoard } from '../board/board-store';
import { isCardSetAside } from '../board/board-files';
import { awaitsReview, columnUnclear, followedPullRequest, intoReview, isCancelled, isReviewedByApp, reviewHeldBack, reviewPrompt, reviewRefused, worktreeKept } from './review';
import { failureText } from '../../shared/errors/failure';
import { allCards, cardById, hasPullRequestSettings, REVIEW_COLUMN, reviewColumnIndex, reviewsByName, type Board } from '../../shared/board/board';
import { COLUMN_SETTINGS_FILE } from '../../shared/board/column-type';
import type { CardMoveAnswer, Refused, ShipResult, WorktreeRemoval, WorktreeEntry } from '../../shared/app/bridge';
import type { WorktreeHeld } from '../workers/worktree-held';
import { isRefused, needless } from '../actions/action';
import type { CardFollowAnswer } from '../actions/card/follow';
import { entryForCard } from './worktree-store';
import { notOpenRefusal } from './ship';
import type { Forge } from '../app/forge';
import { dirtyWaitNotice, dirtyWaits } from './dirty-wait';
import { namedFiles } from '../../shared/ship/named-files';
import { terminalId } from '../../shared/panes/terminals';
import { isCommandOn } from '../../shared/features/features';
import type { Ended } from './pull-request-ended';
import type { DraftMark } from './review-mark';
import {
  heldNotices, otherBranchHold, restartRefusedNotice, reviewHeldNotice, reviewRestartedNotice, reviewStartedNotice, reviewStoppedNotice, sandboxedHold, workingRefusal,
} from './review-notices';
import type { LoopProgress } from './review-finished';
import { restartChoice } from './review-restart';
import type { MainNotice } from '../messages/notice';

// The second half of a ship, in the order it happens. An agent that has put a pull request number on
// its card is finished, so the card lands in Review, the worktree the work was written in is thrown
// away, and a fresh one is cut from the same branch in the same folder with an agent reviewing the
// pull request rather than writing it.
//
// Its own file rather than another sixty lines of main.ts, which was already within sight of the size
// this project holds a file to. What is left there is the handful of questions only main can answer:
// which worktrees exist, which page a project is open on, which panes are free, and the git and pane
// steps themselves — every one of which is a step a ship already takes.

export type ReviewPorts = {
  // Every worktree the app has made, read fresh each tick: a ship or a removal between two ticks
  // changes it, and a list captured once would go on offering a card whose folder has gone.
  worktrees: () => readonly WorktreeEntry[];
  // The page a project is open on, or -1 when it is not open at all.
  slotOf: (projectPath: string) => number;
  // Whether an agent is still working in this pane. Not whether one is running: the pane is `exec
  // claude`, and Claude Code sits at its prompt when the card is done rather than exiting, so "a
  // process is there" would be true until somebody closed the pane by hand and no review would ever
  // start by itself. Working is read off the pane's screen, which only the renderer can see;
  // slot-panes.ts says how the answer gets there.
  agentWorksIn: (slot: number, pane: number | null) => boolean;
  // What that pane's agent waits on when it works only because it is paused (worker-roster.ts's
  // waitingText of its last stop), or null when it is at work in a turn or not at work at all.
  pausedOn: (slot: number, pane: number | null) => string | null;
  // The worker at work in a worktree other than `except`, if one is (agent-in-worktree.ts), and the
  // refusal saying so (worktree-held.ts).
  worktreeHeld(worktree: string, except?: string): WorktreeHeld | undefined;
  // Whether any pane still has a shell standing in this folder — opened there, moved there with `cd`,
  // or running a program there that it started from somewhere else.
  // A finished card's worktree waits until this is false: the review pane you are typing a follow-up
  // into, a dev server you started there, or an nvim with unsaved edits, never has its folder taken
  // away underneath it.
  shellLivesIn: (worktreePath: string) => Promise<boolean>;
  // Never forced: what an agent left uncommitted exists nowhere else.
  removeWorktree: (worktreePath: string) => Promise<WorktreeRemoval>;
  // The worktree's untracked files moved out beside it when they are all that is in the way, and the
  // way to put them back (untracked-carry.ts), so the swap carries them across.
  setAsideUntracked: (worktreePath: string) => Promise<{ files: string[]; restore: () => Promise<void> }>;
  // A line to the project's main, a turn of its own unless it is information only: a review
  // started, one held that nobody is waiting on (review-notices.ts), or one waiting on a dirty
  // worktree that nobody is about to commit (dirty-wait.ts). Nothing when the project is not open.
  tellMain: (projectPath: string, notice: MainNotice) => void;
  now: () => number;
  // Check the branch out again at the same path. No new branch and no base: the branch is already
  // there with the pull request on it, and everything the agent pushed is on it already.
  addWorktree: (entry: WorktreeEntry) => Promise<unknown>;
  // Record the worktree and start the agent on it, answering the way a ship does — with the record it
  // wrote, or with the message saying which step refused.
  startReview: (entry: WorktreeEntry, slot: number, prompt: string) => Promise<ShipResult>;
  // The pane's session is being replaced, from the swap to the review's start: nothing is typed into
  // it until the call this answers (pane-handovers.ts).
  replacing: (pane: string, why: string) => () => void;
  // Run this with the project's git queue held — the same queue the ships use, so a review and a ship
  // of two different cards in one repository cannot land on git's index lock together.
  queue: <T>(key: string, run: () => Promise<T>) => Promise<T>;
  // Write the project's board. Main's watcher is not told, so the screen still redraws from it.
  writeBoard: (projectPath: string, board: Board) => void;
  // A finished card noticed: card.move into Review with source 'automatic', which starts the loop
  // through `review` below only when settings review.autoLoop is on (column-entry.ts).
  arrived: (entry: WorktreeEntry) => Promise<CardMoveAnswer>;
  // Whether the review may merge its pull request (landsPullRequest), read at each start so a change on
  // the settings screen or in projects.yaml holds for the next review.
  landsPullRequest: (projectPath: string) => boolean;
  // Whether this pull request's review loop already finished at its head commit, asked of the project's
  // forge (forge.ts) before the sweep's own start. False when the forge's CLI cannot say.
  reviewFinished: (projectPath: string, pullRequest: number) => Promise<boolean>;
  // How far the loop of a review started at `since` got (loopProgressOn), asked when its agent dies.
  loopProgress: (projectPath: string, pullRequest: number, since: number) => Promise<LoopProgress | null>;
  // Whether the pull request already merged or closed (pull-request-ended.ts), asked at every start in
  // `review` below, which every door reaches. Null when open, or when the forge cannot say.
  pullRequestEnded: (projectPath: string, pullRequest: number) => Promise<Ended | null>;
  // The branch the pull request is on, asked with it. Null when the forge cannot say.
  pullRequestBranch: (projectPath: string, pullRequest: number) => Promise<string | null>;
  // Whether the card is on a run of its column (column-runs.ts), or one waits in the queue: its worktree and
  // agent are not the sweep's.
  runOn: (cardId: string) => boolean;
  // Whether the card's review waits in the pane pool's queue: one the person asked for is not held.
  reviewQueued: (cardId: string) => boolean;
  // GitHub or GitLab (forge.ts), for which loop the prompt runs and how it waits and lands.
  forgeOf: (projectPath: string) => Promise<Forge>;
  // Why the review loop (pr-loop.js on GitHub, /mr-loop on GitLab) cannot run, or null when it is
  // installed and current (reviewLoopMissing). Asked at each start, so installing it lets the next
  // start through without a restart.
  loopMissing: () => string | null;
  // Settings review.autoLoop: whether the sweep's move into Review starts the review (column-entry.ts).
  // Off, a held review never starts by itself, so nothing may promise main that it will.
  autoLoop: () => boolean;
  // The installed pr-loop.js a GitHub review calls by path (loopWorkflow).
  workflow: string;
  // A GitHub review's draft flag, made before its agent starts and undone when the start then fails,
  // and its start comment, posted once it has started (review-mark.ts).
  markStarted: (projectPath: string, pullRequest: number) => Promise<DraftMark>;
  unmarkStarted: (projectPath: string, pullRequest: number, mark: DraftMark) => Promise<void>;
  commentStarted: (projectPath: string, pullRequest: number) => Promise<void>;
  // A start under way: the installed review loop asked whether it is current, and the status bar told
  // when it is not (review-loop-install.ts). Not awaited; it never refuses.
  loopChecked: () => void;
  // card.review for a review that was only early or whose agent died: the start again, through the pane
  // pool, which calls `review` below once a worker slot is free. `byHand` as that start was asked.
  retry: (cardId: string, byHand: boolean) => Promise<unknown>;
  // card.follow for one card: the project's forge (forge.ts) asked for the pull request on its
  // branch, the number recorded and the card moved into Review when one is open, as the pull request
  // sweep does on its next tick. Throws when the forge's CLI cannot answer.
  follow: (projectPath: string, id: string) => Promise<CardFollowAnswer | Refused>;
};

// The pull request this card's work opened, or null while there is none yet. That number is the whole
// signal: a card that has a pull request has done the work, whatever column it was left in, and one
// that never gets that far has none, so a card that failed is left alone rather than reviewed. Two
// sources, in this order: the number card.follow found from the branch and put on the project's card
// while it sits in Review or past it (followedPullRequest), then any number already on the worktree's
// own board.
// Agents no longer write one there, so a worktree number only arrives with the base the ship cut from.
//
// peekCard rather than readBoard: readBoard moves a board file it cannot parse aside, and in a
// worktree that file is tracked and committed. A sweep running on a timer must not delete a branch's
// board because the agent in it wrote a broken one.
//
// The working copy, and not `git show HEAD:` of the same path: a worktree can be dirty long after the
// pull request opens — `/start-task` keeps going with the /simplify pass and follow-up commits — so the
// swap has to survive that anyway, and a `git show` per in-flight worktree on a five-second timer would
// cost more than the refusal it spares. swapWorktree is where a dirty worktree is handled.
//
// The followed number comes first because a number on the worktree's board can be an earlier pull
// request's: card.follow keeps it on a card it sends back to Doing, and a re-ship cuts the worktree from
// a base that carries it. For the same reason, on a card before Review, a worktree number equal to the
// project card's own is not counted: nobody writes one there, so it can only be that closed pull
// request, and reviewing it would run the review loop at it in the window before card.follow sees the new
// one. A card in Review or past it never reaches that check: followedPullRequest answers for it.
// `project` is the project's board as the caller already read it, or null.
function finishedIn(entry: WorktreeEntry, project: Board | null): number | null {
  const followed = project === null ? null : followedPullRequest(project, entry.cardId);
  // An agent in the sandbox writes its worktree's board, so the number there is only what it says.
  if (followed !== null || entry.sandboxed) return followed;
  const written = peekCard(entry.worktreePath, entry.cardId)?.pullRequest ?? null;
  if (written === null) return null;
  return project !== null && cardById(project, entry.cardId)?.pullRequest === written ? null : written;
}

// The project's board, or null when it cannot be read at all. Null is not "no card here": a board the
// sweep cannot open says nothing about whether the card has been reviewed, and the guard below leaves
// the card alone rather than acting on an answer it does not have. A board that opens but does not
// mention the card is the same silence, said by awaitsReview instead.
function projectBoard(projectPath: string): Board | null {
  try {
    return readBoard(projectPath).board;
  } catch {
    return null;
  }
}

// Whether the card is still in the column that `kept`, the board the sweep keeps between ticks, has it in.
// A card file saved in place is not on that board yet, and the worktree of a card taken back out of Done
// would be removed, or a card just cancelled moved into Review (board-decision-36).
function isStillWhereKept(kept: Board, entry: WorktreeEntry): boolean {
  const now = projectBoard(entry.projectPath);
  const columnOf = (board: Board) => board.columns.find((column) => column.cards.some((card) => card.id === entry.cardId));
  return now !== null && columnOf(now)?.name === columnOf(kept)?.name;
}

// The app's own move on a project's board. Deliberately not remembered the way board:write is: the
// screen has not heard of this change, so main's watcher has to read it back as somebody else's write
// and redraw — the same path a card moved from the `board` command takes.
function editProjectBoard(ports: ReviewPorts, projectPath: string, edit: (board: Board) => Board | null): void {
  try {
    const next = edit(readBoard(projectPath).board);
    // Null is the edit having nothing to do. The file's bytes and its mtime are left alone, so no
    // board is redrawn for a move that did not happen.
    if (next) ports.writeBoard(projectPath, next);
  } catch {
    // A board that cannot be read or written. The review itself is unaffected, and the worktree list
    // still says where this card's work went.
  }
}

// How a swap ended: the pane the review started in, or why it did not. `message` is what to say on
// the card, and `dirty` the uncommitted files it stopped on, which is whether the next tick should try
// this card once more.
//
// Those are two questions rather than one because a dirty worktree answers them differently from
// every other refusal: it is not a review that failed, it is a review that is early.
type Refusal = { message: string; dirty: readonly string[] };
type Swap = { pane: string; mark: DraftMark | null } | Refusal;

// A review restarted after its agent died (review-restart.ts): the death, and whether it starts at re-review.
type Restart = { after: string; rereview: boolean };

// What a refused removal says on the card: the branch and its files when git refused on uncommitted
// files, the removal's own words otherwise. `then` and `otherwise` are what happens next in each case,
// which is all that differs between the two callers.
function refusal(entry: WorktreeEntry, removed: WorktreeRemoval, then: string, otherwise: string): string {
  return removed.dirty.length > 0
    ? `uncommitted changes in ${entry.branch} (${namedFiles(removed.dirty)}), ${then}`
    : `${removed.message}; ${otherwise}`;
}

// Null once the worktree is on the default branch again, for startSwapped to start the review in.
async function swapWorktree(ports: ReviewPorts, entry: WorktreeEntry): Promise<Refusal | null> {
  // Not forced. What is uncommitted in a worktree exists nowhere else, and an agent that left
  // something behind is exactly the case worth stopping for — the card still lands in Review, and the
  // line on it names the branch to go and look at.
  // Untracked files alone do not stop it: they are moved out, and back in once the branch is checked
  // out again (ship-decision-8). A removal refused for anything else puts them back where they were.
  const carried = await ports.setAsideUntracked(entry.worktreePath);
  const removed = await ports.removeWorktree(entry.worktreePath).catch(async (error: unknown) => {
    await carried.restore();
    throw error;
  });
  if (!removed.ok) {
    await carried.restore();
    // Not tried again: a lock or a board edit origin lacks does not pass by itself, so the line on the
    // card says how the review starts once it is dealt with.
    //
    // Uncommitted files are usually the agent's own last commit still being made: the pull request is
    // open, and the agent goes on committing fixes to it, so there is always a window where a change
    // is on disk and its commit is not — and git will not give up a worktree with a change in it. A
    // moment later it would. So the card is asked about again on the next tick rather than written off
    // for the rest of the run.
    //
    // A worktree that stays dirty — an agent that really did walk away mid-change — is the price, and
    // this paragraph is the only thing that names it. Unmarked, the card runs the whole of sweepOne
    // again every five seconds for as long as the app is open: the branch's board read and parsed,
    // the project's read and parsed three times over, and one `git status`. The two board writes and
    // the removal are never reached — the card is already in Review and already carries this line, so
    // both edits come back null — which is what keeps it to reads.
    //
    // Small reads on a five-second timer, against a pull request that would otherwise sit unreviewed
    // until somebody restarted the app. If a board ever grows big enough for that to be felt, the
    // thing to do is ask git whether the worktree is dirty before the mark rather than after, not to
    // go back to writing the card off.
    //
    // The files are named. This is the one line the sweep writes again on every tick, and reviewRefused
    // only recognises a repeat by matching the whole sentence, so a new line lands each time the set
    // of files changes. The swap is only tried while the worker is idle, when it rarely does, and a
    // line naming nothing sent somebody to `git status` in five worktrees to find one AGENTS.md.
    const message = refusal(entry, removed, 'waiting for the commit', `board review ${entry.cardId} starts the review once that is dealt with`);
    return { message, dirty: removed.dirty };
  }
  await ports.addWorktree(entry);
  await carried.restore();
  return null;
}

// Outside the project's worktree queue: the mark has no worktree to guard, and gh's retries held every
// other ship and worktree in the project for minutes while GitHub was down.
// A restart goes by the first start's draft mark (`restart.mark`): marked again, the pull request that
// start made a draft would read as the person's and never be marked ready.
async function startSwapped(
  ports: ReviewPorts, entry: WorktreeEntry, pullRequest: number, slot: number, restart?: { rereview: boolean; mark: DraftMark | null },
): Promise<Swap> {
  const forge = await ports.forgeOf(entry.projectPath);
  // Last before the start, so a swap refused on a dirty worktree, tried again every tick, marks nothing.
  // gh missing altogether is a flag not read, which the agent reads again at the close.
  const mark = restart !== undefined ? restart.mark
    : forge === 'github' ? await ports.markStarted(entry.projectPath, pullRequest).catch((): DraftMark => 'could not read the draft flag')
    : null;
  const started = await ports.startReview(
    // The worktree was made again with its packages, so nothing of its set-up is left to the next agent.
    { ...entry, pane: null, reviewing: true, toSetUp: undefined },
    slot,
    reviewPrompt(entry.cardId, pullRequest, entry.projectPath, ports.landsPullRequest(entry.projectPath), forge, ports.workflow, mark, restart?.rereview),
  );
  if (mark === null) return started.ok ? { pane: started.pane, mark } : { message: started.message, dirty: [] };
  if (!started.ok) {
    await ports.unmarkStarted(entry.projectPath, pullRequest, mark).catch(() => undefined);
    return { message: started.message, dirty: [] };
  }
  // Not awaited: nothing reads the comment, and gh's retries on a failing GitHub held the start notice
  // to main, and the queue's starting slot, for minutes.
  void ports.commentStarted(entry.projectPath, pullRequest).catch(() => undefined);
  return { pane: started.pane, mark };
}

// The worktree of a card whose pull request merged, removed and the branch kept. Not forced: anything
// uncommitted in it exists nowhere else. When git refuses, the card says so, once.
async function clearWorktree(ports: ReviewPorts, entry: WorktreeEntry): Promise<void> {
  const removed = await ports
    .queue(entry.projectPath, () => ports.removeWorktree(entry.worktreePath))
    .catch((error: unknown) => ({ ok: false, message: failureText(error), dirty: [] as string[] }));
  if (removed.ok) return;
  // Asked once per card per run, so a refusal that is not a work change says where the removal goes
  // from here too.
  const reason = refusal(entry, removed, 'remove it from the worktree list', 'remove it from the worktree list once that is dealt with');
  editProjectBoard(ports, entry.projectPath, (board) => worktreeKept(board, entry.cardId, reason));
}

export type ReviewSweep = {
  // Every worktree the app made, asked whether the agent in it has opened a pull request yet, and
  // whether a card past Review still has a worktree to clear. One
  // small file read and parsed per in-flight worktree per call — there is no watcher, because the
  // folder to watch is one nothing on screen is looking at and it comes and goes with the card.
  run: () => Promise<void>;
  // This card is being shipped again, so whatever its last review was is over.
  forget: (cardId: string) => void;
  // The review loop for one shipped card, started now: card.review's whole job. Refused, with why,
  // for a card with no worktree, no pull request yet, an agent still working, or a review running.
  // `byHand` when a person or a session with their rights asked: only that starts one on a branch that
  // an agent in the sandbox worked on (workers-decision-26). Left out, it is the app's own.
  review: (cardId: string, byHand?: boolean) => Promise<{ output: string } | Refused>;
  // The reviews being started, which can take minutes: the card's worktree has no record until its
  // packages are in, so this is what says that nobody else may be put there.
  starting: () => { cardId: string; worktreePath: string }[];
  // Why the app does not start this card's review by itself, said once to its main and on the card; null
  // when it may. Asked before the start is queued, and by `review` again as it begins.
  holdBack: (cardId: string) => Refused | null;
  // This card's queued review was dropped or withdrawn, so the sweep's mark on it comes off: left on,
  // the next review a person starts would be taken for the sweep's.
  unqueued: (cardId: string) => void;
  // The agent in this pane ended at work, with why (session-requests.ts's `ended`): a review's is
  // restarted once before its loop finishes (review-restart.ts).
  agentEnded: (paneId: string, why: string) => Promise<void>;
};

export function reviewSweep(ports: ReviewPorts): ReviewSweep {
  // Cards a review has already been started for, or tried for and refused. Asked only once a card is
  // known not to be past Review, so a reviewed card is still seen reaching Done. Kept for the run
  // rather than on the record, because the record only changes when the swap works: one that stopped
  // short leaves the old entry exactly as it was, and without this the sweep would find the same
  // finished card on the next tick and spawn git at it again for as long as the app is open.
  //
  // The one refusal that comes back off is a worktree with uncommitted files in it. That is the agent
  // still finishing rather than a review that failed, and swapWorktree says why it is the exception.
  const reviewed = new Set<string>();
  // Cards whose worktree the sweep has nothing more to do with this run: removed or refused once a
  // card is past Review, or a card deleted from its board. Apart from `reviewed` because a card is
  // marked that when its review starts, and that card's worktree is the one to remove once it reaches
  // Done: one set for both kept every reviewed card's folder on disk until the app restarted.
  const settled = new Set<string>();
  // How long each card's review has stood on a dirty worktree with its worker idle.
  const waits = dirtyWaits();
  const sweptBoards = boardsWhenChanged();
  // The holds main was told of, so each reason is said once.
  const held = heldNotices();
  // A review is a worker, and reads and answers its card through the board's command: with either
  // turned off for the project the sweep starts none, and marks nothing, so it does once both are on.
  const takesReviews = (projectPath: string) => isCommandOn('pane', projectPath) && isCommandOn('board', projectPath);
  // Whether a review held now starts by itself once the hold ends: the sweep's move starts one only
  // with the loop on and no agent in the sandbox on the branch, a start by hand stopped on a dirty
  // worktree is retried either way, and a card already marked is not retried at all.
  const startsBySweep = ({ cardId, sandboxed, projectPath }: WorktreeEntry): boolean => takesReviews(projectPath) && (retries.get(cardId) === true || (!sandboxed && (ports.autoLoop() || retries.has(cardId)))) && !reviewed.has(cardId);
  // `key` is what makes a hold the same one told before, the reason itself unless it names otherwise.
  // `passes`: whether the hold ends by itself (reviewHeldNotice).
  function tellHeld(entry: WorktreeEntry, pullRequest: number | null, reason: string, passes: boolean, key = reason): void {
    if (held.due(entry.cardId, key)) ports.tellMain(entry.projectPath, reviewHeldNotice(entry.title, pullRequest, reason, passes));
  }

  // A board found out of date is let go, so the next tick acts on the card's new column instead of
  // finding it moved again every five seconds.
  function isStillThere(kept: Board, entry: WorktreeEntry): boolean {
    const isThere = isStillWhereKept(kept, entry);
    if (!isThere) sweptBoards.forget(entry.projectPath);
    return isThere;
  }

  // One card, start to finish. Every guard in it runs before the first await, and so does the mark,
  // so the whole list can be walked at once, and a run can start while the last one is still out,
  // without two of them starting the same card.
  // `boardOf` is the run's one read of each project's board, shared by every worktree in it.
  async function sweepOne(entry: WorktreeEntry, boardOf: (projectPath: string) => Board | null): Promise<void> {
    if (settled.has(entry.cardId) || ports.runOn(entry.cardId)) return;
    // Panes belong to an open project. A project closed right now is not a refusal: nothing is marked,
    // and the sweep finds the card again the moment it is opened.
    const slot = ports.slotOf(entry.projectPath);
    if (slot === -1) return;
    // The pull request number is not the agent being done. `/start-task` opens the pull request and
    // keeps going — the /simplify pass this repo asks for, a follow-up commit, its own summary — so
    // taking the folder away here kills the shell before `git push` runs and the fix never reaches the
    // pull request the review is about to merge. Nothing is marked, so the sweep picks the card up
    // the moment the agent stops working.
    if (ports.agentWorksIn(slot, entry.pane)) {
      waits.clear(entry.cardId);
      // An agent only paused has ended its turn, often with its report sent, and holds the review on
      // whatever it left running: main is told what, once, rather than left to wonder why no review
      // started. Not for a review's own agent, nor a card that is not waiting on one.
      // The boards are read only for a reason not yet told: a pause can hold for half an hour.
      // Nor one no start follows, which a notice would promise.
      if (entry.reviewing || entry.pane === null || !startsBySweep(entry)) return;
      const pause = ports.pausedOn(slot, entry.pane);
      if (pause === null) return;
      const reason = workingRefusal(entry.title, terminalId(slot, entry.pane), pause, true);
      if (held.said(entry.cardId, reason)) return;
      const board = boardOf(entry.projectPath);
      const pullRequest = finishedIn(entry, board);
      if (pullRequest !== null && board !== null && reviewsByName(board) && isReviewedByApp(board, entry.cardId) && awaitsReview(board, entry.cardId) === true) tellHeld(entry, pullRequest, reason, true);
      return;
    }
    const board = boardOf(entry.projectPath);
    const pullRequest = finishedIn(entry, board);
    if (pullRequest === null) return;
    // A card that has already been through this. The pull request number, once there, stays there, so
    // it goes on saying "finished" long after the review that read it merged the pull request. The
    // project's board is what tells the two apart; review.ts holds why it is the only thing that can.
    // A card past Review is finished with its worktree too, so that is removed here, once: the review
    // pane cannot remove the folder it is standing in, and without this every shipped card leaves one
    // beside the project for good.
    // A cancelled card keeps its worktree until the worktree dialog removes it (board-decision-4), and
    // is never reviewed. Not marked, so moving it out of Cancelled lets the next tick pick it up.
    if (board !== null && (columnUnclear(board, entry.cardId) || isCancelled(board, entry.cardId))) return;
    const awaits = board === null ? null : awaitsReview(board, entry.cardId);
    if (board !== null && awaits === false) {
      // Marked before asking, because asking waits on `ps` and `lsof`, and a tick that starts while
      // they are still out must not reach this card too and remove the worktree a second time. Not
      // while a shell still stands in it: the mark comes off again, so the worktree goes on the first
      // tick after the last one is closed. What waiting costs is one `ps` and one `lsof` every five
      // seconds, shared by every card waiting on that tick.
      settled.add(entry.cardId);
      if (await ports.shellLivesIn(entry.worktreePath) || !isStillThere(board, entry)) {
        settled.delete(entry.cardId);
        return;
      }
      await clearWorktree(ports, entry);
      return;
    }
    // Neither answer: no board to read, or a board with no row for this card — the card was deleted after
    // its review, or its file would not parse and was set aside as `<id>.json.broken`, or a board.json
    // that would not parse was moved aside and the empty one that replaced it has lost every card at
    // once. Nothing is touched either way, because the one thing the sweep can say about a card it
    // cannot find is written on that card.
    //
    // Whether it is marked is the difference between those two. A deleted card is never coming back with
    // that id and its worktree stays on disk — only a card seen past Review has it removed — so leaving it
    // unmarked costs, every five seconds for the rest of the run, a listing of the worktree's card folders
    // for its pull request number and one of the project's for its set-aside file. A file that was set
    // aside is the opposite: restore it from git and the card is back, and a sweep that marked it in
    // between would start no review again until you restarted, with nothing on screen saying why. An empty
    // board is a whole board.json moved aside, and a card whose own file sits beside the cards under
    // `.broken` is one card set aside, so only a board with cards on it that lacks this one, with no
    // set-aside file of its own, is the deletion and marked.
    //
    // What that costs, and it is a real card: the same id can come back. `d` deletes and `u` puts the
    // board back with the card exactly as it was, and `git checkout .dashboard/board` undoes a `board`
    // command that dropped one card off a board that still has others. Either is the deletion
    // as far as this line is concerned, and one tick — five seconds — is all it takes to land in
    // between. The card is then back in Ship reading `shipped · fix-login · terminal 3`, with its
    // worktree still on disk, and no review ever starts for it again until you restart the app or ship
    // the card again. The mark stays anyway, as an undo that a tick lands in the middle of is rarer than
    // a deleted card whose worktree is left on disk. If it becomes worth more than this paragraph, it is
    // cheap to end: the board is kept between ticks, so asking it whether a marked card is back costs a
    // few stamps.
    if (awaits === null) {
      const deleted = board !== null && allCards(board).length > 0 && !isCardSetAside(boardFolderPath(entry.projectPath), entry.cardId);
      if (deleted) settled.add(entry.cardId);
      return;
    }
    if (reviewed.has(entry.cardId)) return;
    // Not marked, as the card can still get there. A start by hand that was only early is not the app's.
    if (board !== null && !isReviewedByApp(board, entry.cardId) && !retries.has(entry.cardId)) return;
    // A review already running for it. Asked here rather than first, so the card reaching Done is
    // still seen above and its worktree cleared. No pane is waited for here: the move's review starts
    // through card.review, whose pane.start queues it while every worker slot is held.
    if (entry.reviewing || !takesReviews(entry.projectPath)) return;
    if (board !== null && !isStillThere(board, entry)) return;
    // Marked whatever the move goes on to do. With review.autoLoop off the card waits in Review, and
    // unmarked the sweep would move it there again every five seconds; `review` takes the mark off
    // again for a card that was only early: its agent back at work, its project closed, or its
    // worktree dirty.
    //
    // A card a person started by hand that was only early is started again through card.review, not
    // card.move: through card.move it is the sweep's move, and with the loop off that starts nothing,
    // so the review the person asked for would say "waiting for the commit" and never come. Through
    // card.review it takes a slot of the pane pool like any other start.
    reviewed.add(entry.cardId);
    const retried = retries.get(entry.cardId);
    if (retried !== undefined) {
      retries.delete(entry.cardId);
      await ports.retry(entry.cardId, retried);
      return;
    }
    // A loop that already finished at the pull request's head, which a card waiting in Review with
    // merging off is after a restart wipes the mark (review-finished.ts). It stays marked: a fix pushed
    // later comes through a worker, whose start forgets the mark.
    if (await ports.reviewFinished(entry.projectPath, pullRequest)) return;
    // Kept past the move for a review it queued, which begins once a worker slot frees.
    arriving.add(entry.cardId);
    let queued = false;
    try {
      const moved = await ports.arrived(entry);
      queued = !isRefused(moved) && moved.ran === 'review';
    } finally {
      if (!queued) arriving.delete(entry.cardId);
    }
  }

  // Cards a review is being started for right now. Every guard below runs before the first await and
  // so does this, so two starts of one card — the sweep's and a keystroke's — cannot both get through.
  const starting = new Map<string, string>();
  // Cards whose review was not started by the sweep's own move and stopped on a dirty worktree, so the
  // sweep retries that same start rather than its own move once the mark comes off, each with whether it
  // was asked by hand: false for one that card.follow's move made. A start the sweep's move made comes
  // back through that move, which asks the setting.
  const retries = new Map<string, boolean>();
  // Cards whose start by hand is asking card.follow now, whose own move into Review may start the review
  // in its place: that one is by hand as well.
  const followedByHand = new Set<string>();
  // Cards whose review the sweep's own move started, until that start begins here: at once inside the
  // awaited move, or later, when the pane pool's queue starts it. Taken off by the start that reads it,
  // or by `unqueued` when the queue lets it go without starting.
  const arriving = new Set<string>();

  // Each review's first start, by card: when, which its loop's progress is read since, its draft mark,
  // whether it was restarted once already, and whether it was asked by hand, as its restart then is.
  const begun = new Map<string, { since: number; mark: DraftMark | null; restarted: boolean; byHand: boolean }>();
  // Restarts asked for and not yet begun: the pane pool begins one through `review` once a slot frees.
  const restarts = new Map<string, Restart>();

  async function agentEnded(paneId: string, why: string): Promise<void> {
    const entry = ports.worktrees().find((each) => each.reviewing && each.pane !== null && terminalId(ports.slotOf(each.projectPath), each.pane) === paneId);
    if (entry === undefined) return;
    const first = begun.get(entry.cardId);
    if (first === undefined) return;
    const pullRequest = finishedIn(entry, projectBoard(entry.projectPath));
    if (pullRequest === null) return;
    const choice = restartChoice(await ports.loopProgress(entry.projectPath, pullRequest, first.since), first.restarted);
    if (choice === 'nothing') return;
    if (choice === 'stop') return ports.tellMain(entry.projectPath, reviewStoppedNotice(entry.title, pullRequest, why));
    first.restarted = true;
    restarts.set(entry.cardId, { after: why, rereview: choice === 'rereview' });
    await ports.retry(entry.cardId, first.byHand);
  }

  // A restart refused is said to main, whose notice of the death promised nothing else.
  async function review(id: string, byHand = false): Promise<{ output: string } | Refused> {
    const restart = restarts.get(id);
    restarts.delete(id);
    const answer = await start(id, byHand || followedByHand.has(id), false, restart);
    const entry = entryForCard(ports.worktrees(), id);
    if (restart !== undefined && isRefused(answer) && entry !== undefined) ports.tellMain(entry.projectPath, restartRefusedNotice(entry.title, restart.after, answer.refused));
    return answer;
  }

  function holdBack(id: string): Refused | null {
    const entry = entryForCard(ports.worktrees(), id);
    // One already going says so itself.
    if (entry?.sandboxed !== true || followedByHand.has(id) || starting.has(id) || entry.reviewing || ports.reviewQueued(id)) return null;
    return sayHeldBack(entry);
  }
  function sayHeldBack(entry: WorktreeEntry): Refused {
    const reason = sandboxedHold(entry);
    const slot = ports.slotOf(entry.projectPath);
    // Said once the person can start it: the sweep asks again when the agent has stopped.
    if (slot === -1 || ports.agentWorksIn(slot, entry.pane)) reviewed.delete(entry.cardId);
    else sayHeld(entry, finishedIn(entry, projectBoard(entry.projectPath)), reason);
    return needless(`the review of "${entry.title}" is held: ${reason}`);
  }
  function sayHeld(entry: WorktreeEntry, pullRequest: number | null, reason: string): void {
    if (!held.due(entry.cardId, reason)) return;
    ports.tellMain(entry.projectPath, reviewHeldNotice(entry.title, pullRequest, `${reason}. Tell the person, and start it only when they ask for it`, true));
    editProjectBoard(ports, entry.projectPath, (board) => reviewHeldBack(board, entry.cardId, reason));
  }

  // `followed` is whether card.follow has been asked once already in this start.
  async function start(id: string, byHand: boolean, followed: boolean, restart: Restart | undefined): Promise<{ output: string } | Refused> {
    const bySweep = arriving.delete(id) && !byHand;
    const entry = entryForCard(ports.worktrees(), id);
    // Not needed, as is an agent still at work that the sweep starts the review after: one running already.
    // Asked before the entry: a start's swap removes the worktree and adds it again, and a second start
    // in between (a queued one beside the card's move) logged "no worktree" as a failed start.
    if (starting.has(id)) return needless(`${entry === undefined ? `card ${id}` : `"${entry.title}"`} is already being reviewed`);
    // A worktree gone with its merged card is told apart from a card never shipped only by its board,
    // which the queue's project would have to be read for: a plain refusal, as a wrong id is.
    if (entry === undefined) return { refused: `card ${id} has no worktree to review; ship it first` };
    // A restart's record still says reviewing: the agent it names is the one that died.
    if (entry.reviewing && restart === undefined) return needless(`"${entry.title}" is already being reviewed`);
    // Here too, as every door ends here: an agent in the sandbox may have been put on the branch while
    // the app's own start waited in the queue.
    if (entry.sandboxed && !byHand) return sayHeldBack(entry);
    // Refused below, it is no start the app makes later, so the hold is said again.
    if (entry.sandboxed) held.clear(id);
    const slot = ports.slotOf(entry.projectPath);
    // Only early, as a dirty worktree is, so the mark sweepOne put on before its move comes off. The
    // move waits on the board's push first, and an agent back at work by then was refused here with
    // the mark left on: no review for the rest of the run (#300, #313).
    const early = (refused: string): Refused => { reviewed.delete(id); return { refused }; };
    if (slot === -1) return early(notOpenRefusal(entry.title));
    const pane = entry.pane === null ? undefined : terminalId(slot, entry.pane);
    if (ports.agentWorksIn(slot, entry.pane)) {
      // Unmarked before the refusal says whether a start follows, as `early` would after it.
      reviewed.delete(id);
      // Needless only when the sweep starts it once the agent ends; otherwise nothing ever does.
      const now = projectBoard(entry.projectPath);
      const follows = startsBySweep(entry) && (now === null || isReviewedByApp(now, id));
      const refusal = workingRefusal(entry.title, pane ?? '', ports.pausedOn(slot, entry.pane), follows);
      return follows ? needless(refusal) : { refused: refusal };
    }
    // The card's own pane is asked above; any other agent in the worktree, one `pane run --in` put there,
    // would have the review's agent started beside it.
    const holding = ports.worktreeHeld(entry.worktreePath, pane);
    // The pane's agent stays present at its prompt until somebody closes the pane, so a start the sweep
    // made, which nobody is waiting on, says on the card what it is waiting for, and the next tick retries.
    // Said once per holder: the words change as its agent goes between at work and done, and each turn
    // it ran was a card comment and a notice to main.
    if (holding !== undefined) {
      if (bySweep && !held.said(id, holding.holder)) {
        editProjectBoard(ports, entry.projectPath, (board) => reviewRefused(board, id, holding.refused));
        tellHeld(entry, null, holding.refused, true, holding.holder);
      }
      return early(holding.refused);
    }
    const board = projectBoard(entry.projectPath);
    const pullRequest = finishedIn(entry, board);
    // Just after the pull request opens the card is still in Doing until the pull request sweep's next
    // ask of the forge, so the card's follow is run now rather than refusing a pull request that is open. Its
    // move into Review may start the review itself (review.autoLoop on), and then its answer is this
    // one's; otherwise the start is tried once more on the board the follow left. The forge failing, or no
    // pull request yet, is the refusal.
    if (pullRequest === null) {
      // Never, on a board without the column: the follow has nowhere to move the card to. Nor does it move
      // the card once there is one: a pull request moves its card once for each state (followStep), and has
      // said "opened" by then. So the person is told to move it.
      if (board !== null && !hasPullRequestSettings(board) && reviewColumnIndex(board) === -1) {
        return { refused: `"${entry.title}" cannot be reviewed: this board has no ${REVIEW_COLUMN} column; add one in ${BOARD_FOLDER_PATH}/${COLUMN_SETTINGS_FILE}, then move the card into ${REVIEW_COLUMN}` };
      }
      // Only while the follow below runs: left on, the app's own next start would pass for the person's.
      if (byHand && !followed) followedByHand.add(id);
      const answer = followed ? null : await ports.follow(entry.projectPath, id).catch(() => null).finally(() => { followedByHand.delete(id); });
      if (answer === null) {
        return { refused: `"${entry.title}": the app has not seen a pull request on ${entry.branch} yet; it looks again every minute, and the review can start once it sees one open (by itself with review.autoLoop on)` };
      }
      return isRefused(answer) || answer.ran === 'review' ? answer : start(id, byHand, true, restart);
    }
    // The guard sweepOne runs before its own start, which intoReview below relies on: a card past
    // Review has been reviewed, and starting again would drag it back from Done and run the review
    // loop at a pull request that merged.
    // Null is refused as well, as sweepOne leaves it alone: a card the project's board does not show,
    // or a board that could not be read, has nowhere to land in Review and nobody to say so to.
    const awaits = board === null ? null : awaitsReview(board, id);
    // Unmarked as sweepOne leaves it, so moving it out of Cancelled lets the next tick review it.
    if (board !== null && isCancelled(board, id)) return early(`"${entry.title}" is cancelled; move it to another column to review it`);
    if (awaits === false) return { refused: `"${entry.title}" is past Review; its review has run` };
    if (awaits === null) return { refused: `"${entry.title}" is not on the project's board, or the board could not be read` };
    // On the card too, as a failed swap is: a start the sweep made has nobody waiting on the answer.
    // Not early: an install does not happen by itself, and the line says to start it again after.
    const missing = ports.loopMissing();
    if (missing !== null) {
      editProjectBoard(ports, entry.projectPath, (board) => reviewRefused(board, id, missing));
      if (bySweep) tellHeld(entry, pullRequest, missing, false);
      return { refused: missing };
    }
    ports.loopChecked();
    reviewed.add(id);
    starting.set(id, entry.worktreePath);
    let endHandover: (() => void) | undefined;
    try {
      // pull-request-ended.ts says why the forge is asked and not the card. Marked, as a card past Review
      // is, and not said on the card: the sweep moves it on next tick, and a line there is one more for
      // main to clear.
      const [ended, branch] = await Promise.all([ports.pullRequestEnded(entry.projectPath, pullRequest), ports.pullRequestBranch(entry.projectPath, pullRequest)]);
      if (ended !== null) return { refused: `"${entry.title}": pull request #${pullRequest} is ${ended}; there is nothing to review` };
      // The number and the branch on a card are its project's main's to write, also one in the sandbox: it
      // could name a sandboxed agent's pull request on a card that no such agent worked on.
      if (branch === null && (entry.sandboxed || !byHand)) {
        const reason = `the app could not ask which branch pull request #${pullRequest} is on`;
        if (byHand) return { refused: `"${entry.title}": ${reason}; start the review again in a moment` };
        // Asked again on the next tick, as the forge not answering passes by itself.
        reviewed.delete(id);
        if (!bySweep) retries.set(id, false);
        tellHeld(entry, pullRequest, reason, true);
        return needless(`"${entry.title}": ${reason}`);
      }
      if (branch !== null && branch !== entry.branch && (entry.sandboxed || !byHand)) {
        const reason = otherBranchHold(pullRequest, branch, entry);
        if (!byHand) sayHeld(entry, pullRequest, reason);
        return { refused: `"${entry.title}": ${reason}` };
      }
      // The swap drops the pane's screen and the start puts a new session there: text typed in between
      // reached no session, and main, told `typed`, never sent it again.
      endHandover = pane === undefined ? undefined
        : ports.replacing(pane, `the review of "${entry.title}" is replacing its session; send it again in a moment: to the pane the review's start notice names, or to this pane if the review does not start`);
      // Before the swap, and whether or not the swap works: the card is finished and nothing has
      // checked it, which is the whole of what the column says. Already there when card.move ran this.
      editProjectBoard(ports, entry.projectPath, (board) => intoReview(board, id));
      const failed = (error: unknown): Swap => ({ message: `review failed: ${failureText(error)}`, dirty: [] });
      // A restart keeps the worktree the review already had: what its dead agent left uncommitted there is
      // the fix it was making, which a swap would stop on.
      // The record is read again, as the forge and the project's queue take their time: a yes to a review
      // of a branch is none to what an agent in the sandbox wrote on it since.
      const markedSince = (): Refusal | null => (!entry.sandboxed && entryForCard(ports.worktrees(), id)?.sandboxed ? { message: sandboxedHold(entry), dirty: [] } : null);
      const refused = restart !== undefined ? markedSince() : await ports.queue(entry.projectPath, async () => markedSince() ?? swapWorktree(ports, entry)).catch(failed);
      const since = ports.now();
      const restartWith = restart === undefined ? undefined : { rereview: restart.rereview, mark: begun.get(id)?.mark ?? null };
      const swap = refused ?? await startSwapped(ports, entry, pullRequest, slot, restartWith).catch(failed);
      // The mark comes back off for a card that was only early. Everything else keeps it: a locked
      // repository, a pane that went, a git step that threw — none of those pass by themselves, and
      // the card carries the line saying so until somebody acts on it.
      if ('dirty' in swap && swap.dirty.length > 0) {
        reviewed.delete(id);
        if (!bySweep) retries.set(id, byHand);
        if (waits.waited(id, ports.now())) {
          ports.tellMain(entry.projectPath, dirtyWaitNotice({ cardId: id, title: entry.title, pullRequest, worktreePath: entry.worktreePath, files: swap.dirty }));
        }
      } else {
        waits.clear(id);
      }
      // Main is told of every start, whichever door made it, so nothing has to poll for one; the pane
      // queue leaves a review's start to this line (queue.ts).
      if ('pane' in swap) {
        held.clear(id);
        if (restart === undefined) begun.set(id, { since, mark: swap.mark, restarted: false, byHand });
        ports.tellMain(entry.projectPath, restart === undefined
          ? reviewStartedNotice(entry.title, pullRequest, swap.pane)
          : reviewRestartedNotice(entry.title, pullRequest, swap.pane, restart.after, restart.rereview));
        return { output: `review started for "${entry.title}", pull request #${pullRequest}, in pane ${swap.pane}` };
      }
      // On the card as well as in the answer. A review the sweep started has nobody waiting on the
      // answer and no status bar it belongs to, so the card and main are the only places it is said.
      editProjectBoard(ports, entry.projectPath, (board) => reviewRefused(board, id, swap.message));
      if (bySweep && swap.dirty.length === 0) tellHeld(entry, pullRequest, swap.message, false);
      return { refused: swap.message };
    } finally {
      starting.delete(id);
      endHandover?.();
    }
  }

  // Every card at once rather than one after another. Two cards finishing in the same tick are usually
  // in different projects, and awaiting each in turn would leave the second sitting on `shipped` for
  // however long the first one's git takes, with nothing on screen saying why. Two in the *same*
  // project still go one at a time: that is what the queue is for.
  //
  // Each project's board is asked for once per run, on the first worktree that gets far enough to ask:
  // the cards each look only at themselves, and every write below reads the board afresh.
  async function run(): Promise<void> {
    const boards = new Map<string, Board | null>();
    const boardOf = (projectPath: string): Board | null => {
      if (!boards.has(projectPath)) boards.set(projectPath, sweptBoards.boardOf(projectPath));
      return boards.get(projectPath) ?? null;
    };
    await Promise.all(ports.worktrees().map((entry) => sweepOne(entry, boardOf)));
  }

  function forget(cardId: string): void {
    reviewed.delete(cardId);
    settled.delete(cardId);
    retries.delete(cardId);
    held.clear(cardId);
    arriving.delete(cardId);
    waits.clear(cardId);
    begun.delete(cardId);
    restarts.delete(cardId);
  }

  return { run, forget, review, holdBack, starting: () => Array.from(starting, ([cardId, worktreePath]) => ({ cardId, worktreePath })), unqueued: (cardId) => { arriving.delete(cardId); restarts.delete(cardId); }, agentEnded };
}
