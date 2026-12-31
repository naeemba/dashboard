import type { ProjectNamed } from '../projects/project-named';
import type { RunWords } from './session-cli';
import type { PaneMark, Refused } from '../../shared/app/bridge';
import type { PaneStatus } from './status-lines';
import type { OpenPullRequest } from '../board/merge-request';
import type { PoolPorts } from './pane-pool-ports';
import type { MainNotice } from '../messages/notice';
import type { Address } from '../messages/message-store';
import type { AskingAgent } from './asking-agent';
import type { WorkflowRun } from './watchdog';
import type { HookLeft } from './hooks-left';
import type { WorkerStops } from './worker-stops';

// What session-requests.ts is handed by core.ts (session-request-ports.ts), and by its tests' fixture.

// What a worker is started on. Whether it is a Claude screen or Claude Code in the pane's terminal,
// and what either is started with, is pane.dispatch's (actions/pane/dispatch.ts).
export type WorkerStart = Pick<RunWords, 'prompt' | 'as' | 'choice' | 'name' | 'asker' | 'pick'> & { directory: string; cardId: string | null; dispatcherPath: string };

export type SessionPorts = {
  // The open project a folder is in — its checkout or one of its worktrees — or -1.
  slotOf(directory: string): number;
  // The open project with exactly this path, or -1: a pane's project, which a folder inside it is not.
  slotOfProject(projectPath: string): number;
  projectPath(slot: number): string | undefined;
  // Every open project's slot and name, the manager's included, in page order.
  openSlots(): readonly { slot: number; name: string }[];
  // The project ~/.dashboard/projects.yaml gives that name or aka (project-named.ts's projectNamed).
  findProject(word: string): ProjectNamed;
  // project.open's, for a claim's --project: its slot, or why not.
  openProject(path: string, name: string): Promise<number | Refused>;
  // The project's open terminals, ascending, main first.
  openPanes(slot: number): readonly number[];
  agentIn(id: string): boolean;
  // Whether the pane's agent is in a turn, read off its screen (slot-panes.ts): the one word on a turn
  // the person interrupted, which runs no Stop hook.
  inTurn(id: string): boolean;
  // What is running in the pane when something is (pane-reading.ts's paneIsBusy), or null.
  busyWith(id: string): string | null;
  directoryOf(id: string): string | undefined;
  // The path of the page whose main dispatched the worker in the pane now, or undefined when it holds
  // none of main's: one a session run started, or one resumed at launch because the pane held one when
  // the app quit, its dispatcher read back from the saved layout. Main clears it the moment that stops
  // being true — the agent exits, something else is started in the pane, or the pane closes — so
  // release never kills what somebody else put there afterwards.
  dispatcherOf(id: string): string | undefined;
  // The key of the agent of the runner's that hears of the worker in the pane, and of one that asked for
  // something, while an agent sits there; undefined when that is the page's main (agent-panes.ts).
  agentHearing(id: string): number | undefined;
  agentAt(dispatcherPath: string, asker: AskingAgent): number | undefined;
  // That agent, also while none sits there: what the app itself sends the worker leaves it as it is.
  askerOf(id: string): AskingAgent | undefined;
  // pane.open: a fresh worker, a shell in the project, at the lowest number going.
  open(slot: number): Promise<{ index: number } | Refused>;
  // The agent of the runner's the rules name for the project's workers, null for the platform's default.
  workerAgent(projectPath: string): string | Refused | null;
  // pane.dispatch, for a card's or a throwaway's worker as main sets it up. `dispatcherPath` is the page
  // whose main the worker reports to, saved so a restart starts that main.
  startWorker(id: string, start: WorkerStart): Promise<{ output: string } | Refused>;
  // pane.close.
  close(id: string): Promise<{ output: string } | Refused>;
  // The text as a screen's prompt, or typed into the pane's shell with Enter after it, handing the pane
  // to no main (panePrompt, which pane.send ends in). Answers why it was not sent, or null.
  prompt(id: string, text: string): string | null;
  // pane.send: the text as a screen's prompt, or typed into the pane's shell with Enter after it. Sent
  // by the main of `dispatcherPath`; `handed` when the pane's agent became its worker.
  // `from` is the session that asked, null for the app's own words.
  send(id: string, text: string, dispatcherPath: string, from: Address | null, asker?: AskingAgent): Promise<{ output: string; handed: boolean } | Refused>;
  // pane.model: the worker moved onto the model named, a screen's session or the terminal's Claude Code.
  model(id: string, name: string): Promise<{ output: string } | Refused>;
  // What the pane's frame and the needs notice draw of its worker: a hook's state, a finish once its
  // verdict is in, and `reported` once main has read a finished worker's report.
  mark(id: string, state: PaneMark): void;
  // The pane's bar says it waits out the usage limit (usage-limit.ts), or no longer does, for null.
  limited(id: string, state: string | null): void;
  // The worker ended a turn with nothing left running, its own and not the app's question: the browser
  // asks it about the tabs it still holds (tab-idle.ts).
  turnEnded(id: string): void;
  // The worker ended a turn on `text`, the last message its Memory entry is cut from, beside the
  // transcript its Stop hook named (session-index-store.ts's reported).
  reported(id: string, text: string, transcript: string | undefined): void;
  // A message into that project's main session, queued behind whatever it is doing (chat-decision-7).
  // Answers with the id `withdraw` takes it back by while it still waits in the queue; an
  // information-only one is held for the next that wakes main (mailbox.ts).
  tell(slot: number, notice: MainNotice): string;
  // The same to the main of a project, which may be closed: it is told when the project opens.
  tellProject(projectPath: string, notice: MainNotice): void;
  withdraw(slot: number, messageId: string): void;
  // A message to that main written down and not told yet, and then told, as `text` says it by then
  // (docs/messages). Each answers the id `withdraw` takes it back by.
  draft(slot: number, text: string): string;
  tellDraft(slot: number, draft: string, text: string): string;
  // What the count of messages two sessions send each other is started again by (exchange.ts): the
  // worker's report to the main in the slot, and a prompt you typed into a worker's terminal.
  gaveReport(id: string, slot: number): void;
  personTyped(id: string): void;
  // The worktree a card was shipped into, if it still has one.
  cardWorktree(projectPath: string, cardId: string): string | undefined;
  // The worker at work in a worktree, if one is (agent-in-worktree.ts).
  agentAtWorkIn(worktree: string, except?: string): string | undefined;
  // A warning is what the answer says beside the path: a base that could not be fetched.
  // At `from` when given (--from), else a new branch off the base.
  // `leavesSetUp` for one whose worker sets it up itself, by the command it answers (worktree/make.ts).
  makeWorktree(projectPath: string, title: string, from?: string, leavesSetUp?: boolean): Promise<{ worktreePath: string; warning?: string; toSetUp?: string }>;
  // The same for a card that has none yet, on the card's record from then on as a shipped one is. Its worker sets
  // it up itself.
  makeCardWorktree(projectPath: string, cardId: string): Promise<{ worktreePath: string; warning?: string; toSetUp?: string } | Refused>;
  // The command that sets up a card's worktree the app installed nothing in, undefined for any other folder.
  setUpLeft(worktreePath: string): string | undefined;
  // Marks the worktree a throwaway on disk, for the launch's sweep to find (throwaway-marker.ts).
  markThrowaway(worktreePath: string): Promise<void>;
  // Why `run --in` may not start a worker in the folder, or the worktree of the repository it is in,
  // undefined for a folder of the project's own checkout (run-folder.ts).
  checkRunFolder(projectPath: string, folder: string): Promise<{ worktree: string | undefined } | Refused>;
  // Whether the folder is a linked worktree's top, from its `.git` file (run-folder.ts).
  holdsWorktree(folder: string): boolean;
  // Whether a throwaway's folder is still there (pane.release).
  exists(worktreePath: string): boolean;
  prune(projectPath: string): Promise<void>;
  unfinished(worktreePath: string): Promise<string | null>;
  // Whether the branch a worktree is on has a merged pull request (pane finish).
  merged(worktreePath: string): Promise<boolean>;
  // The branch a worktree is on, which `pane landed --branch` finds its worker by.
  branch(worktreePath: string): Promise<string>;
  removeWorktree(worktreePath: string, projectPath: string): Promise<void>;
  // What `pane landed` asks of a worker beside what is held here (auto-release.ts): whether its page
  // puts the keyboard back on it. And the column its card is in when that is finished or cancelled,
  // which `pane finish` releases on and `pane list` marks. `fresh` reads it off the disk, for the one
  // question a `board move` made just before must count in; the rest read the move log's copy.
  hasKeyboard(id: string): boolean;
  finishedCard(id: string, read?: { fresh: boolean }): string | null;
  // `pane status`: the card whose worktree record names the pane, with the column it is in, and the
  // project's open pull requests, which throws when the forge cannot answer.
  paneCard(id: string): PaneStatus['card'];
  openPullRequests(projectPath: string): Promise<readonly OpenPullRequest[]>;
  // The model the pane's worker was started on, when one was chosen (pane-actions.ts).
  modelOf(id: string): string | null;
  // What main called the pane when it started work there (pane-actions.ts), for the label column.
  taskNameOf(id: string): string | undefined;
  // A worker closed by `pane landed`, why, and what pane.release answered: logged and shown.
  released(id: string, reason: string, output: string): void;
  // What became of the throwaway of a pane that went without a release: logged under its project.
  threwAway(id: string, said: string, projectPath: string): void;
  // A line in the log about the pane, under its project: each try turn-failures.ts makes.
  log(id: string, message: string): void;
  // What the pane pool (actions/pane/queue.ts) is built on beside what is held here: its file, the
  // settings and the boards, and the start of a ship or a column's run.
  pool: PoolPorts;
  // settings.workers.stallMinutes, read at each look (stall.ts).
  stallMinutes(): number;
  // What the watchdog asks of the machine (watchdog.ts): the session in the pane, or main's in its
  // slot, interrupted as Escape would; how many shells it runs, null where that cannot be read; and
  // the workflow run its transcript's session wrote last (watchdog-readings.ts).
  interrupt(id: string): void;
  shellsAlive(id: string): number | null;
  lastWorkflowRun(transcript: string): WorkflowRun | null;
  // The jobs of the job queue the pane's agent registered and waits on, each named, while they are
  // queued or running (job-queue.ts's waitingFor).
  jobsWaiting(pane: string): string[];
  // What each worker's hooks last said (worker-stops.ts), and what those of a project's terminals said to
  // no app (hooks-left.ts).
  stops: WorkerStops;
  hooksLeft(projectPath: string): ReadonlyMap<number, HookLeft>;
  // The pane's command got a hook through: one it left before that is dropped.
  hookHeard(id: string): void;
  // Where a path really is (real-path.ts): git lists a throwaway by it, a pane's folder keeps the
  // spelling its project was opened by.
  realPath(path: string): string;
};
