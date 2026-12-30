import type { AgentPick } from '../../shared/agents/agent-pick';
import type { Refused, ShipResult, WorktreeEntry } from '../../shared/app/bridge';
import { allCards, cardById, columnProblem, isColumnNamed, listedColumn, selectionOf, textToAgreeOf, type Board, type Column } from '../../shared/board/board';
import { renamedTo, type ColumnRename } from '../../shared/board/column-changes';
import { isRunVerdict, isRunWait, RUN_ENDS, type RunMark, type RunMarks, type RunProgress, type RunsShown, type RunVerdict, type RunWait } from '../../shared/board/column-run';
import { textToAgree } from '../../shared/board/column-type';
import { mergedAt } from '../../shared/board/pull-request-line';
import { isRecord } from '../../shared/app/is-record';
import { NO_CHOICE, type WorkerChoice } from '../../shared/workers/worker-choice';
import { failureText } from '../../shared/errors/failure';
import { paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import { namedFiles } from '../../shared/ship/named-files';
import { isFilledText } from '../actions/input';
import { isNeedless, isRefused, needless } from '../actions/action';
import type { MadeWorktree } from '../actions/worktree/make';
import type { QueuedStart } from '../actions/pane/queue';
import type { BaseBranch } from '../app/base-branch';
import type { KeptValue } from '../records/state';
import { cardAlone } from '../ship/card-brief';
import { notOpenRefusal } from '../ship/ship';
import { entryForCard } from '../ship/worktree-store';
import type { QueueEntry, StartWait } from '../workers/pane-pool';
import type { WorkerStop } from '../workers/worker-stops';
import type { WorktreeHeld } from '../workers/worktree-held';
import { MOST_RUNS, runCounts } from './run-counts';
import { askForResult, runPrompt } from './run-prompt';
import { nextStep } from './run-steps';
import { seenInstructions } from './seen-instructions';

// The runs of the columns that have an instruction (board-decision-23): one agent on one card, started by
// the pane pool, that reports pass or fail with `board result` (actions/card/result.ts) and is closed once
// it has, or asks the person a question first and waits for the answer (board-decision-25). Looked at on
// every drain of the pool, which every hook, every pane let go of and a timer ask for.

export type ColumnRunPorts = {
  kept: KeptValue;
  // The instructions the person has read (seen-instructions.ts).
  keptSeen: KeptValue;
  // How often each card ran in a column (run-counts.ts).
  keptCounts: KeptValue;
  // The person moved the card past its run, still on (run-moves.ts).
  movedPast(projectPath: string, cardId: string): void;
  board(projectPath: string): Board;
  worktrees(): readonly WorktreeEntry[];
  recordWorktree(entry: WorktreeEntry): WorktreeEntry;
  dropDeadWorktrees(): void;
  // worktree.make's throwaway kind, which takes the project's queue and fetches for itself.
  makeWorktree(projectPath: string, title: string, from?: string, leavesSetUp?: boolean): Promise<MadeWorktree>;
  // The files a worktree holds uncommitted, less the board's (workChanges).
  uncommitted(worktreePath: string): Promise<string[]>;
  baseBranch(projectPath: string): Promise<BaseBranch>;
  recipe(projectPath: string): string;
  slotOf(projectPath: string): number;
  agentIn(pane: string): boolean;
  // Whether the card's agent is in a turn, or paused on work that wakes it.
  agentWorksIn(slot: number, pane: number | null): boolean;
  // What that pause waits on, null while it is in a turn.
  pausedOn(slot: number, pane: number | null): string | null;
  worktreeHeld(worktree: string, except?: string): WorktreeHeld | undefined;
  stopOf(pane: string): WorkerStop | undefined;
  // The app's own words to an agent, as its next turn.
  ask(pane: string, text: string): void;
  // pane.release: the agent closed with its pane.
  release(pane: string): Promise<{ output: string } | Refused>;
  // The agent of the runner's the rules name for the project's workers, or `named` where a column names one, null
  // for a Claude's; and its start on a card, `pick` for the column's own.
  workerAgent(projectPath: string, named?: string): string | Refused | null;
  startAgentOnCard(projectPath: string, cardId: string, prompt: string, pick?: AgentPick): Promise<{ output: string } | Refused>;
  // Why such an agent would not be held in the sandbox now, or null when it would. Refused when no agent can
  // start there at all.
  sandboxRefusal(projectPath: string, pick?: AgentPick): Promise<string | Refused | null>;
  attachPane(entry: WorktreeEntry, slot: number, prompt: string, choice: WorkerChoice): Promise<ShipResult>;
  // card.sit: the card moved between two columns, starting nothing. Written when it returns; answers why it
  // was not, or null when it was or the card is in `from` no more.
  sit(projectPath: string, cardId: string, from: string, to: string): Promise<string | null>;
  queue<T>(projectPath: string, run: () => Promise<T>): Promise<T>;
  // What the review sweep holds of the card's last review is over.
  forgetReview(cardId: string): void;
  // The pane pool looked at again: what a run waited for may have changed.
  drain(): void;
  // What waits in that pool, and why.
  waiting(): readonly QueuedStart[];
  tellMain(projectPath: string, text: string): void;
  // What the project's cards show of their runs changed: its board is read again.
  marked(projectPath: string): void;
  now(): number;
};

// `startedAt` is null until its agent is in its pane, which can take minutes. Such a run is not kept
// over a restart: its start is still in the pool's queue. The person's answer to a question sets it again.
// `inSandbox` is absent on one started by a version that did not write it. `question` is what its agent waits
// for the person to answer (board-decision-25), kept but not shown from `answeredAt` until that turn ends.
// Not a mark: those go when the card moves on, and the agent waits all the same.
// `begunAt` is when it began, whatever its answers did to `startedAt`; absent on one an older version began.
// `isLeft` is of a run left to finish, whose card was moved as its agent came up, or by the person while it
// worked: its result moves the card no more, and the card's next run waits for it (board-decision-27).
// `sitsIn` is the column its card was put in to sit in while it works, until the person moves the card
// (board-decision-32).
export type ColumnRun = { projectPath: string; cardId: string; title: string; column: string; startedAt: number | null; begunAt?: number; inSandbox?: boolean; askedAt?: number; question?: { text: string; since: number; answeredAt?: number }; result?: RunVerdict; isLeft?: boolean; sitsIn?: string };
type KeptMark = RunMark & { projectPath: string; cardId: string };
type EndedRun = Pick<ColumnRun, 'projectPath' | 'cardId' | 'title' | 'column' | 'sitsIn'>;

const isCard = (value: Record<string, unknown>): boolean => isFilledText(value.projectPath) && isFilledText(value.cardId) && isFilledText(value.column);
const isTimeOrUndefined = (value: unknown): boolean => value === undefined || typeof value === 'number';
const isRun = (value: unknown): value is ColumnRun => isRecord(value) && isCard(value) && typeof value.title === 'string'
  && typeof value.startedAt === 'number' && isTimeOrUndefined(value.askedAt) && isTimeOrUndefined(value.begunAt)
  && (value.inSandbox === undefined || typeof value.inSandbox === 'boolean') && (value.question === undefined || (isRecord(value.question) && typeof value.question.text === 'string' && typeof value.question.since === 'number' && isTimeOrUndefined(value.question.answeredAt)))
  && (value.result === undefined || isRunVerdict(value.result)) && (value.isLeft === undefined || typeof value.isLeft === 'boolean') && (value.sitsIn === undefined || isFilledText(value.sitsIn));
const isMark = (value: unknown): value is KeptMark => isRecord(value) && isCard(value) && (isRunWait(value.ended) || RUN_ENDS.some((ended) => ended === value.ended))
  && typeof value.reason === 'string' && typeof value.since === 'number';
const listed = <T>(value: unknown, is: (each: unknown) => each is T): T[] => (Array.isArray(value) ? value.filter(is) : []);

// How long a clean answer about a worktree's files holds. Short: an agent writes them by the second.
export const FILES_ASKED_MS = 5_000;

// Over in a moment, and said at every look at a run held for longer by something else: no card shows it.
const FILES_CHECKED = 'its files are being checked';

export type ColumnRuns = ReturnType<typeof columnRuns>;

export function columnRuns(ports: ColumnRunPorts) {
  const read = ports.kept.read();
  const kept = isRecord(read) ? read : {};
  // An agent asked for its result as the app closed is asked anew: the restart may have ended the turn it
  // was answering in, and a second stop ends the run.
  const runs = new Map<string, ColumnRun>(listed(kept.runs, isRun).map((run) => [run.cardId, { ...run, askedAt: undefined }]));
  // The runs a restart came to, whose agent it may have cut off in the middle of its work.
  const cameBack = new Set(runs.values());
  const marks = new Map<string, KeptMark>(listed(kept.marks, isMark).map((mark) => [mark.cardId, mark]));
  // The branches an agent in the sandbox worked on. Kept past their worktrees' records, which go with the
  // folder: a run that made the worktree again from the card's branch would take its files for a person's.
  const sandboxedBranches = new Set<string>(listed(kept.sandboxedBranches, isFilledText));
  const branchKey = (projectPath: string, branch: string): string => `${projectPath}\0${branch}`;
  const seen = seenInstructions(ports.keptSeen);
  const counts = runCounts(ports.keptCounts);

  // The runs that are over and whose pane is being closed. Not the panes: a worktree's record lets go of its
  // pane before the close is through, and a look in between would end the run again, its agent gone.
  const closing = new Set<ColumnRun>();
  // Each worktree's uncommitted files as last read, and those being read now.
  const files = new Map<string, { names: string[]; at: number }>();
  const reading = new Set<string>();
  // The queue entries whose main heard of the files that hold them.
  const toldOf = new Set<string>();

  const save = () => ports.kept.write({ runs: [...runs.values()].filter((run) => run.startedAt !== null), marks: [...marks.values()], sandboxedBranches: [...sandboxedBranches] });

  // The card of a run that ends without moving it on, put back from where it sat: its column says what became of
  // it, and is the one to run again. One that sits there no more stays where it is. Main hears of one that could
  // not be put back: it has no mark, and looks like work under way.
  function comeBack({ projectPath, cardId, title, column, sitsIn }: EndedRun): void {
    if (sitsIn === undefined) return;
    void ports.sit(projectPath, cardId, sitsIn, column).then((refused) => {
      if (refused !== null) ports.tellMain(projectPath, `The run of ${column} on "${title}" is over, but the card is still in ${sitsIn}, where it sat meanwhile, and could not be put back in ${column}: ${refused}. Tell the person: nobody works on it.`);
    });
  }

  // A card has one mark. Not for a card moved on, which can have the mark of where it is now. One the board
  // cannot read now gets it, and shows it once its file is mended. An end is not shown on a card that is back
  // and waits to run there again: that run is the one to come.
  function mark(run: EndedRun, ended: RunMark['ended'], reason: string): void {
    const { projectPath, cardId, column } = run;
    comeBack(run);
    if (isElsewhere(ports.board(projectPath), cardId, column) || (!isRunWait(ended) && isQueued(projectPath, cardId, column))) return;
    marks.set(cardId, { projectPath, cardId, column, ended, reason, since: ports.now() });
    save();
    ports.marked(projectPath);
  }
  // With `column`, only the mark of a run of that one: the card can wait in the next column already.
  function unmark(cardId: string, column?: string): void {
    const gone = marks.get(cardId);
    if (gone === undefined || (column !== undefined && gone.column !== column)) return;
    marks.delete(cardId);
    save();
    ports.marked(gone.projectPath);
  }
  // The card marked as one that waits for the person, and main told, once for as long as it waits.
  // `agentsWords` go last, under a line that says whose they are: main must not read them as the app's.
  function markWaiting(run: EndedRun, wait: RunWait, reason: string, onCard = reason, agentsWords = ''): void {
    const before = marks.get(run.cardId);
    if (before?.ended === wait && before.column === run.column) return;
    mark(run, wait, onCard);
    ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" waits for the person: ${reason}. Tell them; it is not yours to start.${agentsWords}`);
  }

  // Not needed rather than failed: nothing went wrong.
  function waitsForPerson(run: Pick<ColumnRun, 'projectPath' | 'cardId' | 'title' | 'column'>, wait: RunWait, reason: string): Refused {
    markWaiting(run, wait, reason);
    return needless(`the run of ${run.column} on "${run.title}" waits for the person: ${reason}`);
  }

  const entryOf = (cardId: string): WorktreeEntry | undefined => entryForCard(ports.worktrees(), cardId);
  // The pane its worktree's record names, on the page its project is on now, or undefined.
  function paneOf(entry: WorktreeEntry | undefined): string | undefined {
    if (entry === undefined || entry.pane === null) return undefined;
    const slot = ports.slotOf(entry.projectPath);
    return slot === -1 ? undefined : terminalId(slot, entry.pane);
  }
  const isAtWork = (pane: string): boolean => ports.agentWorksIn(paneFromId(pane).slot, paneFromId(pane).index);
  // A pause is named with what it waits on, so a server left running reads as that and not as work.
  function atWorkOn(pane: string): string {
    const { slot, index } = paneFromId(pane);
    const pause = ports.pausedOn(slot, index);
    return pause === null ? `an agent is still at work on the card in ${paneLabel(index)}`
      : `the card's agent ended its turn but is paused in ${paneLabel(index)}, ${pause}: stop anything it left running, if its work is done`;
  }

  const notOver = (run: ColumnRun): string => `the run of ${run.column} on the card is not over`;

  // Asked of git behind the answer, and the pool looked at again when nothing is in the way or the files are others.
  async function readFiles(worktreePath: string): Promise<void> {
    if (reading.has(worktreePath)) return;
    reading.add(worktreePath);
    const before = files.get(worktreePath)?.names.join('\0');
    // A folder git cannot answer for holds nothing back: the start says what is wrong with it.
    const names = await ports.uncommitted(worktreePath).catch((): string[] => []);
    reading.delete(worktreePath);
    files.set(worktreePath, { names, at: ports.now() });
    if (names.length === 0 || names.join('\0') !== before) ports.drain();
  }

  // Why the next run of a card waits though a slot is free, or null: two agents in one worktree would write
  // over each other, and a run on files nobody committed would report on work that is on no branch. A ship
  // waits only for the run to be over: begun in the turn that reported, it would be refused for that agent.
  // `board` is the project's, for a caller that has just read it.
  function held({ id, cardId, projectPath, work }: QueueEntry, board?: Board): string | null {
    if (work.kind === 'ship') {
      const run = cardId === null ? undefined : runs.get(cardId);
      return run === undefined ? null : notOver(run);
    }
    const unread = cardId !== null && work.kind === 'column' ? unreadHold(projectPath, cardId, work, board) : null;
    if (unread !== null) return unread;
    const entry = cardId === null ? undefined : entryOf(cardId);
    if (entry === undefined) return null;
    const { worktreePath } = entry;
    const pane = paneOf(entry);
    const atWork = pane !== undefined && isAtWork(pane) ? atWorkOn(pane) : undefined;
    // Its agent can be idle for a moment, or wait for the person's answer, with the run not over.
    const left = runs.get(entry.cardId);
    const why = atWork ?? (left?.isLeft === true ? notOver(left) : undefined) ?? ports.worktreeHeld(worktreePath, pane)?.refused;
    if (why !== undefined) {
      files.delete(worktreePath);
      return why;
    }
    const known = files.get(worktreePath);
    const isFresh = known !== undefined && ports.now() - known.at < FILES_ASKED_MS;
    if (!isFresh) void readFiles(worktreePath);
    if (known === undefined || (!isFresh && known.names.length === 0)) return FILES_CHECKED;
    if (known.names.length === 0) return null;
    const reason = `its files are not committed (${namedFiles(known.names)}) in ${worktreePath}`;
    if (!toldOf.has(id)) {
      toldOf.add(id);
      ports.tellMain(projectPath, `The next run of "${entry.title}" waits: ${reason}. It starts once they are committed or put away.`);
    }
    return reason;
  }

  function isInColumn(board: Board, cardId: string, column: string): boolean {
    const at = selectionOf(board, cardId);
    return at !== null && at.column === listedColumn(board, column);
  }

  // Not the opposite of isInColumn: a card the board cannot find, as while its file does not parse, is in neither.
  function isElsewhere(board: Board, cardId: string, column: string): boolean {
    return selectionOf(board, cardId) !== null && !isInColumn(board, cardId, column);
  }

  // The column a run is of, as the board has it now, or why the run is over before it began.
  function columnOf(projectPath: string, cardId: string, name: string, board = ports.board(projectPath)): (Column & { instruction: string }) | Refused {
    const index = listedColumn(board, name);
    if (!isInColumn(board, cardId, name)) return needless(`card ${cardId} is not in ${name} any more`);
    const problem = columnProblem(board, index);
    if (problem !== null) return { refused: problem };
    const column = board.columns[index];
    return column.instruction === undefined ? needless(`${name} has no instruction any more`) : { ...column, instruction: column.instruction };
  }

  const hasAgreed = (projectPath: string, column: Column & { instruction: string }): boolean => seen.has(projectPath, textToAgree(column));

  // Why the run waits for the person to read its column's instruction, or null (board-decision-24). One that is
  // over before it began is not held: its start says why.
  function unreadHold(projectPath: string, cardId: string, { title, column: name }: { title: string; column: string }, board?: Board): string | null {
    const column = columnOf(projectPath, cardId, name, board);
    if (isRefused(column) || hasAgreed(projectPath, column)) return null;
    const reason = `nobody at this computer has read the instruction of ${name}, which came from git, an agent or an edit of the file`;
    markWaiting({ projectPath, cardId, title, column: name }, 'instruction to read', reason, 'it is new on this computer');
    return reason;
  }

  function noteSandboxed(): void {
    const before = sandboxedBranches.size;
    for (const { projectPath, branch, sandboxed } of ports.worktrees()) if (sandboxed) sandboxedBranches.add(branchKey(projectPath, branch));
    if (sandboxedBranches.size > before) save();
  }

  function isSandboxedBranch(projectPath: string, branch: string): boolean {
    noteSandboxed();
    return sandboxedBranches.has(branchKey(projectPath, branch));
  }
  function isOnSandboxedBranch(projectPath: string, cardId: string): boolean {
    const branch = entryOf(cardId)?.branch ?? cardById(ports.board(projectPath), cardId)?.branch;
    return branch !== undefined && isSandboxedBranch(projectPath, branch);
  }

  // A run on such a branch that no sandbox would hold, left for the person to start as a review of one is
  // (workers-decision-26).
  function leftForPerson(run: ColumnRun, why: string): Refused {
    return waitsForPerson(run, 'start by hand', `an agent in the sandbox worked on the card's branch, and this run would be outside it, with your rights: ${why.replace(/\.$/, '')}. `
      + `Run ${run.column} again on the board, or move the card out of it and back, to start it all the same`);
  }

  async function worktreeFor({ projectPath, cardId, title, inSandbox = false }: ColumnRun, isSandboxed: boolean): Promise<WorktreeEntry | Refused> {
    ports.dropDeadWorktrees();
    const existing = entryOf(cardId);
    if (existing !== undefined) return existing;
    const branch = cardById(ports.board(projectPath), cardId)?.branch;
    // Git would read it as a flag of its own.
    if (branch?.startsWith('-')) return { refused: `the card's branch, ${branch}, is no branch name` };
    const made = await ports.makeWorktree(projectPath, title, branch, inSandbox);
    return ports.recordWorktree({
      cardId, title, projectPath, branch: made.branch, worktreePath: made.worktreePath, pane: null,
      startedAt: new Date(ports.now()).toISOString(), reviewing: false,
      ...((inSandbox || isSandboxed) && { sandboxed: true as const }), ...(made.toSetUp !== undefined && { toSetUp: made.toSetUp }),
    });
  }

  async function start(run: ColumnRun, byHand: boolean): Promise<{ output: string } | Refused> {
    const { projectPath, cardId, title } = run;
    // The run's own column at each look: it can be renamed during the waits below.
    const before = columnOf(projectPath, cardId, run.column);
    if (isRefused(before)) return before;
    // The whole start goes by the agent the column names now.
    const model = before.model ?? null;
    const pick = before.agent === undefined ? undefined : { agent: before.agent, model };
    const agent = ports.workerAgent(projectPath, pick?.agent);
    if (isRefused(agent)) return agent;
    const isSandboxed = isOnSandboxedBranch(projectPath, cardId);
    // Asked even where the project's workers are the runner's: a machine or a profile can leave them unheld.
    // One the column names is asked about always: the reason it cannot start, a model it does not have say, is
    // then on the card and not only in its pane.
    const refusal = isSandboxed || (agent !== null && pick !== undefined) ? await ports.sandboxRefusal(projectPath, pick) : null;
    // Such an agent never starts outside the sandbox, so nothing here is for the person to say yes to.
    if (agent !== null && isRefused(refusal)) return refusal;
    const unheld = !isSandboxed ? null : isRefused(refusal) ? refusal.refused : refusal;
    if (unheld !== null && !byHand) return leftForPerson(run, unheld);
    const inSandbox = agent !== null || (isSandboxed && unheld === null);
    run.inSandbox = inSandbox;
    const entry = await worktreeFor(run, isSandboxed);
    if (isRefused(entry)) return entry;
    const slot = ports.slotOf(projectPath);
    if (slot === -1) return { refused: notOpenRefusal(title) };
    // An agent of an earlier run, or the one that built the card, idle in its pane: the new one is fresh.
    const pane = paneOf(entry);
    if (pane !== undefined && ports.agentIn(pane)) {
      const closed = await ports.release(pane);
      if (isRefused(closed)) return closed;
    }
    const base = await ports.baseBranch(projectPath);
    // Asked again after the waits above: a card moved on meanwhile must not get this column's agent.
    const column = columnOf(projectPath, cardId, run.column);
    if (isRefused(column)) return column;
    // Held for this in the queue already, so only a text written since then gets here.
    if (!hasAgreed(projectPath, column)) return { refused: `the instruction of ${run.column} changed as the run was starting, and you have not read the new one: run ${run.column} again on the board, or move the card out of it and back` };
    ports.forgetReview(cardId);
    const prompt = runPrompt({
      ...column, column: column.name, cardId, inSandbox, branch: entry.branch, base,
      recipe: ports.recipe(projectPath), card: cardAlone(ports.board(projectPath), cardId),
    });
    if (inSandbox) {
      const started = await ports.startAgentOnCard(projectPath, cardId, prompt, pick);
      if (isRefused(started)) return started;
    } else {
      // Queued as a ship is, so two starts of one project never pick the same free pane.
      // Asked again there: another agent may have come to the worktree during the waits, one in the sandbox too.
      const started = await ports.queue(projectPath, async () => {
        // The project's queue can hold this start for minutes, behind a ship that installs packages.
        const still = columnOf(projectPath, cardId, run.column);
        if (isRefused(still)) return still;
        const now = entryOf(cardId) ?? entry;
        // What the person said yes to was the branch as it was when they asked.
        const refused = !byHand && isSandboxedBranch(projectPath, now.branch) ? leftForPerson(run, 'that agent came to it while the run was starting') : ports.worktreeHeld(now.worktreePath);
        return refused ?? ports.attachPane({ ...now, reviewing: false }, slot, prompt, { ...NO_CHOICE, model });
      });
      if ('refused' in started) return started;
      if (!started.ok) return { refused: started.message };
    }
    const started = paneOf(entryOf(cardId));
    return { output: `${column.name} runs on "${title}" on ${entry.branch}${started === undefined ? '' : ` in pane ${started}`}` };
  }

  // One queued start, begun by the pane pool. It takes the place of the card's run before it, question and
  // all, unless it is refused while that one's agent is still in its pane.
  async function begin(projectPath: string, cardId: string, { title, column, byHand = false }: { title: string; column: string; byHand?: boolean }): Promise<{ output: string } | Refused> {
    const begunAt = ports.now();
    const run: ColumnRun = { projectPath, cardId, title, column, startedAt: null, begunAt };
    const replaced = runs.get(cardId);
    const replacedPane = paneOf(entryOf(cardId));
    runs.set(cardId, run);
    unmark(cardId);
    ports.marked(projectPath);
    const answer = await start(run, byHand).catch((error: unknown): Refused => ({ refused: failureText(error) }));
    if (isRefused(answer)) {
      const isStillThere = replacedPane !== undefined && paneOf(entryOf(cardId)) === replacedPane && ports.agentIn(replacedPane);
      if (replaced !== undefined && isStillThere) runs.set(cardId, replaced);
      else runs.delete(cardId);
      save();
      if (!isNeedless(answer)) mark(run, 'not started', answer.refused);
      ports.marked(projectPath);
      return answer;
    }
    run.startedAt = ports.now();
    // Moved while its agent came up, too late to call that off, and nobody was asked (personMoved).
    const board = ports.board(projectPath);
    if (isElsewhere(board, cardId, run.column)) run.isLeft = true;
    save();
    counts.began(run);
    ports.marked(projectPath);
    // Merged while it came up, when endAtMerge had no agent to close yet.
    const card = cardById(board, cardId);
    if (card !== undefined && mergedAt(card) >= begunAt) await endMerged(run);
    else sitDown(run, board);
    return answer;
  }

  // The card put where its column has it sit while the run works. Once the agent is up and not before: a card
  // whose run did not start would sit there with nobody on it.
  function sitDown(run: ColumnRun, board: Board): void {
    const { projectPath, cardId, column: name } = run;
    const column = columnOf(projectPath, cardId, name, board);
    if (isRefused(column) || column.working === undefined || isColumnNamed(column.working, name)) return;
    run.sitsIn = column.working;
    save();
    void ports.sit(projectPath, cardId, name, column.working);
  }

  function over(run: ColumnRun): void {
    if (runs.get(run.cardId) === run) runs.delete(run.cardId);
    save();
    ports.drain();
  }

  async function closePane(run: ColumnRun, pane: string): Promise<{ output: string } | Refused> {
    closing.add(run);
    const closed = await ports.release(pane).catch((error: unknown): Refused => ({ refused: failureText(error) }));
    closing.delete(run);
    return closed;
  }

  // The run let go of once its pane, if its agent is still in one, is closed, so the next one waits for it.
  async function close(run: ColumnRun, pane: string | undefined): Promise<void> {
    const closed = pane === undefined ? null : await closePane(run, pane);
    if (isRefused(closed)) ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" is over and its pane ${pane} did not close: ${closed.refused}`);
    over(run);
  }

  // A run whose card merged has no result to give, whatever its agent is in the middle of.
  async function endMerged(run: ColumnRun): Promise<void> {
    const pane = agentPane(run);
    if (run.result === undefined) ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" is over: the card's pull request merged.`);
    await close(run, pane);
    ports.marked(run.projectPath);
  }

  // `pane` while the run's agent is still in it.
  function lost(run: ColumnRun, pane: string | undefined): void {
    const why = pane !== undefined ? 'its agent stopped again without reporting one' : 'its agent is gone';
    endQuestion(run);
    mark(run, 'no result', why);
    const stays = isInColumn(ports.board(run.projectPath), run.cardId, run.column);
    // A card moved on has no mark, and is on this run no more.
    ports.marked(run.projectPath);
    ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" ended without a result: ${why}.${stays ? ` The card stays in ${run.column}; tell the person.` : ''}`);
    void close(run, pane);
  }

  // The question is moot: its answer's turn ended, or the result is in.
  function endQuestion(run: ColumnRun): void {
    if (run.question === undefined) return;
    delete run.question;
    save();
    ports.marked(run.projectPath);
  }

  // The pane the run's own agent is in, or undefined. A review takes the card's own pane once its agent is
  // idle, and what is in it then is the review's.
  function agentPane(run: ColumnRun): string | undefined {
    const entry = entryOf(run.cardId);
    const recorded = paneOf(entry);
    return recorded !== undefined && entry?.reviewing === false && ports.agentIn(recorded) ? recorded : undefined;
  }

  function look(): void {
    noteSandboxed();
    for (const run of [...runs.values()]) {
      const { startedAt } = run;
      if (startedAt === null || closing.has(run) || runs.get(run.cardId) !== run) continue;
      const pane = agentPane(run);
      const step = nextStep({ ...run, startedAt }, {
        hasAgent: pane !== undefined,
        isAtWork: pane !== undefined && isAtWork(pane),
        stop: pane === undefined ? undefined : ports.stopOf(pane),
        now: ports.now(),
      });
      if (step === 'lost') lost(run, pane);
      else if (step === 'forget') over(run);
      else if (pane !== undefined && step === 'close') void close(run, pane);
      else if (step === 'reopen') {
        delete run.question?.answeredAt;
        save();
        ports.marked(run.projectPath);
      } else if (pane !== undefined && step === 'ask') {
        endQuestion(run);
        run.askedAt = ports.now();
        save();
        const isAfterRestart = cameBack.delete(run);
        ports.ask(pane, askForResult(run.cardId, run.column, run.inSandbox ?? entryOf(run.cardId)?.sandboxed === true, isAfterRestart));
      }
    }
  }

  // A run on now, of any column: its card can have been moved on while it works. One whose question is open
  // waits for the person, and one with its result in, or given up on, is over but for its agent's last words.
  const isAsking = (run: ColumnRun): run is ColumnRun & { question: { text: string; since: number } } => run.question !== undefined && run.question.answeredAt === undefined;
  const isUnderWay = (run: ColumnRun): boolean => run.result === undefined && !closing.has(run) && !isAsking(run);
  // Why each queued run waited when last heard, by the queue's id, for as long as its files are being checked.
  let waitsHeard = new Map<string, StartWait>();
  function queuedRuns(): { projectPath: string; cardId: string; progress: RunProgress }[] {
    const before = waitsHeard;
    waitsHeard = new Map();
    return ports.waiting().flatMap(({ entry: { id, projectPath, cardId, work }, wait }) => {
      if (cardId === null || work.kind !== 'column') return [];
      const { isForPlace, why } = wait.why === FILES_CHECKED ? before.get(id) ?? wait : wait;
      waitsHeard.set(id, { isForPlace, why });
      return [{ projectPath, cardId, progress: { column: work.column, stage: isForPlace ? 'queued' : 'held', reason: why } }];
    });
  }
  const isQueued = (projectPath: string, cardId: string, column: string): boolean => (
    queuedRuns().some((each) => each.projectPath === projectPath && each.cardId === cardId && isColumnNamed(each.progress.column, column)));
  function underWayOn(projectPath: string, board: Board): Record<string, RunProgress> {
    // An entry whose card has left its column is dropped at the next drain.
    const queued = queuedRuns().flatMap(({ projectPath: of, cardId, progress }): [string, RunProgress][] => (
      of === projectPath && isInColumn(board, cardId, progress.column) ? [[cardId, progress]] : []
    ));
    const on = [...runs.values()].flatMap((run): [string, RunProgress][] => (
      run.projectPath === projectPath && isUnderWay(run) ? [[run.cardId, { column: run.column, stage: run.startedAt === null ? 'starting' : 'working', reason: '' }]] : []
    ));
    // The run that is on over the one that waits for it.
    return Object.fromEntries([...queued, ...on]);
  }

  // What each project's cards last showed of the queue.
  let queueShown = new Map<string, string>();
  function queueChanged(): void {
    const byProject = Map.groupBy(queuedRuns(), ({ projectPath }) => projectPath);
    const now = new Map([...byProject].map(([projectPath, queued]) => [projectPath, JSON.stringify(queued)]));
    for (const projectPath of new Set([...queueShown.keys(), ...now.keys()])) {
      if (queueShown.get(projectPath) !== now.get(projectPath)) ports.marked(projectPath);
    }
    queueShown = now;
  }

  // The marks of the cards still in the column their run was of, and the open questions.
  function marksOn(projectPath: string, board: Board): RunMarks {
    const left = [...marks.values()].flatMap(({ projectPath: of, cardId, column, ended, reason, since }): [string, RunMark][] => {
      if (of !== projectPath || selectionOf(board, cardId) === null) return [];
      if (isInColumn(board, cardId, column)) return [[cardId, { column, ended, reason, since }]];
      // Moved on: back in the column by a pull from git, it has no run that ended.
      marks.delete(cardId);
      return [];
    });
    const questions = [...runs.values()].filter(isAsking).flatMap(({ projectPath: of, cardId, column, question }): [string, RunMark][] => (
      of !== projectPath || selectionOf(board, cardId) === null ? [] : [[cardId, { column, ended: 'question', reason: question.text, since: question.since }]]
    ));
    // The mark over the question: what the card waits for where it is now is the next thing to do.
    return Object.fromEntries([...questions, ...left]);
  }

  return {
    begin,
    held,
    look,
    paneOf,
    mark,
    unmark,
    isOnSandboxedBranch,
    unreadHold,
    textToAgreeOf: (projectPath: string, name: string): string | undefined => textToAgreeOf(ports.board(projectPath), name),
    hasRead: seen.has,
    // The person has read this text: the runs that waited for that go on.
    agreed(projectPath: string, instruction: string): void {
      seen.add(projectPath, instruction);
      const board = ports.board(projectPath);
      for (const { projectPath: of, cardId, column, ended } of [...marks.values()]) {
        if (of === projectPath && ended === 'instruction to read' && textToAgreeOf(board, column) === instruction) marks.delete(cardId);
      }
      save();
      ports.marked(projectPath);
      ports.drain();
    },
    // Before a start is asked of the pool, so that one with nothing in its way starts in the same breath.
    async checkFiles(cardId: string): Promise<void> {
      const entry = entryOf(cardId);
      if (entry !== undefined) await readFiles(entry.worktreePath);
    },
    // The card's run ended by the merge of its pull request, unless it began after that; whether there was one.
    async endAtMerge(cardId: string, at: number): Promise<boolean> {
      const run = runs.get(cardId);
      if (run === undefined || (run.begunAt ?? run.startedAt ?? ports.now()) > at) return false;
      // One still starting is ended by `begin`, once its agent is up.
      if (run.startedAt !== null && !closing.has(run)) await endMerged(run);
      return true;
    },
    // Whether a run is on the card, or waits in the queue: what its pull request does, and its review, wait for it.
    hasRun: (cardId: string): boolean => runs.has(cardId) || queuedRuns().some((each) => each.cardId === cardId),
    // Whether the card has a run started or starting: nothing else moves it on for having an agent.
    isOn: (cardId: string): boolean => runs.has(cardId),
    // The run a result may be reported of, or why there is none.
    reporting(cardId: string): ColumnRun | Refused {
      const run = runs.get(cardId);
      if (run?.result !== undefined) return { refused: `the run of ${run.column} has its result already, ${run.result}` };
      return run === undefined || run.startedAt === null ? { refused: `no run is on card ${cardId}: only the agent that a column started reports a result` } : run;
    },
    // Answers why the run before it failed, when this is the card's second fail in the column.
    reported(run: ColumnRun, result: RunVerdict, reason: string): string | undefined {
      run.result = result;
      endQuestion(run);
      save();
      return counts.ended(run, result, reason);
    },
    // The agent stays in its pane, idle, until the person types there.
    asked(run: ColumnRun, question: string): void {
      run.question = { text: question, since: ports.now() };
      save();
      ports.marked(run.projectPath);
      ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" asks the person, who answers in its pane. Tell them; it is not yours to answer. Its agent's question:\n\n${question}`);
    },
    failedTwice(run: ColumnRun, before: string, reason: string): void {
      const reasons = `1. ${before} 2. ${reason}`;
      markWaiting(run, 'failed twice', 'it failed there twice', reasons, ` Its agents' reasons:\n\n${reasons}`);
    },
    // Only what the person types is an answer: a job's result or a message from another agent starts a turn too.
    // The stop it asked with is still the last one heard until the answer's turn begins, so the run is read
    // from here on, or its agent would be asked for a result before it had the answer.
    personTyped(pane: string): void {
      for (const run of runs.values()) {
        if (run.question === undefined || paneOf(entryOf(run.cardId)) !== pane) continue;
        run.startedAt = ports.now();
        run.question.answeredAt = run.startedAt;
        delete run.askedAt;
        save();
        ports.marked(run.projectPath);
      }
    },
    // A run at work goes on without its hold on the card. One that asks the person does not: they moved the
    // card past its question, and the card's next run takes its place.
    personMoved(cardId: string): void {
      counts.startOver(cardId);
      const run = runs.get(cardId);
      if (run === undefined || run.startedAt === null) return;
      run.isLeft = isUnderWay(run);
      delete run.sitsIn;
      save();
      if (run.result === undefined && !closing.has(run)) ports.movedPast(run.projectPath, cardId);
    },
    // A run, its mark and its count go by the column's name, and go on under the new one.
    renamed(projectPath: string, rename: ColumnRename, board: Board): void {
      const isTheirs = (each: { projectPath: string }): boolean => each.projectPath === projectPath;
      for (const run of [...runs.values()].filter(isTheirs)) {
        run.column = renamedTo(run.column, rename);
        if (run.sitsIn !== undefined) run.sitsIn = renamedTo(run.sitsIn, rename);
      }
      for (const mark of [...marks.values()].filter(isTheirs)) mark.column = renamedTo(mark.column, rename);
      counts.renamed(new Set(allCards(board).map((card) => card.id)), rename.from, rename.to);
      save();
      ports.marked(projectPath);
    },
    // The run of this column on the card ended by the person, its agent closed. One that is over already is
    // what they asked for: it ended while they were being asked.
    async stop(cardId: string, column: string): Promise<{ output: string } | Refused> {
      const run = runs.get(cardId);
      if (run === undefined || run.startedAt === null || run.result !== undefined || closing.has(run) || !isColumnNamed(run.column, column)) return { output: `no run of ${column} is on the card any more` };
      const pane = agentPane(run);
      const closed = pane === undefined ? null : await closePane(run, pane);
      if (isRefused(closed)) return { refused: `${run.column} goes on: ${closed.refused}` };
      over(run);
      ports.marked(run.projectPath);
      return { output: `stopped the run of ${run.column} on "${run.title}"` };
    },
    // Why no command moves the card now, or null: a command cannot be asked what becomes of the run.
    holdsFromCommand(cardId: string): string | null {
      const run = runs.get(cardId);
      if (run === undefined || !isUnderWay(run)) return null;
      const byResult = run.isLeft === true ? 'it was left to finish and its result moves nothing, so move the card once it is over, or leave it to' : 'the run\'s result does, or';
      return `the run of ${run.column} on "${run.title}" is not over, so no command moves the card: ${byResult} the person on the board, who is asked whether to stop it`;
    },
    // Why the card does not run here again until the person moves it or runs it again, or null.
    spent(run: Pick<ColumnRun, 'projectPath' | 'cardId' | 'title' | 'column'>): Refused | null {
      if (!counts.isSpent(run)) return null;
      return waitsForPerson(run, 'too many runs', `it ran there ${MOST_RUNS} times already. Run ${run.column} again on the board, or move the card out of it and back`);
    },
    // Why a run of this column on the card is not over, or null. The run of another column that has the card sit
    // here is one too.
    underWay(projectPath: string, cardId: string, column: string): string | null {
      const run = runs.get(cardId);
      const isSitting = run?.sitsIn !== undefined && isColumnNamed(run.sitsIn, column);
      if (run !== undefined && (isColumnNamed(run.column, column) || isSitting)) {
        if (isUnderWay(run)) return `${run.column} runs on this card already`;
        if (isAsking(run)) return `${run.column} waits for your answer, in its agent's pane`;
      }
      return isQueued(projectPath, cardId, column) ? `${column} waits to run on this card already` : null;
    },
    queueChanged,
    shown: (projectPath: string, board: Board): RunsShown => ({ runs: marksOn(projectPath, board), underWay: underWayOn(projectPath, board) }),
  };
}
