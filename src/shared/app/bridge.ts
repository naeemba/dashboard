import type { EffortLevel, ModelInfo, PermissionMode, PermissionResult, RewindFilesResult, SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk';
import type { NewPane } from '../panes/pane-kind';
import type { AgentPick } from '../agents/agent-pick';
import type { Content, QuestionAnswer, SessionSetting } from '../agents/agent-record';
import type { SessionLine } from '../agents/session-line';
import type { CommandRow } from '../chat/chat-commands';
import type { PermissionAsk } from '../chat/chat-elicitation';
import type { WorkerChoice } from '../workers/worker-choice';
import type { McpAction, McpServer } from '../chat/chat-mcp';
import type { PdfRead } from '../chat/chat-pdf';
import type { TaskOutputRead } from '../chat/chat-agents';
import type { RewindChoice, RewindPoint } from '../chat/chat-rewind';
import type { ChatMeasure } from '../chat/chat-status';
import type { ChatEvent, ImageType } from '../chat/chat-transcript';
import type { ScannedWorktree } from '../ship/git-worktrees';
import type { Board } from '../board/board';
import type { ColumnEntry } from '../board/column-entry';
import type { RunsShown } from '../board/column-run';
import type { PullRequestShown } from '../board/pull-request-status';
import type { MarketName, MarketsSnapshot } from '../markets/markets';
import type { PaneName } from '../panes/close-refusal';
import type { PaneLayout } from '../panes/pane-arrangement';
import type { Side } from '../panes/page-sides';
import type { FileTabs } from '../drawer/file-tabs';
import type { PageFile } from '../pages/page-files';
import type { LogDraft, LogEntry, LogRead } from './log-entry';
import type { Mode } from '../keys/modes';
import type { KeyInput } from '../keys/binding';
import type { BrowserState, BrowserVerb } from '../browser/browser';
import type { FeatureSwitches } from '../features/feature-switches';
import type { Settings } from '../settings/settings';
import type { UsageSnapshot } from '../usage/usage';
import type { BudgetReading } from '../manager/budget-line';
import type { MemorySnapshot } from '../processes/scope-memory';
import type { FileLink } from '../panes/links';
import type { DispatchedWorker } from '../workers/worker-roster';
import type { ListedJob } from '../jobs/listed-job';
import type { QueueStanding } from '../workers/worker-roster';
import type { BranchChanges, BranchPullRequest, ChangeDiff, CommentAgent, ExplorerPlace } from '../drawer/changes';
import type { FileEntry, ViewerReply, DrawerReply, ResumeReply, SessionList } from '../drawer/drawer';
import type { LastShown, ShownRecord } from './whats-new';
import type { WelcomeAgent, WelcomeBridge } from '../welcome/welcome';
import type { UpdateView } from './update';
import type { FrictionEntry } from '../friction/friction-entry';
import type { CardLink, Triage } from '../friction/friction-triage';

export type Project = { name: string; path: string; missing: boolean };

// One worktree the app has made, as worktree-store.ts keeps it on disk; that file says why.
export type WorktreeEntry = {
  cardId: string;
  title: string;
  projectPath: string;
  branch: string;
  worktreePath: string;
  // The pane running the agent, or null when the worktree was made and every pane was already in
  // use. Null is a real state, not a missing field.
  pane: number | null;
  startedAt: string;
  // Whether this is the review worktree rather than the one the card was worked in. The two look the
  // same on disk — same project, same card, same branch — and only this says which agent is in there,
  // so without it the sweep that starts a review would find the review it just started and start
  // another one, every five seconds, for as long as the app is open.
  reviewing: boolean;
  // An agent in the sandbox writes in it. A review runs outside, with the person's rights, and the agent's
  // tests and install scripts with it, so the app starts none here by itself (workers-decision-26).
  sandboxed?: true;
  // The command that sets it up, for one the app made and installed nothing in.
  toSetUp?: string;
};

// The layout the renderer sends for a restart to put back; session.ts says what that covers.
//
// `names` is one entry per pane number, `null` for a pane nobody named or a number no pane holds. Not a list of the panes
// that have one: with the panes that do not left out, a name lands on the wrong pane the moment a
// middle pane is unnamed. Only the names you typed are here — a title a program set is gone with the
// program that set it, so a restored pane says nothing until something in it speaks up.
// `layout` is where the line between main and the view sits, the workers' order and their heights
// (pane-arrangement.ts); session.ts reads a file from before it was kept as the even layout.
// `files` is the Files view's tabs (file-tabs.ts); a file from before the view has none.
export type SessionPage = { path: string; mode: Mode; focused: number; side: Side; isMainCollapsed: boolean; names: (string | null)[]; layout: PaneLayout; files?: FileTabs };
export type Session = { pages: SessionPage[]; activeIndex: number };

// Running is a worker back at work after either: a prompt submitted or a tool run.
export type WorkerState = 'running' | 'blocked' | 'done';
// What a pane is marked with: its worker's state, where done is the finish's verdict rather than any
// turn end, and `reported` once main has read a finished worker's report, which takes the done off.
export type PaneMark = WorkerState | 'reported';

// What the renderer may change on a running session. Held per slot so a choice made before the first
// prompt is what the session starts with. The default model is null rather than undefined: the second
// screen's link is JSON, which drops an undefined field, and a change back to the default would arrive
// as no change at all. The effort is null for the same reason: auto, the model's own default. Fast is
// fast mode, as /fast toggles it in Claude Code; undefined leaves it to the settings file.
export type ChatPreferences = { model?: string | null; permissionMode?: PermissionMode; effort?: EffortLevel | null; fast?: boolean };

export type ChatState = { asks: PermissionAsk[]; preferences: ChatPreferences };

// A stretch of a conversation read off disk, oldest first (conversation-pages.ts). `before` asks for the
// stretch ahead of it, null when it starts the conversation.
export type ConversationPage = { messages: Record<string, unknown>[]; before: number | null };

// The conversations /resume offers, newest first, and the one this page is on.
export type ChatSessions = { current: string | null; sessions: Pick<SDKSessionInfo, 'sessionId' | 'summary' | 'lastModified' | 'gitBranch'>[] };

// What readBoard hands back. brokenFiles is every path a damaged board file — board.json, or one card's
// file — was moved to by this read, and empty when nothing needed salvaging, including the ordinary case
// of no board yet.
export type BoardRead = { board: Board; brokenFiles: string[] };
// What the board screen reads: the above, and each card's pull request glyph and address by id, for
// the cards that have one (pull-request-status.ts), and each card's run (column-run.ts).
export type BoardShown = BoardRead & RunsShown & { pullRequests: Record<string, PullRequestShown> };
// What the manager reads: the board and the same beside it, without salvaging a damaged file.
export type BoardPeek = Pick<BoardShown, 'board' | 'pullRequests' | 'runs' | 'underWay'>;

// What a hand-over answers: the file is in front of you; or it was turned down, which the status bar
// says as a notice (the manager has no nvim); or something broke, which it says as an error. A failure
// is answered rather than thrown (nvim-decision-2).
export type Handover = { ok: true } | Refused | { failed: string };

// What opening a file in VS Code came to; `missing` is a file that is gone, or is a pipe, a socket or a device.
export type CodeReply = 'opened' | 'missing' | Refused;

// What `chat-export:write` answers: where the file went, or why it was not written.
export type ExportWrite = { path: string } | { refused: string };

// Each slot's project, and the terminals it has open — main first, then its workers — by number. One
// list for both, because a worker opening or closing is a change to what every screen has to draw.
// `manager` is the manager's workers, which have no slot in `projects`; openPanesOf reads both.
// `screens` is the worker panes drawn as a Claude screen rather than a terminal (pane run, the default off Windows).
// `editors` is the slots whose nvim is running, which after a restart is one the pane host kept: the
// screen must not start it over. `names` is what main called each pane it started work in, by pane id
// (terminals.ts's paneTaskLabel), which every screen's bar shows under a name you typed.
export type OpenProjects = { projects: (Project | null)[]; panes: number[][]; manager?: number[]; screens?: string[]; agents?: string[]; editors?: number[]; names?: Record<string, string> };

// What the board hands main when a card is moved into Ship. The slot is the project's page, which is
// what says whose workers are candidates for the agent.
// `choice` is what the card's agent runs on (worker-choice.ts), none when left out.
export type ShipRequest = { projectPath: string; cardId: string; title: string; slot: number; choice?: WorkerChoice };
// `pane` is the id of the pane the agent started in, `<slot>:<index>`: every start's answer names it, so
// main never looks the pane up by guessing at `pane list`.
export type ShipResult = { ok: true; entry: WorktreeEntry; pane: string } | { ok: false; message: string };

// An action's refusal, answered as a value (errors-rule-2). docs/actions/README.md says what an action is.
export type Refused = { refused: string };

// The session in an agent's pane, with all it said. `refused` is why its agent is not there, when the
// session itself does not say so. `isInterrupted`: it ended with no last line.
export type AgentPaneState = { session: string; agent: string | null; isOpening: boolean; isInterrupted: boolean; refused: string | null };
export type AgentPaneRead = AgentPaneState & { lines: SessionLine[] };
// What the session said since, or how it stands now where its lines do not say.
export type AgentPanePush = { kind: 'lines'; session: string; lines: SessionLine[] } | ({ kind: 'state' } & AgentPaneState);

export type HostConnectAnswer = Refused | { joined: boolean };

// A card moved on the board, asked of main's card.move action: the move written, then whatever
// entering that column starts. `ran` is which one ran, so the board can walk a shipped card home.
// `started` is what the entry's action answered, empty when it ran none. CardInput is what every
// card action starts from: the project's folder and the card's id.
export type CardInput = { projectPath: string; id: string };
// `from` is the column the screen's move took the card out of, for a withdrawn ship or review to undo.
export type CardMoveRequest = CardInput & { column: string; from?: string };
export type CardMoveResult = { output: string; ran: ColumnEntry; started: string };
export type CardMoveAnswer = CardMoveResult | Refused;
// A column's instruction as it was on the screen when the person agreed to it.
// `changedFrom` is of a text whose agent or model alone the person chose in the column's form: the text before,
// which they must have read.
export type InstructionShown = { projectPath: string; column: string; instruction: string; changedFrom?: string };

// What a removal answers. `dirty` is the files in the way when the answer is no, so the dialog can ask
// a second time naming them rather than deciding on its own what "dirty enough" means. Named here
// rather than written out at each use, because three places hold it now: main, the review that takes
// the same step, and the bridge below.
export type WorktreeRemoval = { ok: boolean; message: string; dirty: string[] };

// Everything in flight, and the folder each pane's shell was started in, keyed by terminal id. The
// folders ride along with the records because the status bar's question is the two of them together:
// is the pane I am in one of these checkouts. Only main knows where a pane is, so one message carries
// both; which moments send one is `set`'s in worktree-keeper.ts to say.
export type WorktreeList = { entries: WorktreeEntry[]; paneDirectories: Record<string, string> };

// What `projects:open` answers: the slot and the list, null for a cancelled dialog, or why not.
export type ProjectOpen = { index: number; open: OpenProjects } | { refused: string } | null;

// What the close key asks project.close: the project's name for its refusal, the page's names for its
// panes (any you gave one among them; null for main's own names), and whether only to check, before its question, closing nothing.
export type ProjectClose = { slot: number; name: string; names: PaneName[] | null; onlyCheck: boolean };

// The settings and the shell main resolved from them, as it answers a read and pushes a change.
// `projectFeatures` is what a project of this machine's says of a feature over the settings' own.
export type LoadedSettings = { settings: Settings; shellCommand: string; projectFeatures: FeatureSwitches['projects'] };

// A path in a Claude screen's message found as a file.
export type ChatFile = { file: string };

export type DashboardBridge = WelcomeBridge & {
  platform: string;
  getRecentProjects(): Promise<Project[]>;
  openProject(projectPath: string | null): Promise<ProjectOpen>;
  // The list as it stands, for a window that has not been sent one yet.
  readOpenProjects(): Promise<OpenProjects>;
  onProjectsChange(listener: (open: OpenProjects) => void): void;
  // Join another Dashboard's session, or go back to this one. A join overtaken by a newer connect or a
  // disconnect answers joined false: it was closed, so its target is not the host the window is on.
  connectHost(address: string, token: string): Promise<HostConnectAnswer>;
  disconnectHost(): Promise<void>;
  onHostReport(listener: (text: string) => void): void;
  // Which session the window shows: the joined host's address, or LOCAL_SCREEN for this machine's own.
  // Said before that session's list arrives, so the pages of the one before are taken down first.
  onHostChange(listener: (host: string) => void): void;
  // project.close: whether the project may close, or (onlyCheck false) closing it, its shells and its
  // editor killed and its slot given up. The page is the renderer's to take off the screen once it is.
  closeProject(request: ProjectClose): Promise<{ output: string } | Refused>;
  // Chrome stopped putting a path on File, so only the preload can say where a dropped file lives.
  getPathForFile(file: File): string;
  openExternal(url: string): void;
  // The what's-new popup's record: what this build carries in, what the app last showed back.
  recordWhatsNew(current: ShownRecord): Promise<LastShown>;
  // The manager's snoozed rows, each row's key with when it wakes; undefined when none were ever saved.
  readSnoozes(): Promise<unknown>;
  writeSnoozes(snoozes: Record<string, number>): void;
  // The in-app update (docs/updates): the state main holds, pushed on every change, and its actions.
  readUpdate(): Promise<UpdateView>;
  onUpdateChange(listener: (view: UpdateView) => void): void;
  checkUpdate(): Promise<{ output: string } | Refused>;
  downloadUpdate(): Promise<{ output: string } | Refused>;
  restartToUpdate(): Promise<{ output: string } | Refused>;
  // The pane host of an older build replaced, ending every terminal (panes-decision-3).
  replaceTerminals(): Promise<{ output: string } | Refused>;
  // The banner a ringing pane raises. An OS notification belongs to main, the way openExternal does:
  // main is the side macOS knows the app by. The pane's id travels with it so a click on the banner
  // can be answered with the pane it was raised for. A status-bar error has no pane: its banner only
  // brings the window forward.
  notify(title: string, body: string, paneId?: string): void;
  // A click on that banner, coming back with the id it was raised for.
  onNotificationClick(listener: (paneId: string) => void): void;
  // Ctrl+`: the focused pane's scrollback, on its way to the project's nvim. The text travels rather
  // than the pane's id, because only the renderer has the buffer — main has the pty, which is the
  // bytes going past, not the screen they built. The pane's own index travels too: each pane gets its
  // own file, so two of them can be read side by side. Answers a Handover: opened, refused or failed.
  openScrollback(slot: number, index: number, text: string): Promise<Handover>;
  // A path a pane printed, opened in the project's nvim. Main finds the file; file-open.ts holds how. Not
  // `inEditor`, it answers where the file or folder is, for the window to open in VS Code or show;
  // `notFile` is there for a folder, what to say of it when VS Code does not take it.
  openFile(slot: number, index: number, link: FileLink, inEditor: boolean): Promise<Handover | { view: string; notFile?: string }>;
  // The drawer: the Explorer's rows, the files git sees for quick open and the Explorer's filter, any
  // file read for the viewer, the newest `count` of the Claude conversations the app started for it, a
  // rename, and a resume into a new worker pane. `open` is the folders the tree has open, each read as
  // it opens.
  listFiles(projectPath: string, open: readonly string[]): Promise<FileEntry[]>;
  listProjectFiles(projectPath: string): Promise<FileEntry[]>;
  readForViewer(file: string): Promise<ViewerReply>;
  // Explorer on a branch (src/shared/drawer/changes.ts): the folders it can show, what the branch checked
  // out in one changed, one file's diff, and its open pull request, asked of the forge.
  explorerPlaces(projectPath: string): Promise<ExplorerPlace[]>;
  readChanges(folder: string): Promise<BranchChanges | null>;
  readChangeDiff(folder: string, name: string): Promise<ChangeDiff>;
  branchPull(folder: string, branch: string): Promise<BranchPullRequest | null>;
  // Whose the comments on the branch in the folder are, and those comments typed to a worker in a terminal,
  // which has no message box for them to go with.
  commentAgent(slot: number, root: string, focused: string): Promise<CommentAgent | Refused>;
  sendComments(slot: number, root: string, text: string, focused: string): Promise<CommentAgent | Refused>;
  // Whether this screen can open VS Code, and a folder opened in it, at a file's line when one is named.
  hasCode(): Promise<boolean>;
  openCode(root: string, name: string | null, line: number | null): Promise<Refused | null>;
  // A file or folder opened there from any door, in the window of the checkout or worktree that holds it.
  openFileInCode(project: string, file: string, line: number | null): Promise<CodeReply>;
  // The Sessions list's newest `count`, or with `memory` the ones removed into Memory.
  listSessions(projectPath: string, count: number, memory: boolean): Promise<SessionList>;
  renameSession(id: string, label: string): Promise<DrawerReply>;
  // A gone session taken off the Sessions list into Memory (session.remove).
  removeSession(id: string): Promise<DrawerReply>;
  resumeSession(slot: number, id: string): Promise<ResumeReply>;
  // Ctrl+G: the Claude box written to a file and opened in the page's nvim, answering the way
  // openScrollback does; and the text saved there since the box last read it, or null.
  openPrompt(slot: number, text: string): Promise<Handover>;
  readPrompt(slot: number): Promise<string | null>;
  sendInput(id: string, data: string): void;
  resize(id: string, cols: number, rows: number): void;
  restart(id: string): void;
  // Stop and start reading a pane's pty while its terminal has too much queued to draw:
  // renderer/panes/write-flow.ts.
  pauseOutput(id: string): void;
  resumeOutput(id: string): void;
  // Every pane with an agent still working in it, sent on a timer and read by the review sweep. The
  // same direction as openScrollback and for the same reason: main has the pty, which is the bytes
  // going past, not the screen they built — and "still working" is a thing you can only see on the
  // screen. Whole list each time rather than a change at a time, so a report that goes missing costs
  // one tick's answer instead of leaving a pane marked as working for the rest of the run.
  reportWorkingPanes(ids: string[]): void;
  // A new worker pane on this page: a shell in the project, or a Claude screen or an agent there waiting
  // for its first prompt. Answers like openProject, with the list that has it on, or null for a
  // page with no folder.
  addPane(slot: number, kind: NewPane): Promise<{ index: number; open: OpenProjects } | null>;
  // An agent's pane by its id, and the session in it by its own (docs/agents/README.md#the-screen). Sending
  // starts an agent that is not running.
  agentRead(id: string): Promise<AgentPaneRead | Refused>;
  agentSend(id: string, content: Content[]): Promise<Refused | null>;
  agentNew(id: string): Promise<Refused | null>;
  // Another agent and model for a chat nothing was said in yet. One that has begun says so and stays.
  agentPick(id: string, pick: AgentPick): Promise<Refused | { isBegun: true } | null>;
  // A new chat that goes on from the pane's, in a pane of its own, which the answer names.
  agentContinue(id: string, pick: AgentPick): Promise<{ output: string; pane: string } | Refused>;
  // The agents of the machine the panes are on, as the welcome screen lists them.
  agentList(): Promise<WelcomeAgent[]>;
  // The prompts sent in each of the project's sessions, the newest session first.
  agentPrompts(id: string): Promise<string[][]>;
  agentAnswer(session: string, question: string, answer: QuestionAnswer): Promise<{ output: string } | Refused>;
  agentCancel(session: string): Promise<{ output: string } | Refused>;
  agentWithdraw(session: string, message: string): Promise<{ output: string } | Refused>;
  agentChoose(session: string, option: SessionSetting, value: string): Promise<{ output: string } | Refused>;
  onAgentPane(listener: (id: string, push: AgentPanePush) => void): void;
  // A worker pane closed for good: its shell, or whatever runs in it, is killed.
  closePane(slot: number, index: number): Promise<void>;
  // A worker waiting on a permission, finished, or its report read by main.
  onPaneMark(listener: (id: string, state: PaneMark) => void): void;
  // A pane's or main's turn stopped on the usage limit: its bar says until when, or nothing again for null.
  onPaneLimit(listener: (id: string, state: string | null) => void): void;
  // Each pane waiting out the usage limit, by id, for a window loaded again.
  paneLimits(): Promise<Record<string, string>>;
  // The pane pool's queue changed: an entry queued, started, dropped or withdrawn.
  onWorkerQueueChange(listener: () => void): void;
  // Main's minute sweep: a worker may have stalled, or a stalled one gone a minute more, with no hook.
  onWorkersChange(listener: () => void): void;
  // A finished worker `pane landed` closed (session-worktrees.ts), or the kept shells pane.reap ended or
  // kept back: said as a passing notice main has already logged.
  onPaneReleased(listener: (text: string) => void): void;
  // A line main puts on the status bar under its owner, kept there while `stays`: the installed /pr-loop
  // behind its checkout (review-loop-install.ts), said at launch and at each review start, and the usage
  // cap holding the pane pool's queue or letting go of it (budget-hold.ts).
  onStatusNotice(listener: (owner: string, text: string, stays: boolean) => void): void;
  onData(listener: (id: string, data: string) => void): void;
  // A shell spawned in the pane: every start after its first is a restart (pane-shells.ts's spawn).
  onStart(listener: (id: string) => void): void;
  onExit(listener: (id: string, exitCode: number) => void): void;
  getSession(): Promise<Session>;
  saveSession(session: Session): void;
  // The saved projects are open again, or have failed to. What `--remote` waits for before it joins a
  // host, so the restore's own opens are not relayed to it.
  sessionRestored(): void;
  readBoard(projectPath: string): Promise<BoardShown>;
  // A read that changes nothing on disk, for the manager's counts and Needs you: null when there is
  // nothing to count. board-store.ts says why the manager may not use readBoard.
  peekBoard(projectPath: string): Promise<BoardPeek | null>;
  // `base` is the board this screen last read or wrote; main replays the change from it to `board`
  // onto the file as it is now. Answers with what it wrote when that is not `board`, else null.
  writeBoard(projectPath: string, base: Board, board: Board): Promise<Board | null>;
  // The project whose board has become something the app did not write — the `board` command
  // moving a card, or a hand edit. Main watches the files; this is how a board on screen finds out,
  // so a card an agent moves shows up without leaving the board and coming back.
  onBoardChange(listener: (projectPath: string) => void): void;
  // The project's page of notes, read and written whole. The change event is another screen's write:
  // the box is one person typing, but that person can be at either machine.
  onNotesChange(listener: (projectPath: string) => void): void;
  readNotes(projectPath: string): Promise<string>;
  writeNotes(projectPath: string, text: string): Promise<void>;
  // The handwriting page of the same notes, kept whole as an SVG string the renderer makes and reads;
  // main never looks inside it. Its change event is another screen's write, like the notes'.
  onInkChange(listener: (projectPath: string) => void): void;
  readInk(projectPath: string): Promise<string>;
  writeInk(projectPath: string, text: string): Promise<void>;
  // The manager's pages (~/.dashboard/pages), in tab order; an item ticked on one, by its zero-based
  // line and that line's text as drawn; and the folder written to by anyone, the agent above all.
  readPages(): Promise<PageFile[]>;
  tickPage(file: string, line: number, drawn: string, checked: boolean): Promise<{ output: string } | Refused>;
  onPagesChange(listener: () => void): void;
  // The settings, and the shell that was resolved from them. One call, because the renderer needs
  // both before it builds a pane and they are decided together.
  getSettings(): Promise<LoadedSettings>;
  // Answers with the shell main resolved from the new settings, which is the one a dropped path is
  // quoted for, or settings.write's refusal of what was not settings.
  saveSettings(settings: Settings): Promise<string | Refused>;
  // settings.json changed on disk (`dashboard budget --cap`, or by hand) and main took it as its copy.
  onSettingsChange(listener: (loaded: LoadedSettings) => void): void;
  // The whole window's zoom factor (settings.zoom), set on this page's frame.
  setZoom(factor: number): void;
  // A card that changed column, handed to main's card.move: the move and what entering the column
  // starts — a ship, a review loop, or nothing.
  moveCard(request: CardMoveRequest): Promise<CardMoveAnswer>;
  // The instruction of the column the card is in, run on it again.
  runCard(card: CardInput): Promise<{ output: string } | Refused>;
  // The run of that column on the card ended, its agent closed, as the person moves the card.
  stopRun(run: CardInput & { column: string }): Promise<{ output: string } | Refused>;
  // The person read a column's instruction and lets it run on this computer.
  agreeToInstruction(shown: InstructionShown): Promise<{ output: string } | Refused>;
  // The renderer's first read, with the dead records already dropped. The worktree dialog calls it on
  // the way open for that sweep rather than for the answer — what the sweep drops comes back through
  // onWorktreeChange, which is how every change after the first one arrives.
  listWorktrees(): Promise<WorktreeList>;
  // The same two answers again, unasked, whenever the records change — a ship, a worktree removed, a
  // folder that went away outside the app. The pane directories ride along on that message rather than
  // sending one of their own, so a pane that moved without a record moving (a project opened into a
  // freed slot) is not news here; `set` in worktree-keeper.ts is where that is decided and says why.
  // It is what lets a board on screen be right about a change made from somewhere else — before this
  // the renderer re-read the list on arriving at a board, so a card whose worktree went while you were
  // looking at it kept its badge until you left.
  onWorktreeChange(listener: (list: WorktreeList) => void): void;
  // Which of the current worktrees have uncommitted changes, decided by the same predicate
  // worktree:remove asks. Separate from the record itself, which reaches the renderer at launch and
  // then on every change, so a `git status` per worktree only runs for the one screen that shows the
  // answer. A worktree git cannot read comes back unreadable rather than clean.
  dirtyWorktrees(): Promise<{ dirty: string[]; unreadable: string[] }>;
  // Every worktree git knows of in these projects, recorded or not, with whether each is dirty and
  // its size on disk. The manager's list; git-worktrees.ts says what is in each answer.
  scanWorktrees(projectPaths: string[]): Promise<ScannedWorktree[]>;
  // Removing a worktree. A dirty one comes back refused, with the files listed, so the dialog can ask
  // a second time naming them rather than deciding on its own what "dirty enough" means. The project
  // is where git is asked from when the app holds no record of the worktree. A request worktree.remove
  // cannot read comes back `{ refused }`.
  removeWorktree(worktreePath: string, force: boolean, projectPath: string): Promise<WorktreeRemoval | Refused>;
  // What each open project and each pane running an agent has cost in tokens, read out of Claude
  // Code's own session logs. Read once on the way up and then pushed every half minute, the way the
  // worktree records are: the numbers move on their own while nothing on screen does.
  readUsage(): Promise<UsageSnapshot>;
  // ~/.claude/usage-7d.json and the budget limit, for the manager's status line; asked again as it draws.
  readBudget(): Promise<BudgetReading>;
  // One source on the manager's foot line, fetched by main. A source that failed is a failed reading,
  // not a rejection, so the line can print why.
  readMarket<K extends MarketName>(market: K): Promise<MarketsSnapshot[K]>;
  onUsageChange(listener: (usage: UsageSnapshot) => void): void;
  // What each pane's and session's systemd scope holds, read once on the way up and then pushed when a
  // figure on screen moves, every few seconds on Linux and never elsewhere (docs/processes).
  readMemory(): Promise<MemorySnapshot>;
  onMemoryChange(listener: (memory: MemorySnapshot) => void): void;
  // One line about something that broke on main's side of the wire. What reaches here and why the app
  // is still up to hear it are failure.ts's.
  onFailure(listener: (message: string) => void): void;
  // The log. Writes are fire and forget: main stamps the time, and a write that fails costs that line.
  writeLog(draft: LogDraft): void;
  readLog(): Promise<LogRead>;
  onLogAppended(listener: (entry: LogEntry) => void): void;
  // The Claude screen's session, one per project page and named by its slot. chat-sessions.ts holds
  // what main does with each. A prompt is the content of one user message: text and pasted images.
  chatSend(slot: number, content: ChatContent): void;
  chatInterrupt(slot: number): void;
  // A prompt sent while Claude was busy, taken back before the session reads it; false if it already has.
  chatWithdraw(slot: number, id: string): Promise<boolean>;
  // A task in the strip, by its task id; backgrounding takes the tool call that started one, or none
  // for every foreground task, and says whether one matched.
  chatStopTask(slot: number, taskId: string): Promise<void>;
  chatBackgroundTasks(slot: number, toolUseId?: string): Promise<boolean>;
  // A shell or Monitor task's output, the last 8 KiB of it, or why it cannot be read.
  chatTaskOutput(slot: number, taskId: string): Promise<TaskOutputRead>;
  // The answer to an ask, by the id it arrived with.
  chatAnswer(slot: number, id: string, result: PermissionResult): void;
  chatConfigure(slot: number, change: ChatPreferences): Promise<void>;
  // What the status line shows; null when there is no session to measure, and for no other reason
  // (the refresh key prints that as NOT_RUNNING, chat-measure-refresh.ts).
  // `start` starts the page's session when it is not running; without it a page with none reads null.
  chatMeasure(slot: number, start?: boolean): Promise<ChatMeasure | null>;
  // What a screen opening the page catches up on at once: the questions waiting, and the model and mode
  // chosen.
  chatRead(slot: number): Promise<ChatState>;
  // The end of the conversation the page would resume, or the page of it ahead of `before`.
  chatConversation(slot: number, before?: number): Promise<ConversationPage>;
  // A new conversation, or why the screen keeps its own.
  chatReset(slot: number): Promise<{ refused: string } | null>;
  // The slash commands the session runs; asking starts the session if it is not running.
  chatCommands(slot: number): Promise<CommandRow[]>;
  // The project's files, for the list @ opens in the box.
  chatFiles(slot: number): Promise<string[]>;
  // /export saving the conversation's text under a name in the project's folder; answers the path,
  // or why it was refused.
  chatExport(slot: number, name: string, text: string): Promise<ExportWrite>;
  // The models the session offers, for /model; asking starts it the same way.
  chatModels(slot: number): Promise<ModelInfo[]>;
  // The prompts sent in the project's other recent conversations, one list per conversation, newest
  // conversation first; the page's own is left to the screen, which holds it.
  chatHistory(slot: number): Promise<string[][]>;
  // The project's earlier conversations for /resume, and picking one of them.
  chatSessions(slot: number): Promise<ChatSessions | { refused: string }>;
  chatResume(slot: number, sessionId: string): Promise<{ refused: string } | null>;
  // /branch: the page carries on in a copy of its conversation, titled `title` when one is given. The
  // refusal, or null once branched.
  chatBranch(slot: number, title: string): Promise<{ refused: string } | null>;
  // /rename: the refusal, or null once the conversation is renamed.
  chatRename(slot: number, title: string): Promise<string | null>;
  // The prompts /rewind lists, and putting the code, the conversation or both back to before one;
  // null for a page with no project. The prompts are refused on a worker screen.
  chatPrompts(slot: number): Promise<RewindPoint[] | { refused: string }>;
  chatRewind(slot: number, point: RewindPoint, choice: RewindChoice): Promise<RewindFilesResult | Refused | null>;
  // The session's MCP servers for /mcp, and reconnecting, disabling or enabling one of them.
  chatMcpServers(slot: number): Promise<McpServer[]>;
  chatChangeMcpServer(slot: number, name: string, action: McpAction): Promise<void>;
  // /btw's answer, kept out of the conversation; null when there is none.
  chatSideQuestion(slot: number, question: string): Promise<string | null>;
  // Every open worker a main ran, each naming the slot that ran it, for the status lines and the popup.
  workers(): Promise<DispatchedWorker[]>;
  // The pane pool's queue, each entry naming the slot that queued it, with its held line, and an
  // entry's withdrawal by that slot's main, as `pane unqueue`; a refusal is the action's.
  workerQueue(): Promise<QueueStanding>;
  unqueueWorker(slot: number, queueId: string): Promise<{ output: string } | Refused>;
  // Any project's entry withdrawn by you, from the manager's queues screen, its main told.
  withdrawStart(queueId: string): Promise<{ output: string } | Refused>;
  // The machine's jobs as `job list` reads them, for the manager's queues screen; the end of one's log,
  // null once the queue keeps it no more; your cancel of one, through job.cancel; and each change.
  readJobs(): Promise<ListedJob[]>;
  jobLog(id: string): Promise<{ log: string; lines: string[] } | null>;
  cancelJob(id: string): Promise<{ output: string } | Refused>;
  onJobsChange(listener: () => void): void;
  // The friction log, oldest first, for the manager's feedback screen (docs/friction), and each change
  // to its file, whoever wrote it.
  readFriction(): Promise<FrictionEntry[]>;
  onFrictionChange(listener: () => void): void;
  // What has been done about it (friction-triage.ts): each group's link and tick, and each linked
  // card's title and column now. Linking replaces a group's card; `handled` ticks it or takes the tick off.
  readTriage(): Promise<Triage>;
  linkFriction(id: string, card: CardLink): Promise<Triage>;
  tickFriction(id: string, handled: boolean): Promise<Triage>;
  // A PDF the conversation names, read by main for the viewer, or why it was not.
  readPdf(slot: number, file: string): Promise<PdfRead>;
  // The file each path names, looked for in `folder` and then the screen's own; null for none or a secret.
  findChatFiles(slot: number, paths: string[], folder: string | null): Promise<(ChatFile | null)[]>;
  // Escape pressed while the PDF viewer has the keyboard, which only main hears (app-window.ts).
  onViewerDismiss(listener: () => void): void;
  // A Files tab key pressed while a PDF's frame has the keyboard, which only main hears (app-window.ts).
  onViewerKey(listener: (input: KeyInput) => void): void;
  onChat(listener: (slot: number, event: ChatEvent) => void): void;
  // A browser action (docs/browser), through its `browser:<verb>` channel, answering what it did or why not.
  browser(verb: BrowserVerb, request: Record<string, unknown>): Promise<{ output: string } | Refused>;
  readBrowser(projectPath: string): Promise<BrowserState>;
  onBrowserChange(listener: (projectPath: string, state: BrowserState) => void): void;
  // A key pressed inside a web page that the window's lookup acts on, which only main hears (browser-keys.ts).
  onBrowserKey(listener: (input: KeyInput) => void): void;
  // The web page on screen took the keyboard, by a click in it or because the window asked: nothing in the
  // window's own page hears of either.
  onBrowserKeyboard(listener: () => void): void;
};

export type ChatContent = (
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: ImageType; data: string } }
)[];

declare global {
  // The one `interface` in src/, and it has to be: this adds a property to a Window that already
  // exists, which is declaration merging — the exact thing the rule turns off everywhere else.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    dashboard: DashboardBridge;
  }
}
