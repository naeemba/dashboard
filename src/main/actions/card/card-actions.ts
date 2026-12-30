import type { Channels } from '../../app/channels';
import type { Refused, WorktreeEntry } from '../../../shared/app/bridge';
import { failureText } from '../../../shared/errors/failure';
import type { LogDraft } from '../../../shared/app/log-entry';
import { shipEntry } from '../../../shared/app/log-entry';
import { cardById, REVIEW_COLUMN, type Board } from '../../../shared/board/board';
import type { ColumnRename } from '../../../shared/board/column-changes';
import type { RunsShown } from '../../../shared/board/column-run';
import type { BoardChanges } from '../../board/board-changes';
import type { BoardSyncQueue } from '../../board/board-sync-queue';
import { readBoard, writeBoard } from '../../board/board-store';
import { homedir } from 'node:os';
import { oncePerTick } from '../../app/once-per-tick';
import { readKept } from '../../app/read-once';
import { realPath } from '../../app/real-path';
import { bumpsVersion, landsPullRequest, readProjectsFile } from '../../projects/projects-file';
import { isProjectBoard } from './project-board';
import { isLinkedWorktree } from '../../board/linked-worktree';
import { git, gitUserName, runProgram } from '../../app/git';
import { baseBranch } from '../../app/base-branch';
import { columnRuns, type ColumnRunPorts } from '../../columns/column-runs';
import { mergeEnds } from '../../columns/merge-ends';
import { runMoves } from '../../columns/run-moves';
import { projectForge } from '../../app/forge';
import { loopProgressOn, reviewFinished } from '../../ship/review-finished';
import { pullRequestBranch, pullRequestEnded } from '../../ship/pull-request-ended';
import { commentReviewStarted, markReviewStarted, unmarkReviewStarted } from '../../ship/review-mark';
import { gitHubIn } from '../../command/gh-answer';
import { reviewSweep, type ReviewPorts, type ReviewSweep } from '../../ship/review-flow';
import { CLAUDE_FOLDER, loopWorkflow, reviewLoopMissing } from '../../ship/review-loop-install';
import { entryForCard } from '../../ship/worktree-store';
import { setAsideUntracked } from '../../ship/untracked-carry';
import { followedBranch, type PullRequest } from '../../board/pull-request-column';
import { pullRequestSweep, type PullRequestSweep } from '../../board/pull-request-sweep';
import { turnsLeft } from '../../board/pull-request-turn';
import { shipFlow, type ShipPorts } from '../../ship/ship-flow';
import { notOpenRefusal, WORK_STATUS, workChanges } from '../../ship/ship';
import type { CardWork, QueueEntry } from '../../workers/pane-pool';
import type { CardPool, CardStart } from '../../workers/pane-pool-ports';
import { previewRecipe } from '../../workers/project-brief';
import type { SessionAnswers } from '../../workers/session-requests';
import type { KeptValue } from '../../records/state';
import { bind, isNeedless, isRefused, registerActions, type BoundAction } from '../action';
import { cardComment } from './comment';
import { cardFollow } from './follow';
import { cardMove, type CardMovePorts } from './move';
import type { Asking } from './asking';
import { cardHeld } from './held';
import { cardRun } from './run';
import { cardSit } from './sit';
import { cardResult } from './result';
import { cardReview } from './review';
import { cardShip } from './ship';
import { cardStart } from './start';
import { cardStop } from './stop';
import { columnAgree } from '../column/agree';

// What only core.ts holds, handed over once. Main-process wiring (workflow-rule-2's exemption): every
// decision is in the actions, ship-flow.ts and review-flow.ts.
export type CardActionsMain = Omit<ShipPorts, 'forgetReview' | 'bumpsVersion' | 'board'>
  & Omit<ReviewPorts, 'worktrees' | 'queue' | 'writeBoard' | 'arrived' | 'landsPullRequest' | 'reviewFinished' | 'loopProgress' | 'pullRequestEnded' | 'pullRequestBranch' | 'forgeOf' | 'loopMissing' | 'workflow' | 'markStarted' | 'unmarkStarted' | 'commentStarted' | 'follow' | 'retry' | 'setAsideUntracked' | 'now' | 'runOn'> & {
    table: Channels;
    boardLog: BoardChanges;
    // Every board write here goes to origin behind it (board-sync-queue.ts).
    boardSync: BoardSyncQueue;
    // settings.review.autoLoop, read at each move so a change on the settings screen holds at once.
    autoLoop(): boolean;
    // settings.review.autoMerge, the same way; a project's entry in projects.yaml wins over it.
    autoMerge(): boolean;
    log(draft: LogDraft): void;
    // The branch's pull request, asked of the project's forge (branchPullRequests in merge-request.ts).
    pullRequestOf(projectPath: string, branch: string): Promise<PullRequest | null>;
    // pane.start (actions/pane/queue.ts): a ship's or a review's start, now or once a worker slot frees.
    startWork(start: CardStart): Promise<{ output: string } | Refused>;
    // What the columns' runs are made on beside the above (column-runs.ts).
    columns: Pick<ColumnRunPorts, 'kept' | 'keptSeen' | 'keptCounts' | 'sandboxRefusal' | 'agentIn' | 'marked' | 'makeWorktree'> & {
      keptMoves: KeptValue;
      // Made after the card actions, so asked for at each use.
      workers(): Pick<SessionAnswers, 'stopOf' | 'ask' | 'release' | 'closeMerged' | 'pool'>;
    };
  };

export type CardActions = {
  reviews: ReviewSweep;
  // Every card's column set from its pull request: the app's to run, so no verb of the command.
  pullRequests: PullRequestSweep;
  // What each card's run shows, for the board as it is shown.
  runsShown(projectPath: string, board: Board): RunsShown;
  // The person moved the card on the board: what its columns counted of it starts over.
  personMoved(cardId: string): void;
  // Columns of the project's board have another name: what is held of them outside the board follows.
  columnsRenamed(projectPath: string, renames: readonly ColumnRename[], board: Board): void;
  // card.start, for main's one place a card's agent is given its pane.
  start: BoundAction;
  actions: BoundAction[];
  // What the pane pool takes from the cards: a queued ship, review or column's run started, card.move for a
  // withdrawn card, and the columns' runs looked at and asked what holds the next start.
  pool: CardPool;
};

export function cardActions(main: CardActionsMain): CardActions {
  // The sweep's own writes go through the move log, so the watcher's read-back finds the board it
  // already holds and does not log the sweep's move as the `board` command's.
  const writeLogged = (projectPath: string, board: Board) => main.boardLog.wrote(projectPath, board, () => writeBoard(projectPath, board));
  const published = (projectPath: string) => main.boardSync.sync(projectPath);
  // Every write here, then to origin behind it.
  const writeAndSync = (projectPath: string, board: Board, logged: boolean) => {
    if (logged) writeLogged(projectPath, board);
    else writeBoard(projectPath, board);
    void published(projectPath);
  };
  // The app's own writes, logged so the watcher does not take them for the command's.
  const writeShown = (projectPath: string, board: Board) => writeAndSync(projectPath, board, true);
  // Without salvage: a write follows, and a card file that does not parse is refused (readBoard).
  const read = (projectPath: string) => readBoard(projectPath, false);
  // What a short card id is made whole against (wholeCardIds).
  const board = (projectPath: string) => read(projectPath).board;
  const projectBoard = (projectPath: string) =>
    isProjectBoard(projectPath, main.worktrees().map((entry) => entry.worktreePath), realPath, isLinkedWorktree);

  const { columns } = main;
  const moves = runMoves(columns.keptMoves);
  // The forge asked at once, so that only what the pull request did up to this move is overruled by it. An
  // answer that does not come is asked for by the sweep.
  const moved = (projectPath: string, id: string): void => {
    moves.add(id);
    follow.call({ projectPath, id }).catch(() => undefined);
  };
  const runs = columnRuns({
    ...main,
    ...columns,
    movedPast: moved,
    marked: oncePerTick(columns.marked),
    board,
    uncommitted: async (worktreePath) => workChanges(await git([...WORK_STATUS], worktreePath)),
    baseBranch,
    recipe: previewRecipe,
    stopOf: (pane) => columns.workers().stopOf(pane),
    ask: (pane, text) => { columns.workers().ask(pane, text); },
    release: (pane) => columns.workers().release(pane),
    forgetReview: (cardId) => { reviews.forget(cardId); },
    drain: () => { columns.workers().pool.drain(); },
    waiting: () => columns.workers().pool.waiting(),
    sit: (projectPath, id, from, to) => {
      const refused = (why: string): string => {
        main.log({ level: 'warn', kind: 'board', project: projectPath, message: `card ${id} was not moved from ${from} to ${to} for its run: ${why}` });
        return why;
      };
      return sit.call({ projectPath, id, from, to }).then((sat) => (isRefused(sat) && !isNeedless(sat) ? refused(sat.refused) : null), (error: unknown) => refused(failureText(error)));
    },
    now: Date.now,
  });
  const reviews: ReviewSweep = reviewSweep({
    ...main,
    runOn: runs.hasRun,
    writeBoard: writeShown,
    arrived: (entry: WorktreeEntry) => move.call({ projectPath: entry.projectPath, id: entry.cardId, column: REVIEW_COLUMN, source: 'automatic' }),
    landsPullRequest: (projectPath) => landsPullRequest(() => readProjectsFile().text, projectPath, homedir(), realPath, main.autoMerge()),
    reviewFinished: (projectPath, pullRequest) => reviewFinished(runProgram, projectPath, pullRequest, 20_000),
    loopProgress: (projectPath, pullRequest, since) => loopProgressOn(runProgram, projectPath, pullRequest, since, 20_000),
    pullRequestEnded: (projectPath, pullRequest) => pullRequestEnded(runProgram, projectPath, pullRequest, 20_000),
    pullRequestBranch: (projectPath, pullRequest) => pullRequestBranch(runProgram, projectPath, pullRequest, 20_000),
    forgeOf: (projectPath) => projectForge(projectPath, runProgram),
    loopMissing: () => reviewLoopMissing(CLAUDE_FOLDER),
    setAsideUntracked,
    now: Date.now,
    workflow: loopWorkflow(CLAUDE_FOLDER),
    markStarted: (projectPath, pullRequest) => markReviewStarted(gitHubIn(projectPath), pullRequest),
    unmarkStarted: (projectPath, pullRequest, mark) => unmarkReviewStarted(gitHubIn(projectPath), pullRequest, mark),
    commentStarted: (projectPath, pullRequest) => commentReviewStarted(gitHubIn(projectPath), pullRequest),
    follow: (projectPath, id) => follow.call({ projectPath, id }),
    retry: (id, byHand) => {
      const entry = entryForCard(main.worktrees(), id);
      return entry === undefined ? Promise.resolve() : review.call({ projectPath: entry.projectPath, id, source: byHand ? 'user' : 'automatic' });
    },
  });
  const shipCard = shipFlow({
    ...main,
    board,
    forgetReview: (cardId) => reviews.forget(cardId),
    bumpsVersion: (projectPath) => bumpsVersion(readProjectsFile().text, projectPath, homedir(), realPath),
  });

  const asking: Asking = new Set();
  const move = bind(cardMove, {
    read,
    board,
    // A move from the command is written plainly, so the watcher reports it as made outside the app, as
    // it did when the command wrote the file itself. The rest are the app's own: the sweep's moves, and
    // the undo of a drag to Ship that was refused.
    write: (projectPath, board, source) => writeAndSync(projectPath, board, source !== 'command'),
    published,
    projectBoard,
    autoLoop: main.autoLoop,
    person: gitUserName,
    ship: (input) => ship.call(input),
    review: (input) => review.call(input),
    run,
    holdsFromCommand: runs.holdsFromCommand,
    asking,
  });
  const sit = bind(cardSit, { read, board, write: writeShown });
  const comment = bind(cardComment, { read, board, write: (projectPath, commented) => writeAndSync(projectPath, commented, true) });
  // Both start through the pane pool, which calls `begin` below when a slot is free.
  const ship = bind(cardShip, {
    board,
    person: gitUserName,
    slotOf: main.slotOf,
    ship: ({ projectPath, id, title, first, after, returnTo, askedFrom, choice }) => main.startWork({ askedFrom, projectPath, cardId: id, after, first, returnTo, work: { kind: 'ship', title, choice } }),
  });
  const review = bind(cardReview, {
    board,
    review: async ({ projectPath, id, returnTo, askedFrom, source }) => {
      const byHand = source !== 'automatic';
      return (byHand ? null : reviews.holdBack(id))
        ?? main.startWork({ askedFrom, projectPath, cardId: id, after: null, first: false, returnTo, work: { kind: 'review', ...(byHand && { byHand }) } });
    },
  });
  // A column's instruction to run on a card, for a move into it or asked for again. What was said of its last
  // run goes as this one is asked for.
  async function run({ projectPath, id, column, returnTo, askedFrom, source }: Parameters<CardMovePorts['run']>[0]): Promise<{ output: string } | Refused> {
    const title = cardById(board(projectPath), id)?.title ?? id;
    const spent = runs.spent({ projectPath, cardId: id, title, column });
    if (spent !== null) return spent;
    runs.unmark(id);
    await runs.checkFiles(id);
    // Said now, as the queue looks at it only once a slot is free.
    runs.unreadHold(projectPath, id, { title, column });
    // The yes is to the branch as it is now, so a move made before an agent in the sandbox came to it is none.
    const byHand = source !== 'automatic' && runs.isOnSandboxedBranch(projectPath, id);
    const started = await main.startWork({ askedFrom, projectPath, cardId: id, after: null, first: false, returnTo, work: { kind: 'column', title, column, ...(byHand && { byHand }) } });
    if (isRefused(started) && !isNeedless(started)) runs.mark({ projectPath, cardId: id, title, column }, 'not started', started.refused);
    return started;
  }
  const result = bind(cardResult, { ...runs, read, board, write: writeShown, move: (input) => move.call(input), moved, tellMain: main.tellMain });
  async function begin({ projectPath, cardId }: QueueEntry, work: CardWork): Promise<{ output: string } | Refused> {
    if (cardId === null) return { refused: 'no card was queued' };
    if (work.kind === 'review') return reviews.review(cardId, work.byHand);
    if (work.kind === 'column') return runs.begin(projectPath, cardId, work);
    // The page it is on now: a project closed and opened again since it was queued has a new one.
    const slot = main.slotOf(projectPath);
    if (slot === -1) return { refused: notOpenRefusal(work.title) };
    const request = { projectPath, cardId, title: work.title, slot, choice: work.choice };
    const result = await shipCard(request);
    // The log's line is the answer, so the two never word a ship differently.
    const logged = shipEntry(request, result);
    main.log(logged);
    return result.ok ? { output: logged.message } : { refused: result.message };
  }
  const start = bind(cardStart, { read, board, write: writeShown, person: gitUserName, stays: runs.isOn });
  const worktreeOf = (projectPath: string, id: string) => {
    const entry = entryForCard(main.worktrees(), id);
    return entry?.projectPath === projectPath ? entry : undefined;
  };
  const worktreeBranch = (projectPath: string, id: string) => worktreeOf(projectPath, id)?.branch;
  const merges = mergeEnds({
    endRun: runs.endAtMerge,
    workerPane: (projectPath, id) => runs.paneOf(worktreeOf(projectPath, id)),
    // Never a reason for the card not to follow its merge, so a close that fails is only logged.
    closeMerged: (pane, title) => columns.workers().closeMerged(pane, title)
      .catch((error: unknown) => main.log({ level: 'warn', kind: 'pane', message: `pane ${pane} was not closed at its card's merge: ${failureText(error)}` })),
    drain: () => { columns.workers().pool.drain(); },
  });
  const endAtMerge = (projectPath: string, board: Board) => merges.look(projectPath, board)
    .catch((error: unknown) => main.log({ level: 'warn', kind: 'board', project: projectPath, message: `what a merge ends was not all ended: ${failureText(error)}` }));
  // Asked of each followed card every minute, and a name hardly ever changes.
  const names = readKept(gitUserName, 10 * 60_000);
  const follow = bind(cardFollow, {
    read,
    board,
    worktreeBranch,
    pullRequestOf: main.pullRequestOf,
    runHold: (id) => (moves.has(id) ? 'moved' : runs.hasRun(id) ? 'on' : 'none'),
    answered: moves.answered,
    person: names.of,
    ...turnsLeft(Date.now),
    write: writeShown,
    endAtMerge,
    move: (input) => move.call(input),
    now: Date.now,
  });
  const pullRequests = pullRequestSweep({
    projectBoard,
    followed(projectPath) {
      const { board } = read(projectPath);
      // A merge another app on the board has written ends what is on the card here.
      void endAtMerge(projectPath, board);
      return board.columns.flatMap((column) => column.cards
        .filter((card) => followedBranch(card, column, worktreeBranch(projectPath, card.id), Date.now()) !== undefined)
        .map((card) => card.id));
    },
    // A refusal is a card the board no longer has, or a file that does not parse: the card is left
    // alone and the next check asks again. Only the forge's failure throws.
    follow: (projectPath, id) => follow.call({ projectPath, id }),
    warn: (project, message) => main.log({ level: 'warn', kind: 'board', project, message }),
    now: Date.now,
  });

  // Every action here is a board verb but column.agree, card.run and card.stop, which have only a channel
  // (board-decision-24, board-decision-26, board-decision-27). card.move has both. A screen that needs ship or
  // review gets its channel in the same change. action.test.ts pins both lists against what is served here.
  const runAgain = bind(cardRun, { ...runs, read, board, projectBoard, run, asking });
  registerActions(main.table, [move, runAgain, bind(cardStop, { ...runs, board }), bind(columnAgree, runs)]);
  const pool: CardPool = {
    beginCard: begin,
    move: (projectPath, id, column) => move.call({ projectPath, id, column, source: 'automatic' }),
    gone: ({ cardId, work }) => {
      if (cardId === null) return;
      if (work.kind === 'review') reviews.unqueued(cardId);
      if (work.kind === 'column') runs.unmark(cardId, work.column);
    },
    runHeld: runs.held,
    look: runs.look,
    personTyped: runs.personTyped,
    queueChanged: runs.queueChanged,
  };
  const columnsRenamed = (projectPath: string, renames: readonly ColumnRename[], board: Board): void => {
    for (const rename of renames) {
      // Before the runs, which read the queue for what a card shows.
      columns.workers().pool.columnRenamed(projectPath, rename);
      runs.renamed(projectPath, rename, board);
    }
  };
  return { reviews, pullRequests, runsShown: runs.shown, personMoved: runs.personMoved, columnsRenamed, start, actions: [move, ship, review, result, comment, bind(cardHeld, { ...runs, board })], pool };
}
