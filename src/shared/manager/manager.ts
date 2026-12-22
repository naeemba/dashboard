import { relativeAge } from '../app/age';
import { baseName } from '../app/base-name';
import type { GitWorktree, ScannedWorktree, WorktreeSize } from '../ship/git-worktrees';
import { terminalId } from '../panes/terminals';
import { needKey, type Need } from './needs-you';
import { awayEventKey, type AwayCount, type AwayEvent } from './away';
import { NO_TOTALS, NO_USAGE, type Totals, type UsageSnapshot } from '../usage/usage';
import { isRinging, type Bell } from '../panes/waiting';
import { orderedWorktrees } from '../ship/worktree-rows';
import type { MemorySnapshot, PaneMemory } from '../processes/scope-memory';
import type { OpenProjects, Project, WorktreeEntry } from '../app/bridge';
import type { DispatchedWorker, WorkerStatus } from '../workers/worker-roster';

// What a removal needs to know: what to call the worktree in the question, and where it is. A record
// has all four; a worktree the manager found through git is named by its folder.
export type WorktreeTarget = Pick<WorktreeEntry, 'title' | 'branch' | 'worktreePath' | 'projectPath'>;

// Slots are handed out by main, one per project, counting from zero, so the manager takes a number no
// project can be given. Not -1: every lookup of a slot answers -1 for "no project", and the `session`
// command run from the manager's terminals would then be refused as coming from nowhere — or, read the
// other way, a folder in no project would land in the manager.
export const MANAGER_SLOT = -2;

// It sits in the tab strip where a project sits, and has none of what a project has: no folder, no
// five shells, no editor, no repository. Which page is the manager is answered by its mode, not by this;
// the empty path is the second lock on the same door, because session.ts throws away a stored page
// whose path is empty, so the manager cannot reach a saved layout even if something else lets it.
export const MANAGER_PROJECT: Project = { name: 'manager', path: '', missing: false };

// What the manager's browser is filed under, where a project's is filed under its folder: its tabs, and
// the partition its sign-ins are kept in. Not the page's empty path, which every browser action refuses
// as no project given. A project's folder is absolute, so this names no project's browser.
export const MANAGER_BROWSER_PATH = 'manager';

// The workers a page has open, out of main's list: a project's by its slot, the manager's on a field of
// its own, since it holds no place in the list of projects. A host built before the manager had
// terminals sends no such field, and the manager there has none.
export function openPanesOf(open: OpenProjects, slot: number): readonly number[] {
  return (slot === MANAGER_SLOT ? open.manager : open.panes[slot]) ?? [];
}

// Whether this path is the manager's page, which has no repository behind it. The board asks it
// because what a board can do there is less than what it can do in a project: nothing to ship a card
// from, and no `board` command that reaches it. dashboard-folder asks it to put the manager's
// .dashboard in the home directory.
//
// Here rather than beside dashboardPath because the renderer asks it too, and dashboard-folder
// imports node:os, which the renderer has no way to load. Written as MANAGER_PROJECT's own path, so
// the empty path is read in one place: give the manager a real path one day and this follows.
export function isManagerPath(projectPath: string): boolean {
  return projectPath === MANAGER_PROJECT.path;
}

// The manager holds the first tab, so the earliest position a project can take is the one behind it.
const FIRST_PROJECT_POSITION = 1;

// Which pages are projects, and so what the session file remembers, what the picker can open, what you
// can drag along the tab strip, and which page is allowed to move at all. Asked of the slot, which is
// the one thing about the manager that never changes: it is the only page holding MANAGER_SLOT, and it
// holds it whatever view it is showing.
// It used to ask the mode instead, which stopped being true the moment the manager grew a board of its
// own: on that view the manager answered "project" and was written to the session file, listed in its
// own waiting list, and could be dragged along the tab strip.
export function isProjectPage(page: { slot: number }): boolean {
  return page.slot !== MANAGER_SLOT;
}

// Where a project asked for position `index` actually lands. Nothing goes in front of the manager, so a
// project dragged to the front lands second, and the two keys that ask for the front both say tab 2.
export function projectPosition(index: number): number {
  return Math.max(index, FIRST_PROJECT_POSITION);
}

// The tab order after the tab at `from` is moved to position `index`, and where the page you were on
// at `active` sits in it. The page in front stays in front: drag another tab across it and it is still
// the one marked active, the one the close key closes.
export function movedPages<Page>(
  pages: readonly Page[], from: number, index: number, active: number,
): { pages: Page[]; activeIndex: number } {
  const moved = [...pages];
  moved.splice(projectPosition(index), 0, ...moved.splice(from, 1));
  return { pages: moved, activeIndex: moved.indexOf(pages[active]) };
}

// Where the window lands once everything saved is back. `saved` is -1 when the project the last run was
// left on is gone; the first project takes it, and only a launch with no project at all — `firstProject`
// of -1 too — lands on the manager.
export function landingPosition(saved: number, firstProject: number): number {
  return saved === -1 ? Math.max(firstProject, 0) : saved;
}

// What a pane somewhere else can want from you. Two things are worth crossing the app for: a pane is
// asking a question, or it has died and needs starting again.
// Asking comes first wherever they are listed: a pane waiting on an answer is the one you can do
// something about right now. The order of this array is that order, so a state added here is counted
// and printed without anyone remembering a second list.
const ALERT_STATES = ['waiting', 'exited'] as const;

// Every pane is listed, not only the two states above, so a pane getting on with its work needs a
// state to be printed as. What it is doing is not the half you read anyway — how long it has been
// since it did it is, and `quiet` with an age beside it is how you find the pane you forgot.
export type PaneState = typeof ALERT_STATES[number] | 'quiet';

// `index` is the pane's place in its project's panes with the editor last, which is the number
// focusTerminal and modeOfPane already take. Carrying it means a row can be jumped to without anyone
// translating it back. `lastPrintedAt` is when the pane last printed anything.
// `tail` is the last few lines it printed and `lastPrinted` is only the last of them, both functions
// the whole way to the row that draws them: every pane is on the list now, but only the panes of an
// opened project are on screen, so reading them here would lay out thirty screens on every keystroke
// to print none of them. Two accessors rather than one because a row asks for one or the other, never
// both — and a whole screen laid out to keep one line of it is what the quiet rows would each pay.
// What a key typed on a waiting pane's row answers: any character for a shell, only a digit the row
// lists for a Claude screen, and nothing for a screen whose question is answered on the screen itself
// (chat-row-answers.ts says which).
export type PaneAnswers = 'character' | 'digit' | 'none';

export type PaneSummary = {
  index: number;
  name: string;
  state: PaneState;
  answers: PaneAnswers;
  lastPrintedAt: number;
  // When main's stall watch says its worker went silent, or null when it is not stalled: main's
  // roster, never the pane's output, which a spinner keeps fresh (workers-decision-13).
  silentSince: number | null;
  // What main's roster says of the worker a main dispatched into this pane, or null for a pane no main
  // ran: main itself, a shell.
  worker: WorkerStatus | null;
  // What the agent in this pane has cost so far, or nought for a pane running no agent at all — which
  // is most of them, and which the row prints nothing for.
  tokens: number;
  // What its systemd scopes hold, or undefined for a pane with none recorded (shared/processes).
  memory: PaneMemory | undefined;
  tail(): string[];
  lastPrinted(): string;
};

// How long ago the pane last printed, in words. Empty for a pane that has printed nothing at all: a
// shell that has not drawn its prompt yet holds no timestamp, and the epoch would be read as a pane
// that has been quiet since 1970.
export function paneAge(lastPrintedAt: number, now: number = Date.now()): string {
  return lastPrintedAt === 0 ? '' : relativeAge(lastPrintedAt, now) ?? '';
}

// How much of a pane's screen a row shows. One line is not enough: an agent asks with a numbered menu,
// and the options move around with what it is asking about, so `1` read on its own means nothing. Five
// holds a question and its choices, and stops the page turning into six little terminals.
const TAIL_LINES = 5;

// The lines worth printing, newest last, from whatever the pane has on screen. Blank lines are dropped
// rather than counted — a menu that spaces its options out would otherwise push the question itself
// off the top — and what is left is still a guess: a spinner redraws one line forever, so the text can
// be older than it looks.
export function tailLines(lines: readonly string[]): string[] {
  return lines.filter(isPrinted).slice(-TAIL_LINES);
}

// Whether a row of a pane's screen has anything worth reading on it: at least one letter or digit.
// A prompt drawn in box characters, `└> ┘`, is a row with something on it that says nothing, and
// printed beside a pane's name it reads as the page being broken. The block of five and the single
// line a quiet row prints both stop on the same rows because both ask this: the one line is meant to
// be the line the block would end on, and two spellings of "has something on it" is how the two come
// to name different lines with nothing failing.
export function isPrinted(line: string): boolean {
  return /[\p{L}\p{N}]/u.test(line);
}

// Whether a pane wants something from you, which is every state but quiet. Read off ALERT_STATES so a
// state added there is an alert everywhere at once. Spell it again in the view and a third state added
// later is quiet there and an alert here, with nothing failing.
export function isAlerting(pane: PaneSummary): boolean {
  return ALERT_STATES.some((state) => state === pane.state);
}

// Which rows a keystroke can be answered on. A dead pane is not asking anything — what it wants is
// Enter in the pane itself to start it again — so the key does nothing there rather than going to a
// pty nobody is reading. One place says so, so the row that takes the keystroke and the status bar
// that offers it cannot disagree.
export function takesAnswer(pane: PaneSummary): boolean {
  return pane.state === 'waiting';
}

// `worktrees` are the ones the app made for this project's cards, newest first, the order the worktree dialog lists them in.
export type ManagerRow = {
  slot: number; name: string; path: string; panes: PaneSummary[]; tokens: Totals;
  worktrees: WorktreeEntry[];
};

// A pane as the page needs it. `tail` and `lastPrinted` are functions because the answer comes off a
// live terminal: the row asks for it at the moment it draws, so no copy of a pane's screen is kept
// anywhere to go stale.
export type ManagerPane = {
  index: number; name: string; bell: Bell; exited: boolean; lastPrintedAt: number; answers: PaneAnswers;
  tail(): string[]; lastPrinted(): string;
};

// The shape the page needs from a project. Structural rather than the renderer's Page, so this file
// stays testable without building a terminal.
type ManagerPage = {
  project: { name: string; path: string };
  slot: number;
  panes: readonly ManagerPane[];
};

// Dead beats asking. A shell that exits after a failed command often rings on the way out, and going
// there to answer it finds nothing to answer — what it needs is Enter to start it again.
function paneState(pane: { bell: Bell; exited: boolean }): PaneState {
  if (pane.exited) return 'exited';
  return isRinging(pane.bell) ? 'waiting' : 'quiet';
}

// One row per project, whether or not it wants anything: the page is a list of what is open, and a
// project that drops off it while quiet is a project you cannot see is fine. Every pane under it, for
// the same reason one line down: a shell nobody has touched since this morning says so by being on
// the list with an age against it, and says nothing at all by being left off.
export function managerRows(
  pages: readonly ManagerPage[],
  usage: UsageSnapshot = NO_USAGE,
  worktrees: readonly WorktreeEntry[] = [],
  memory: MemorySnapshot = {},
  workers: readonly DispatchedWorker[] = [],
): ManagerRow[] {
  const roster = new Map(workers.map((worker) => [worker.id, worker]));
  return pages.map((page) => ({
    slot: page.slot,
    name: page.project.name,
    path: page.project.path,
    tokens: usage.projects[page.project.path] ?? NO_TOTALS,
    worktrees: orderedWorktrees(worktrees.filter((entry) => entry.projectPath === page.project.path)),
    panes: page.panes.map((pane) => {
      const id = terminalId(page.slot, pane.index);
      return {
        index: pane.index,
        name: pane.name,
        state: paneState(pane),
        answers: pane.answers,
        lastPrintedAt: pane.lastPrintedAt,
        silentSince: roster.get(id)?.silentSince ?? null,
        worker: roster.get(id)?.status ?? null,
        tokens: usage.panes[id] ?? 0,
        memory: memory[id],
        tail: () => pane.tail(),
        lastPrinted: () => pane.lastPrinted(),
      };
    }),
  }));
}

// What the row says about the project beside its name. Only the panes that want something are counted:
// a project's shells are there whatever it is doing, so `5 quiet` next to every name would be
// characters saying nothing.
export function alertSummary(panes: readonly PaneSummary[]): string {
  const parts: string[] = [];
  for (const state of ALERT_STATES) {
    const count = panes.filter((pane) => pane.state === state).length;
    if (count > 0) parts.push(`${count} ${state}`);
  }
  return parts.length === 0 ? NOTHING_WAITING : parts.join(' · ');
}

// What a project says when none of its panes wants anything. Not `quiet`: that reads as idle, and a
// project whose agent is busy writing code is in exactly this state.
const NOTHING_WAITING = 'nothing waiting';

// What a pane row's status cell says. Blank for a pane getting on with its work, which is most of
// them: a column of `quiet` down the list buries the two words worth spotting, and `quiet` beside an
// agent that is busy is simply wrong. The age beside it is what tells you how long it has been.
export function stateLabel(pane: PaneSummary): string {
  return isAlerting(pane) ? pane.state : '';
}

// A worktree row: one git lists for the project, with the record of the card it was shipped for when
// the app made it. `entry` is null for one made anywhere else — an agent session, by hand — which has
// no card, no pane and no start time to show, and is called by its folder's name. `bytes` is its size,
// null until measured, `unmeasurable` if it could not be. Everything a removal needs, so the row itself is what the removal key acts on.
export type ManagerWorktree = WorktreeTarget & { entry: WorktreeEntry | null; bytes: WorktreeSize };

// The project's records first, newest first, then every other worktree git found, in git's order. A
// record is drawn whether or not git has been asked yet, so the card in flight is on the first paint
// rather than appearing a scan later.
export function projectWorktrees(row: ManagerRow, found: readonly ScannedWorktree[]): ManagerWorktree[] {
  const scanned = new Map(found.map((worktree) => [worktree.worktreePath, worktree]));
  const recorded = new Set(row.worktrees.map((entry) => entry.worktreePath));
  return [
    ...row.worktrees.map((entry) => ({
      title: entry.title, branch: entry.branch, worktreePath: entry.worktreePath, projectPath: entry.projectPath,
      entry, bytes: scanned.get(entry.worktreePath)?.bytes ?? null,
    })),
    ...found.filter((worktree) => !recorded.has(worktree.worktreePath)).map((worktree) => ({
      title: baseName(worktree.worktreePath), branch: worktree.branch, worktreePath: worktree.worktreePath,
      projectPath: worktree.projectPath, entry: null, bytes: worktree.bytes,
    })),
  ];
}

// What Enter says on a worktree no card was shipped into: there is no pane of the app's to land on.
export function noPaneText(worktree: GitWorktree): string {
  return `${baseName(worktree.worktreePath)} was not made from a card, so it has no terminal to go to`;
}

// A line on the page: a project, one of its panes underneath it, one of its worktrees, an item on
// the queue above them all, or a part of the away line under them all and the events it opens to.
export type ManagerLine =
  | { kind: 'need'; need: Need }
  | { kind: 'project'; row: ManagerRow; open: boolean }
  | { kind: 'pane'; slot: number; pane: PaneSummary }
  | { kind: 'worktree'; slot: number; worktree: ManagerWorktree }
  | ({ kind: 'away'; open: boolean } & AwayCount)
  | { kind: 'away-event'; event: AwayEvent };

export type AwayLine = Extract<ManagerLine, { kind: 'away' | 'away-event' }>;

export function isAwayLine(line: ManagerLine): line is AwayLine {
  return line.kind === 'away' || line.kind === 'away-event';
}

// Where the away lines start. They always come last, so everything from the first of them is theirs.
export function awayStart(lines: readonly ManagerLine[]): number {
  const first = lines.findIndex(isAwayLine);
  return first === -1 ? lines.length : first;
}

// Whether a project has anything to show under it. The one place the answer lives: the arrow beside
// the name, the key that opens the row and the lines the page draws all ask this, so a row can never
// wear an open marker over nothing, or refuse a key the marker says will work.
// A project has panes whatever they are doing, so this only keeps the marker off a project whose
// window is gone — a folder that has been deleted under it, which opens with no shells at all.
export function canOpen(row: ManagerRow): boolean {
  return row.panes.length > 0;
}

// The rows flattened to what is actually on screen, which is what the selection counts and what Enter
// acts on. A project with no panes at all is drawn shut whatever `open` says, because there is nothing
// to put under it — but it is still in the set, so a project whose shells come back draws itself open
// again: a project reopened over a folder that had gone away is rebuilt into the slot it had, and the
// set is keyed by slot. That is the point: a row you asked to see stays asked for.
// A project's worktrees are always drawn, open or shut. Each one is a folder on disk — hidden behind
// Enter they would be the thing you forgot to clean up. The panes are the long list, so they are the
// half the row opens and shuts. `found` is every worktree git listed for a project.
export function managerLines(
  rows: readonly ManagerRow[],
  open: ReadonlySet<number>,
  found: (projectPath: string) => readonly ScannedWorktree[],
): ManagerLine[] {
  return rows.flatMap((row): ManagerLine[] => {
    const isOpen = open.has(row.slot) && canOpen(row);
    const worktrees = projectWorktrees(row, found(row.path))
      .map((worktree): ManagerLine => ({ kind: 'worktree', slot: row.slot, worktree }));
    if (!isOpen) return [{ kind: 'project', row, open: false }, ...worktrees];
    return [
      { kind: 'project', row, open: true },
      ...row.panes.map((pane): ManagerLine => ({ kind: 'pane', slot: row.slot, pane })),
      ...worktrees,
    ];
  });
}

// The lines that get their columns' names drawn above them: the first terminal and the first worktree
// under each project. Read off the kind of the line before, so it holds however managerLines comes to
// order a project's lines — two runs of one kind under one project would each get their own names.
export function groupOpenings(lines: readonly ManagerLine[]): ReadonlySet<number> {
  const openings = new Set<number>();
  lines.forEach((line, index) => {
    if (line.kind !== 'project' && lines[index - 1]?.kind !== line.kind) openings.add(index);
  });
  return openings;
}

// Which project a line belongs to: the row's own slot, or the slot of the project a pane row sits
// under. One place, because the key that closes a project and the key that names one both ask, and a
// third line kind added later must not have one of them still answering for two.
// A part of the away line counts across every project, so it has none.
export function slotOfLine(line: ManagerLine): number | null {
  if (line.kind === 'away') return null;
  if (line.kind === 'away-event') return line.event.slot;
  if (line.kind === 'need') return line.need.slot;
  return line.kind === 'project' ? line.row.slot : line.slot;
}

// What the removal key acts on from this line: the worktree on a worktree row, and nothing on a
// project or a pane row. The key removes a folder, so it only fires where the row names that folder —
// a queue item does when it is a worktree left behind.
export function removableWorktree(line: ManagerLine): WorktreeTarget | null {
  if (line.kind === 'need') return line.need.worktree ?? null;
  return line.kind === 'worktree' ? line.worktree : null;
}

// What the selection is on, as one string. A project is its slot; a pane is the same slot-and-index
// pair every pane in the app is already named by, so there is no second spelling of a pane's id.
// A worktree is its folder, which is what every other screen names one by, and the prefix keeps it
// from ever matching a slot's number.
export function lineKey(line: ManagerLine): string {
  if (line.kind === 'need') return needKey(line.need);
  if (line.kind === 'away') return `away:${line.part}`;
  if (line.kind === 'away-event') return awayEventKey(line.event);
  if (line.kind === 'worktree') return `worktree:${line.worktree.worktreePath}`;
  return line.kind === 'project' ? `${line.row.slot}` : terminalId(line.slot, line.pane.index);
}

// The pane a typed character on this line goes to and which keys answer it, or null when the line is
// not a question a key can answer. A queue item asking a question is the same pane as its row under the
// project, so it answers the same way. Main and a worker drawn as a Claude screen take only the digit
// beside an answer their row lists, and nothing when their question is answered on the screen itself.
export type AnswerTarget = { slot: number; index: number; answers: Exclude<PaneAnswers, 'none'> };

export function answerTarget(line: ManagerLine): AnswerTarget | null {
  const target = line.kind === 'pane' && takesAnswer(line.pane)
    ? { slot: line.slot, index: line.pane.index, answers: line.pane.answers }
    : line.kind === 'need' && line.need.kind === 'asking' && line.need.target.kind === 'pane'
      ? { slot: line.need.slot, index: line.need.target.index, answers: line.need.answers ?? 'none' }
      : null;
  return target === null || target.answers === 'none' ? null : { ...target, answers: target.answers };
}

// How many lines at the front are the queue's. They always come first, so a count is enough.
export function queueLength(lines: readonly ManagerLine[]): number {
  const first = lines.findIndex((line) => line.kind !== 'need');
  return first === -1 ? lines.length : first;
}

function sameKeys(first: readonly ManagerLine[], second: readonly ManagerLine[]): boolean {
  return first.length === second.length && first.every((line, index) => lineKey(line) === lineKey(second[index]));
}

// What the half-minute refresh may do with the rows on screen. `render`: the projects' list between
// the queue and the away lines changed shape, and only a full render draws that. `queue`: only the
// queue's items changed, so the queue is rebuilt and the list under it, which someone may be reading,
// is kept. `rows`: nothing there moved, and the figures are written into the rows as they stand. The
// away lines are left to awayChanged.
export function queueRefresh(onScreen: readonly ManagerLine[], fresh: readonly ManagerLine[]): 'render' | 'queue' | 'rows' {
  const oldQueue = queueLength(onScreen);
  const freshQueue = queueLength(fresh);
  if (!sameKeys(fresh.slice(freshQueue, awayStart(fresh)), onScreen.slice(oldQueue, awayStart(onScreen)))) return 'render';
  return sameKeys(fresh.slice(0, freshQueue), onScreen.slice(0, oldQueue)) ? 'rows' : 'queue';
}

// Whether the away lines need drawing again: one came or went, or a part's count moved, which its key
// leaves out so the selection stays on the part.
export function awayChanged(onScreen: readonly ManagerLine[], fresh: readonly ManagerLine[]): boolean {
  const drawn = (lines: readonly ManagerLine[]) => lines.slice(awayStart(lines))
    .map((line) => (line.kind === 'away' ? `${lineKey(line)}:${line.count}` : lineKey(line))).join('\n');
  return drawn(onScreen) !== drawn(fresh);
}

// The row elements with the queue's swapped for fresh ones and every row under it kept, in place.
export function withQueue<T>(elements: readonly T[], oldQueue: number, queued: readonly T[]): T[] {
  return [...queued, ...elements.slice(oldQueue)];
}
