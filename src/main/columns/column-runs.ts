import type { Refused, ShipResult, WorktreeEntry } from '../../shared/app/bridge';
import { cardById, columnProblem, listedColumn, selectionOf, type Board, type Column } from '../../shared/board/board';
import { isRunResult, RUN_ENDS, type RunEnd, type RunMark, type RunMarks, type RunResult } from '../../shared/board/column-run';
import { isRecord } from '../../shared/app/is-record';
import { failureText } from '../../shared/errors/failure';
import { paneFromId, paneLabel, terminalId } from '../../shared/panes/terminals';
import { namedFiles } from '../../shared/ship/named-files';
import { isFilledText } from '../actions/input';
import { isNeedless, isRefused, needless } from '../actions/action';
import type { MadeWorktree } from '../actions/worktree/make';
import type { BaseBranch } from '../app/base-branch';
import type { KeptValue } from '../records/state';
import { cardAlone } from '../ship/card-brief';
import { notOpenRefusal } from '../ship/ship';
import { entryForCard } from '../ship/worktree-store';
import type { QueueEntry } from '../workers/pane-pool';
import type { WorkerStop } from '../workers/worker-stops';
import type { WorktreeHeld } from '../workers/worktree-held';
import { askForResult, runPrompt } from './run-prompt';
import { nextStep } from './run-steps';

// The runs of the columns that have an instruction (board-decision-23): one agent on one card, started by
// the pane pool, that reports pass or fail with `board result` (actions/card/result.ts) and is closed once
// it has. Looked at on every drain of the pool, which every hook, every pane let go of and a timer ask for.

export type ColumnRunPorts = {
  kept: KeptValue;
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
  // The agent of the runner's the rules name for the project's workers, null for a Claude's; and its start on a card.
  workerAgent(projectPath: string): string | Refused | null;
  startAgentOnCard(projectPath: string, cardId: string, prompt: string): Promise<{ output: string } | Refused>;
  attachPane(entry: WorktreeEntry, slot: number, prompt: string): Promise<ShipResult>;
  queue<T>(projectPath: string, run: () => Promise<T>): Promise<T>;
  // What the review sweep holds of the card's last review is over.
  forgetReview(cardId: string): void;
  // The pane pool looked at again: what a run waited for may have changed.
  drain(): void;
  tellMain(projectPath: string, text: string): void;
  // The marks of the project's cards changed: its board is read again.
  marked(projectPath: string): void;
  now(): number;
};

// `startedAt` is null until its agent is in its pane, which can take minutes. Such a run is not kept
// over a restart: nothing was started.
export type ColumnRun = { projectPath: string; cardId: string; title: string; column: string; startedAt: number | null; askedAt?: number; result?: RunResult };
type KeptMark = RunMark & { projectPath: string; cardId: string };

const isCard = (value: Record<string, unknown>): boolean => isFilledText(value.projectPath) && isFilledText(value.cardId) && isFilledText(value.column);
const isTimeOrUndefined = (value: unknown): boolean => value === undefined || typeof value === 'number';
const isRun = (value: unknown): value is ColumnRun => isRecord(value) && isCard(value) && typeof value.title === 'string'
  && typeof value.startedAt === 'number' && isTimeOrUndefined(value.askedAt) && (value.result === undefined || isRunResult(value.result));
const isMark = (value: unknown): value is KeptMark => isRecord(value) && isCard(value) && RUN_ENDS.some((ended) => ended === value.ended)
  && typeof value.reason === 'string' && typeof value.since === 'number';
const listed = <T>(value: unknown, is: (each: unknown) => each is T): T[] => (Array.isArray(value) ? value.filter(is) : []);

// How long a clean answer about a worktree's files holds. Short: an agent writes them by the second.
export const FILES_ASKED_MS = 5_000;

export type ColumnRuns = ReturnType<typeof columnRuns>;

export function columnRuns(ports: ColumnRunPorts) {
  const read = ports.kept.read();
  const kept = isRecord(read) ? read : {};
  const runs = new Map<string, ColumnRun>(listed(kept.runs, isRun).map((run) => [run.cardId, run]));
  const marks = new Map<string, KeptMark>(listed(kept.marks, isMark).map((mark) => [mark.cardId, mark]));
  // The branches an agent in the sandbox worked on. Kept past their worktrees' records, which go with the
  // folder: a run that made the worktree again from the card's branch would take its files for a person's.
  const sandboxedBranches = new Set<string>(listed(kept.sandboxedBranches, isFilledText));
  const branchKey = (projectPath: string, branch: string): string => `${projectPath}\0${branch}`;

  // The runs that are over and whose pane is being closed. Not the panes: a worktree's record lets go of its
  // pane before the close is through, and a look in between would end the run again, its agent gone.
  const closing = new Set<ColumnRun>();
  // Each worktree's uncommitted files as last read, and those being read now.
  const files = new Map<string, { names: string[]; at: number }>();
  const reading = new Set<string>();
  // The queue entries whose main heard what holds them, each with which hold it was.
  const toldOf = new Set<string>();

  const save = () => ports.kept.write({ runs: [...runs.values()].filter((run) => run.startedAt !== null), marks: [...marks.values()], sandboxedBranches: [...sandboxedBranches] });

  function mark(run: Pick<ColumnRun, 'projectPath' | 'cardId' | 'column'>, ended: RunEnd, reason: string): void {
    const { projectPath, cardId, column } = run;
    marks.set(cardId, { projectPath, cardId, column, ended, reason, since: ports.now() });
    save();
    ports.marked(projectPath);
  }
  function unmark(cardId: string): void {
    const gone = marks.get(cardId);
    if (gone === undefined) return;
    marks.delete(cardId);
    save();
    ports.marked(gone.projectPath);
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

  // Main told once of a hold that only a person or an agent can end.
  function tellHeld({ id, projectPath }: QueueEntry, what: 'files' | 'person', text: string): void {
    const key = `${id} ${what}`;
    if (toldOf.has(key)) return;
    toldOf.add(key);
    ports.tellMain(projectPath, text);
  }

  // Why the card waits for the person, or null: on a turn they typed the agent is theirs (run-steps.ts),
  // and only its pane being released goes on from there.
  function heldByPerson(queued: QueueEntry, { title }: WorktreeEntry, pane: string | undefined): string | null {
    if (pane === undefined || !ports.agentIn(pane) || ports.stopOf(pane)?.byUser !== true) return null;
    const where = paneLabel(paneFromId(pane).index);
    const start = queued.work.kind === 'ship' ? 'ship' : 'next run';
    tellHeld(queued, 'person', `The ${start} of "${title}" waits: the person is talking to the card's agent in ${where}. It starts once pane ${pane} is released.`);
    return `the person is talking to the card's agent in ${where}: release it to go on`;
  }

  // Why the next run of a card waits though a slot is free, or null: two agents in one worktree would write
  // over each other, and a run on files nobody committed would report on work that is on no branch. A ship
  // waits only for the run to be over: begun in the turn that reported, it would be refused for that agent.
  function held(queued: QueueEntry): string | null {
    const { cardId, work } = queued;
    const entry = cardId === null ? undefined : entryOf(cardId);
    const pane = paneOf(entry);
    if (work.kind === 'ship') {
      const run = cardId === null ? undefined : runs.get(cardId);
      if (run === undefined) return null;
      return (entry && heldByPerson(queued, entry, pane)) ?? `the run of ${run.column} on the card is not over`;
    }
    if (entry === undefined) return null;
    const { worktreePath } = entry;
    const atWork = pane !== undefined && isAtWork(pane) ? atWorkOn(pane) : undefined;
    const why = atWork ?? ports.worktreeHeld(worktreePath, pane)?.refused;
    if (why !== undefined) {
      files.delete(worktreePath);
      return why;
    }
    // The start would close this pane under them.
    const talking = heldByPerson(queued, entry, pane);
    if (talking !== null) return talking;
    const known = files.get(worktreePath);
    const isFresh = known !== undefined && ports.now() - known.at < FILES_ASKED_MS;
    if (!isFresh) void readFiles(worktreePath);
    if (known === undefined || (!isFresh && known.names.length === 0)) return 'its files are being checked';
    if (known.names.length === 0) return null;
    const reason = `its files are not committed (${namedFiles(known.names)}) in ${worktreePath}`;
    tellHeld(queued, 'files', `The next run of "${entry.title}" waits: ${reason}. It starts once they are committed or put away.`);
    return reason;
  }

  function isInColumn(board: Board, cardId: string, column: string): boolean {
    const at = selectionOf(board, cardId);
    return at !== null && at.column === listedColumn(board, column);
  }

  // The column a run is of, as the board has it now, or why the run is over before it began.
  function columnOf(projectPath: string, cardId: string, name: string): (Column & { instruction: string }) | Refused {
    const board = ports.board(projectPath);
    const index = listedColumn(board, name);
    if (!isInColumn(board, cardId, name)) return needless(`card ${cardId} is not in ${name} any more`);
    const problem = columnProblem(board, index);
    if (problem !== null) return { refused: problem };
    const column = board.columns[index];
    return column.instruction === undefined ? needless(`${name} has no instruction any more`) : { ...column, instruction: column.instruction };
  }

  function noteSandboxed(): void {
    const before = sandboxedBranches.size;
    for (const { projectPath, branch, sandboxed } of ports.worktrees()) if (sandboxed) sandboxedBranches.add(branchKey(projectPath, branch));
    if (sandboxedBranches.size > before) save();
  }

  // Why an agent outside the sandbox may not work on this branch, or null.
  function sandboxedRefusal(projectPath: string, cardId: string, branch: string): Refused | null {
    noteSandboxed();
    if (!sandboxedBranches.has(branchKey(projectPath, branch))) return null;
    return { refused: `an agent in the sandbox worked on ${branch}, and this project's agents now run outside it, with your rights: start one yourself with pane start --card ${cardId}` };
  }

  async function worktreeFor(projectPath: string, cardId: string, title: string, inSandbox: boolean): Promise<WorktreeEntry | Refused> {
    ports.dropDeadWorktrees();
    const existing = entryOf(cardId);
    if (existing !== undefined) return existing;
    const branch = cardById(ports.board(projectPath), cardId)?.branch;
    // Git would read it as a flag of its own.
    if (branch?.startsWith('-')) return { refused: `the card's branch, ${branch}, is no branch name` };
    const refused = branch === undefined || inSandbox ? null : sandboxedRefusal(projectPath, cardId, branch);
    if (refused !== null) return refused;
    const made = await ports.makeWorktree(projectPath, title, branch, inSandbox);
    return ports.recordWorktree({
      cardId, title, projectPath, branch: made.branch, worktreePath: made.worktreePath, pane: null,
      startedAt: new Date(ports.now()).toISOString(), reviewing: false,
      ...(inSandbox && { sandboxed: true as const }), ...(made.toSetUp !== undefined && { toSetUp: made.toSetUp }),
    });
  }

  async function start(projectPath: string, cardId: string, title: string, name: string): Promise<{ output: string } | Refused> {
    const agent = ports.workerAgent(projectPath);
    if (isRefused(agent)) return agent;
    const inSandbox = agent !== null;
    const before = columnOf(projectPath, cardId, name);
    if (isRefused(before)) return before;
    const entry = await worktreeFor(projectPath, cardId, title, inSandbox);
    if (isRefused(entry)) return entry;
    const sandboxed = inSandbox ? null : sandboxedRefusal(projectPath, cardId, entry.branch);
    if (sandboxed !== null) return sandboxed;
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
    const column = columnOf(projectPath, cardId, name);
    if (isRefused(column)) return column;
    ports.forgetReview(cardId);
    const prompt = runPrompt({
      ...column, column: column.name, cardId, inSandbox, branch: entry.branch, base,
      recipe: ports.recipe(projectPath), card: cardAlone(ports.board(projectPath), cardId),
    });
    if (inSandbox) {
      const started = await ports.startAgentOnCard(projectPath, cardId, prompt);
      if (isRefused(started)) return started;
    } else {
      // Queued as a ship is, so two starts of one project never pick the same free pane.
      // Asked again there: another agent may have come to the worktree during the waits, one in the sandbox too.
      const started = await ports.queue(projectPath, async () => {
        const now = entryOf(cardId) ?? entry;
        const refused = sandboxedRefusal(projectPath, cardId, now.branch) ?? ports.worktreeHeld(now.worktreePath);
        return refused ?? ports.attachPane({ ...now, reviewing: false }, slot, prompt);
      });
      if ('refused' in started) return { refused: started.refused };
      if (!started.ok) return { refused: started.message };
    }
    const started = paneOf(entryOf(cardId));
    return { output: `${column.name} runs on "${title}" on ${entry.branch}${started === undefined ? '' : ` in pane ${started}`}` };
  }

  // One queued start, begun by the pane pool.
  async function begin(projectPath: string, cardId: string, { title, column }: { title: string; column: string }): Promise<{ output: string } | Refused> {
    const run: ColumnRun = { projectPath, cardId, title, column, startedAt: null };
    runs.set(cardId, run);
    const answer = await start(projectPath, cardId, title, column).catch((error: unknown): Refused => ({ refused: failureText(error) }));
    if (isRefused(answer)) {
      runs.delete(cardId);
      if (!isNeedless(answer)) mark(run, 'not started', answer.refused);
      return answer;
    }
    run.startedAt = ports.now();
    save();
    return answer;
  }

  function over(run: ColumnRun): void {
    if (runs.get(run.cardId) === run) runs.delete(run.cardId);
    save();
    ports.drain();
  }

  // The run let go of once its pane is closed, so the next one waits for it.
  function close(run: ColumnRun, pane: string): void {
    closing.add(run);
    void ports.release(pane).catch((error: unknown): Refused => ({ refused: failureText(error) })).then((closed) => {
      closing.delete(run);
      if (isRefused(closed)) ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" is over and its pane ${pane} did not close: ${closed.refused}`);
      over(run);
    });
  }

  // `pane` while the run's agent is still in it.
  function lost(run: ColumnRun, pane: string | undefined): void {
    const why = pane !== undefined ? 'its agent stopped again without reporting one' : 'its agent is gone';
    mark(run, 'no result', why);
    const stays = isInColumn(ports.board(run.projectPath), run.cardId, run.column);
    ports.tellMain(run.projectPath, `The run of ${run.column} on "${run.title}" ended without a result: ${why}.${stays ? ` The card stays in ${run.column}; tell the person.` : ''}`);
    if (pane === undefined) over(run);
    else close(run, pane);
  }

  function look(): void {
    noteSandboxed();
    for (const run of [...runs.values()]) {
      const { startedAt } = run;
      if (startedAt === null || closing.has(run) || runs.get(run.cardId) !== run) continue;
      const entry = entryOf(run.cardId);
      const recorded = paneOf(entry);
      // A review takes the card's own pane once its agent is idle, and what is in it then is the review's.
      const pane = recorded !== undefined && entry?.reviewing === false && ports.agentIn(recorded) ? recorded : undefined;
      const step = nextStep({ ...run, startedAt }, {
        hasAgent: pane !== undefined,
        isAtWork: pane !== undefined && isAtWork(pane),
        stop: pane === undefined ? undefined : ports.stopOf(pane),
        now: ports.now(),
      });
      if (step === 'lost') lost(run, pane);
      else if (step === 'forget') over(run);
      else if (pane !== undefined && step === 'close') close(run, pane);
      else if (pane !== undefined && step === 'ask') {
        run.askedAt = ports.now();
        save();
        ports.ask(pane, askForResult(run.cardId, run.column, entry?.sandboxed === true));
      }
    }
  }

  return {
    begin,
    held,
    look,
    mark,
    unmark,
    // Before a start is asked of the pool, so that one with nothing in its way starts in the same breath.
    async checkFiles(cardId: string): Promise<void> {
      const entry = entryOf(cardId);
      if (entry !== undefined) await readFiles(entry.worktreePath);
    },
    // Whether the card has a run started or starting: nothing else moves it on for having an agent.
    isOn: (cardId: string): boolean => runs.has(cardId),
    // The run a result may be reported of, or why there is none.
    reporting(cardId: string): ColumnRun | Refused {
      const run = runs.get(cardId);
      if (run?.result !== undefined) return { refused: `the run of ${run.column} has its result already, ${run.result}` };
      return run === undefined || run.startedAt === null ? { refused: `no run is on card ${cardId}: only the agent that a column started reports a result` } : run;
    },
    reported(run: ColumnRun, result: RunResult): void {
      run.result = result;
      save();
    },
    // What the board shows: the marks of the cards still in the column their run was of.
    marksOn(projectPath: string, board: Board): RunMarks {
      return Object.fromEntries([...marks.values()].flatMap(({ projectPath: of, cardId, column, ended, reason, since }) => {
        if (of !== projectPath || selectionOf(board, cardId) === null) return [];
        if (isInColumn(board, cardId, column)) return [[cardId, { column, ended, reason, since }]];
        // Moved on: back in the column by a pull from git, it has no run that ended.
        marks.delete(cardId);
        return [];
      }));
    },
  };
}
