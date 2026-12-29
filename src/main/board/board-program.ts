import { commandTargetPorts } from './command-target';
import { openBoard, peekBoard, putBackSeededDocs, readBoard, seededDocsNow, writeBoard } from './board-store';
import { failureLine } from '../command/failure-line';
import { asksApp, BOARD_REQUEST, HELD_VERB, commandHelp, brokenFilesRefusal, finishedByMove, readsBoard, runBoardCommand, runBoardCommandOnLatest, wholeId, withLandedLine, type CommandResult } from './board-cli';
import { syncBoard, type BoardSync } from './board-sync-git';
import { notSyncedRefusal, notSyncedWarning } from './board-sync';
import { rebaseBoardChange } from '../../shared/board/board-merge';
import { failureText } from '../../shared/errors/failure';
import { cardById, listedColumn, type Board, type CardComment } from '../../shared/board/board';
import { columnEntry } from '../../shared/board/column-entry';
import { commentsOnCard, GUIDE_READER_VARIABLE, readerOf } from '../agents/instructions/guide-reader';
import { isOnLine } from '../line/line-words';
import { askLanded, askNeverStarting, askRunningApp } from '../workers/session-socket';
import { boardTarget } from './board-target';
import { isLinkedWorktree, onProjectBoard, worktreeCheckoutOf } from './linked-worktree';
import { holdsWorktree } from '../workers/run-folder';
import { runGuardProgram } from '../workflow/guard-program';
import { commandRefusal } from '../../shared/features/features';
import { loadFeatureSwitches } from '../features/switches';

// The whole of the `board` program outside board-cli.ts: the current directory and the words in, a
// file and a line of output out, and the exit code back. Every decision it could make is made there
// instead, where a test can reach it. Two doors run it: board-cli-entry.ts, the file DASHBOARD_BOARD
// names, and `dashboard board`.
//
// The current directory points it, or --project and a name from ~/.dashboard/projects.yaml; which one
// is board-target.ts's to say. projectRoot is what makes any depth inside the project work, so an
// agent that has stepped into src/ still edits the project's one board.
async function run(words: readonly string[]): Promise<number> {
  const target = boardTarget(words, process.cwd(), commandTargetPorts());
  if (!target.ok) {
    process.stderr.write(`${target.message}\n`);
    return 1;
  }
  const { project, commandArguments } = target;
  const help = commandHelp(commandArguments);
  if (help !== null) return answer({ ok: true, output: help, board: null });
  // A ship, a review and a move into Ship or Review are the app's to do, so the screen, the command
  // and the sweep all mean the same thing by one; docs/actions/README.md says why. The app is started
  // when none answers. asksApp says which; on a worktree's board, or run from a worktree, a move into Ship or
  // Review is only a move (onProjectBoard), and one into a column with an instruction asks for the checkout's.
  // A prefix of a card's id goes as typed: the app makes it whole (wholeCardIds).
  const [verb, ...rest] = commandArguments;
  // A worker in the sandbox cannot write the board, and the app writes its comment on its own card.
  const isWorkersComment = verb === 'comment' && isOnLine() && commentsOnCard(readerOf(process.env[GUIDE_READER_VARIABLE]));
  const home = isLinkedWorktree(project) ? worktreeCheckoutOf(project) ?? project : project;
  const startsRun = (column: string): boolean => {
    const board = peekBoard(home);
    const entered = board?.columns[listedColumn(board, column)];
    return entered !== undefined && columnEntry({ column: entered, source: 'command', autoLoop: true, projectBoard: true }) === 'run';
  };
  const isOnProjectBoard = onProjectBoard(project, process.cwd());
  if (isWorkersComment || asksApp(commandArguments, isOnProjectBoard, startsRun)) {
    return askRunningApp([BOARD_REQUEST, verb, verb === 'move' ? home : project, ...rest]);
  }
  // Without salvage: a file that does not parse stays where it is under its own name, so every run
  // refuses until it is fixed. readBoard says why a rename here would commit the card as deleted.
  const docsBefore = seededDocsNow(project);
  const read = openBoard(project, false);
  if (read.brokenFiles.length > 0) {
    process.stderr.write(`${brokenFilesRefusal(read.brokenFiles)}\n`);
    return 1;
  }

  // This move is an edit of the files here, and only the app knows of a run on the card. With no app to ask, or
  // one that does not know the question, the move is made. The id whole, or the app reads its board for it.
  if (verb === 'move' && rest.length === 2) {
    const id = wholeId(read.board, rest[0]);
    const held = typeof id === 'string' ? await askNeverStarting([BOARD_REQUEST, HELD_VERB, home, id], process.cwd()) : null;
    if (held?.ok === true && held.output !== '') return answer({ ok: false, message: held.output });
  }

  // A board git tracks is read and written on origin's default branch, and this checkout brought up to
  // it (board-sync-git.ts). The id is made once, so an `add` retried on a fresh fetch is one card. A
  // sync that throws is one more way of not reaching origin: the board is written here, with the
  // warning, or refused in a worktree (notSyncedRefusal).
  const id = crypto.randomUUID();
  const makeId = () => id;
  let notSynced: string | null = null;
  if (readsBoard(commandArguments)) {
    // Each board the command ran on and what it answered; the last is what went up, when a lost race retried.
    const tries: { before: Board; result: CommandResult }[] = [];
    const sync = await syncBoard(project, (board) => {
      const result = runBoardCommand(board, commandArguments, makeId);
      tries.push({ before: board, result });
      return result.ok && result.board !== null ? result.board : board;
    }).catch((error: unknown): BoardSync => ({ synced: false, reason: failureText(error) }));
    const onOrigin = tries.at(-1);
    if (sync.synced && onOrigin !== undefined) {
      const { before, result } = onOrigin;
      // A checkout the sync could not move holds the edit as well, as it did before there was a sync:
      // the same change, not the command run again, whose new timestamps the next sync would publish as
      // a second comment.
      if (sync.checkout === 'stale' && result.ok && result.board !== null) {
        writeBoard(project, rebaseBoardChange(before, result.board, readBoard(project, false).board));
      }
      // The prompt of a card's next run is made from the checkout's board, so what an agent says on the card
      // from its worktree is put there too, when the sync could not bring that checkout up to origin.
      if (verb === 'comment' && home !== project && result.ok && result.board !== null) commentInCheckout(home, before, result.board);
      return answer(await withLanded(project, commandArguments, result));
    }
    if (!sync.synced) notSynced = sync.reason;
  } else if (read.reseeded) {
    // The usage alone changes no card, but the read above rewrote the explanation files, and only a
    // sync commits that rewrite and leaves the checkout clean (board-decision-8). One that fails is
    // handled in writeHere as a card change's is.
    const sync = await syncBoard(project).catch((error: unknown): BoardSync => ({ synced: false, reason: failureText(error) }));
    if (!sync.synced) notSynced = sync.reason;
  }
  return answer(await withLanded(project, commandArguments, writeHere(project, read.board, commandArguments, makeId, notSynced, read.reseeded ? docsBefore : null)));
}

// The comment alone, not the card's new date: a card the checkout holds in an old column would then be the
// newer one at the next sync, and go back to that column on origin.
function commentInCheckout(checkout: string, before: Board, after: Board): void {
  const { board, brokenFiles } = readBoard(checkout, false);
  if (brokenFiles.length > 0) return;
  for (const { id, comments = [] } of after.columns.flatMap((column) => column.cards)) {
    const added = comments.slice(cardById(before, id)?.comments?.length ?? 0);
    const card = cardById(board, id);
    if (card === undefined || added.length === 0) continue;
    const isThere = (comment: CardComment) => card.comments?.some(({ at, body }) => at === comment.at && body === comment.body) === true;
    if (added.every(isThere)) return;
    card.comments = [...(card.comments ?? []), ...added];
    writeBoard(checkout, board);
  }
}

// A move into a finished or cancelled column, once written, releases the card's worker pane through the
// app, and says so after the move's own line (workers-decision-1).
async function withLanded(project: string, commandArguments: readonly string[], result: CommandResult): Promise<CommandResult> {
  const card = finishedByMove(commandArguments, result);
  return card === null ? result : withLandedLine(result, await askLanded('card', card, project));
}

// The command run on this folder's board and written here. Against the board as it stands a moment
// before the write, not the one opened: runBoardCommandOnLatest says why. Written before the line is
// printed, so a failed write is what you see rather than a success message about a change that is not
// on disk. `notSynced` is why origin could not take it, when that was tried and failed. `docsBefore`
// is the seeded docs before the read rewrote them, when it did.
function writeHere(project: string, opened: Board, commandArguments: readonly string[], makeId: () => string, notSynced: string | null, docsBefore: Record<string, string | null> | null): CommandResult {
  const result = runBoardCommandOnLatest(opened, commandArguments, () => readBoard(project, false).board, makeId);
  const changes = result.ok && result.board !== null;
  if (notSynced !== null) {
    // Any linked worktree, not only the app's (isLinkedWorktree): every one holds its branch's board.
    const inWorktree = holdsWorktree(project);
    // A doc the read rewrote rides the branch as a card file would (notSyncedRefusal), so a worktree
    // gets it back as it was. The read or usage is still answered: only the rewrite is not kept.
    const docsKept = docsBefore !== null && notSyncedRefusal(inWorktree, true, notSynced) === null;
    if (docsBefore !== null && !docsKept) putBackSeededDocs(project, docsBefore);
    const refusal = notSyncedRefusal(inWorktree, changes, notSynced);
    if (refusal !== null) return { ok: false, message: refusal };
    // Only over something written here: a refusal, a read or a help line warned of a write that never
    // happened, beside a reason (`cannot lock ref`) that had nothing to do with what was asked.
    if (changes || docsKept) process.stderr.write(`${notSyncedWarning(notSynced)}\n`);
  }
  if (result.ok && result.board !== null) writeBoard(project, result.board);
  return result;
}

function answer(result: CommandResult): number {
  if (!result.ok) {
    process.stderr.write(`${result.message}\n`);
    return 1;
  }
  process.stdout.write(`${result.output}\n`);
  return 0;
}

// One door out for every failure: a line on stderr and exit 1, the same shape a refused command
// already uses. The reads and the write are the paths that throw — a board that cannot be read, a
// board that cannot be replaced — and without this those two are the only ones that answer an agent
// with a node stack trace instead of a sentence. What the line says is failureLine's decision, in
// command/failure-line.ts, shared by every program the dashboard command runs.
export async function runBoardProgram(commandArguments: readonly string[]): Promise<number> {
  try {
    if (commandArguments[0] === 'guard') return await runGuardProgram(commandArguments.includes('--jobs'), commandArguments.includes('--worker'));
    return await run(commandArguments);
  } catch (error: unknown) {
    process.stderr.write(`${failureLine(error)}\n`);
    return 1;
  }
}

// The file DASHBOARD_BOARD names, refused with the board turned off as `dashboard board` is. The guard
// is a hook of every session, not the board's, and goes on answering.
export async function runBoardFile(words: readonly string[]): Promise<number> {
  if (words[0] !== 'guard') {
    const project = process.env.DASHBOARD_PANE_PROJECT || null;
    loadFeatureSwitches(project);
    const refusal = commandRefusal('board', project);
    if (refusal !== null) {
      process.stderr.write(`${refusal}\n`);
      return 1;
    }
  }
  return runBoardProgram(words);
}
