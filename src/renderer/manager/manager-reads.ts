import type { Board } from '../../shared/board/board';
import type { RunMarks } from '../../shared/board/column-run';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import type { BoardPeek } from '../../shared/app/bridge';
import type { ScannedWorktree } from '../../shared/ship/git-worktrees';
import { isStale } from '../../shared/app/stale';
import type { BudgetReading } from '../../shared/manager/budget-line';

// What the manager's list reads for itself, on top of the rows the renderer hands it: every open
// project's board, for the counts and the activity, and every worktree git knows of in those projects —
// which have uncommitted changes, and how big each is.
// Both are read in the background and the list redraws when an answer lands, so opening the manager
// never waits on a disk or on git.
//
// Kept fresh two ways: refresh asks again for whatever answer has gone old, and boardChanged reads a
// board at once when told it was written.

// A board read this long ago is read again the next time the list is drawn. Short, because a card you
// moved on the board screen should have moved here by the time you arrive.
export const BOARD_STALE_MS = 5_000;
// Longer, because this one is a `git worktree list` per project and a `git status` per worktree rather
// than a file read.
export const DIRTY_STALE_MS = 15_000;
// The budget reading the status line leads with: one small file and the settings main holds, so a cap
// set on the settings screen shows by the time you are back here.
export const BUDGET_STALE_MS = 10_000;

export type ManagerReadsPorts = {
  // Null when there is nothing to count; board-store.ts's peekBoard says when.
  // Each card's pull request comes with it: main says one changed the way it says a card did.
  peekBoard(projectPath: string): Promise<BoardPeek | null>;
  scanWorktrees(projectPaths: string[]): Promise<ScannedWorktree[]>;
  readBudget(): Promise<BudgetReading>;
  // The launch is still opening the saved projects, or the pages are being put back on coming home from
  // a host. Main reads a whole board in one go, so one asked for now keeps the projects after it waiting.
  isRestoring(): boolean;
  // An answer landed; the list should be drawn again.
  onRead(): void;
  now(): number;
};

export type Dirtiness = { checked: boolean; dirty: ReadonlySet<string>; unreadable: ReadonlySet<string> };

// Before the first check has come back, and after one that failed.
const UNKNOWN: Dirtiness = { checked: false, dirty: new Set(), unreadable: new Set() };

function sameSet(first: ReadonlySet<string>, second: ReadonlySet<string>): boolean {
  return first.size === second.size && [...first].every((path) => second.has(path));
}

// Whether two answers would draw the same list. A check that turns a known answer into unknown is a
// change: every row goes back to `…`.
export function sameDirtiness(first: Dirtiness, second: Dirtiness): boolean {
  return first.checked === second.checked
    && sameSet(first.dirty, second.dirty)
    && sameSet(first.unreadable, second.unreadable);
}

export type ManagerReads = {
  // The last board read for this project, or undefined before the first read has landed.
  boardOf(projectPath: string): Board | undefined;
  // What main last heard of each card's pull request, by card id; empty before the first read.
  pullRequestsOf(projectPath: string): Readonly<Record<string, PullRequestShown>>;
  // The marks of its cards whose run ended in the column they are in (column-run.ts).
  runsOf(projectPath: string): RunMarks;
  dirtiness(): Dirtiness;
  // Undefined before the first answer has landed.
  budget(): BudgetReading | undefined;
  // Every worktree the last scan found in this project, recorded or not; empty before the first.
  worktreesOf(projectPath: string): readonly ScannedWorktree[];
  // Asks again for whatever is missing or old, and does nothing when nothing is due, so it is cheap
  // to call often. A project not in `projectPaths` has closed, and its board is dropped.
  // `worktreePaths` are the recorded ones: a new one makes the scan old at once, and one the scan did
  // not find is one git could not answer for.
  refresh(projectPaths: readonly string[], worktreePaths: readonly string[]): void;
  // Reads this project's board unless a read has landed: boardChanged keeps it fresh from then on. One
  // that failed is tried again once it is old.
  readBoardOnce(projectPath: string): void;
  // The project closed. Changes to its board go unreported until it opens again, so what was read is
  // dropped, and so is the answer to a read under way.
  forgetBoard(projectPath: string): void;
  // Something wrote this project's board — the app or anything outside it: read it now, however
  // fresh the last read.
  boardChanged(projectPath: string): void;
  // A worktree was removed from here: check the rest again on the next draw.
  forgetDirtiness(): void;
};

export function createManagerReads(ports: ManagerReadsPorts): ManagerReads {
  const peeks = new Map<string, BoardPeek>();
  const readAt = new Map<string, number>();
  // The read under way for each project. One that is no longer here when it lands was forgotten.
  const reading = new Map<string, symbol>();
  // A change reported while a read of the same board was already running. That read may have got the
  // file from before the change, so one more is started when it lands.
  const readAgain = new Set<string>();
  let dirtiness = UNKNOWN;
  let scanned: ScannedWorktree[] = [];
  let dirtyAt: number | undefined;
  // Which worktrees the last check was about. A new one appearing makes the answer old at once: it
  // would otherwise read `…` for up to fifteen seconds.
  let dirtyAbout = '';
  let checking = false;
  let budget: BudgetReading | undefined;
  let budgetAt: number | undefined;
  let budgetReading = false;

  function readBoard(projectPath: string): void {
    if (reading.has(projectPath)) {
      readAgain.add(projectPath);
      return;
    }
    const read = Symbol(projectPath);
    const isForgotten = () => reading.get(projectPath) !== read;
    reading.set(projectPath, read);
    // Whether the answer is worth a redraw. Most reads find the board as it was, and a redraw for
    // each of those would rebuild the whole list once per project every few seconds.
    let changed = false;
    ports.peekBoard(projectPath)
      .then((answer) => {
        // Nothing to count keeps the last good answer rather than drawing the project as empty. The
        // board screen is where a broken or unreadable file is reported.
        if (answer === null || isForgotten()) return;
        changed = JSON.stringify(answer) !== JSON.stringify(peeks.get(projectPath));
        peeks.set(projectPath, answer);
      })
      .catch(() => {})
      .finally(() => {
        if (isForgotten()) return;
        reading.delete(projectPath);
        readAt.set(projectPath, ports.now());
        if (readAgain.delete(projectPath)) readBoard(projectPath);
        if (changed) ports.onRead();
      });
  }

  function forgetBoard(projectPath: string): void {
    peeks.delete(projectPath);
    readAt.delete(projectPath);
    reading.delete(projectPath);
    readAgain.delete(projectPath);
  }

  function checkDirtiness(projectPaths: readonly string[], worktreePaths: readonly string[], about: string): void {
    checking = true;
    const before = dirtiness;
    const beforeScan = JSON.stringify(scanned);
    ports.scanWorktrees([...projectPaths])
      .then((result) => {
        scanned = result;
        const found = new Set(result.map((worktree) => worktree.worktreePath));
        dirtiness = {
          checked: true,
          dirty: new Set(result.filter((worktree) => worktree.dirty).map((worktree) => worktree.worktreePath)),
          unreadable: new Set([
            ...result.filter((worktree) => worktree.unreadable).map((worktree) => worktree.worktreePath),
            ...worktreePaths.filter((path) => !found.has(path)),
          ]),
        };
      })
      // A check that failed says nothing is known, rather than keeping an answer about worktrees that
      // may since have changed. Each row then reads `…` until the next check.
      .catch(() => {
        scanned = [];
        dirtiness = UNKNOWN;
      })
      .finally(() => {
        checking = false;
        dirtyAt = ports.now();
        dirtyAbout = about;
        // The same answer again redraws nothing, as a board read that finds nothing new does not.
        if (!sameDirtiness(before, dirtiness) || JSON.stringify(scanned) !== beforeScan) ports.onRead();
      });
  }

  // A read that failed keeps the last answer: the line works out the reading's age when it draws, so
  // an answer kept too long says how old it is.
  function readBudget(): void {
    budgetReading = true;
    ports.readBudget()
      .then((answer) => {
        const changed = JSON.stringify(answer) !== JSON.stringify(budget);
        budget = answer;
        if (changed) ports.onRead();
      })
      .catch(() => {})
      .finally(() => {
        budgetReading = false;
        budgetAt = ports.now();
      });
  }

  return {
    boardOf: (projectPath) => peeks.get(projectPath)?.board,
    pullRequestsOf: (projectPath) => peeks.get(projectPath)?.pullRequests ?? {},
    runsOf: (projectPath) => peeks.get(projectPath)?.runs ?? {},
    dirtiness: () => dirtiness,
    budget: () => budget,
    worktreesOf: (projectPath) => scanned.filter((worktree) => worktree.projectPath === projectPath),
    refresh(projectPaths, worktreePaths) {
      if (ports.isRestoring()) return;
      for (const path of [...peeks.keys()]) {
        if (!projectPaths.includes(path)) forgetBoard(path);
      }
      const now = ports.now();
      for (const path of projectPaths) {
        if (!reading.has(path) && isStale(readAt.get(path), now, BOARD_STALE_MS)) readBoard(path);
      }
      if (!budgetReading && isStale(budgetAt, now, BUDGET_STALE_MS)) readBudget();
      if (checking) return;
      const sorted = [...worktreePaths].sort();
      const about = [...projectPaths, ...sorted].join('\n');
      if (about !== dirtyAbout || isStale(dirtyAt, now, DIRTY_STALE_MS)) checkDirtiness(projectPaths, sorted, about);
    },
    readBoardOnce(projectPath) {
      if (ports.isRestoring() || peeks.has(projectPath) || reading.has(projectPath)) return;
      if (isStale(readAt.get(projectPath), ports.now(), BOARD_STALE_MS)) readBoard(projectPath);
    },
    forgetBoard,
    // Only a project already being read: a change to the board of one that is not open, or of the
    // manager's own, has no row here to draw.
    boardChanged(projectPath) {
      if (readAt.has(projectPath) || reading.has(projectPath)) readBoard(projectPath);
    },
    forgetDirtiness() {
      dirtyAt = undefined;
    },
  };
}
