import { describe, expect, it, vi } from 'vitest';
import { type Board, newColumn } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import type { ScannedWorktree } from '../../shared/ship/git-worktrees';
import { BOARD_STALE_MS, BUDGET_STALE_MS, DIRTY_STALE_MS, createManagerReads, sameDirtiness } from './manager-reads';
import type { BudgetReading } from '../../shared/manager/budget-line';
import { isStale } from '../../shared/app/stale';
import { nextTurn } from '../../shared/testing/until';

const named = (name: string): Board => ({ columns: [newColumn(name, [])] });

// A scan's answer: these worktrees of /api, the first list dirty, the second clean and the third
// unreadable.
const scan = (dirty: string[], clean: string[] = [], unreadable: string[] = []): ScannedWorktree[] => [
  ...dirty.map((path) => ({ path, dirty: true, unreadable: false })),
  ...clean.map((path) => ({ path, dirty: false, unreadable: false })),
  ...unreadable.map((path) => ({ path, dirty: false, unreadable: true })),
].map(({ path, ...state }) => ({ projectPath: '/api', worktreePath: path, branch: 'b', bytes: null, ...state }));

function harness() {
  let now = 1_000;
  let restoring = false;
  const boardReads: { path: string; answer: PromiseWithResolvers<Board | null> }[] = [];
  const dirtyChecks: PromiseWithResolvers<ScannedWorktree[]>[] = [];
  const budgetReads: PromiseWithResolvers<BudgetReading>[] = [];
  const onRead = vi.fn();
  // The pull requests main answers beside each board.
  const pulls: { answer: Record<string, PullRequestShown> } = { answer: {} };
  const reads = createManagerReads({
    peekBoard(path) {
      const answer = Promise.withResolvers<Board | null>();
      boardReads.push({ path, answer });
      return answer.promise.then((board) => board && { board, pullRequests: pulls.answer, runs: {}, underWay: {} });
    },
    scanWorktrees() {
      const answer = Promise.withResolvers<ScannedWorktree[]>();
      dirtyChecks.push(answer);
      return answer.promise;
    },
    readBudget() {
      const answer = Promise.withResolvers<BudgetReading>();
      budgetReads.push(answer);
      return answer.promise;
    },
    onRead,
    now: () => now,
    isRestoring: () => restoring,
  });
  return {
    reads, boardReads, dirtyChecks, budgetReads, onRead, pulls,
    advance: (by: number) => { now += by; },
    setRestoring: (value: boolean) => { restoring = value; },
  };
}

describe('isStale', () => {
  it('asks for what was never read, and for what is old', () => {
    expect(isStale(undefined, 10, 5)).toBe(true);
    expect(isStale(0, 5, 5)).toBe(true);
    expect(isStale(1, 5, 5)).toBe(false);
  });
});

describe('sameDirtiness', () => {
  const answer = (dirty: string[], unreadable: string[] = [], checked = true) => (
    { checked, dirty: new Set(dirty), unreadable: new Set(unreadable) }
  );

  it('matches answers that would draw the same list, and nothing else', () => {
    expect(sameDirtiness(answer(['/a', '/b']), answer(['/b', '/a']))).toBe(true);
    expect(sameDirtiness(answer(['/a']), answer(['/b']))).toBe(false);
    expect(sameDirtiness(answer([], ['/a']), answer([]))).toBe(false);
    expect(sameDirtiness(answer([]), answer([], [], false))).toBe(false);
  });
});

describe('createManagerReads', () => {
  it('reads each project once, and not again until the answer is old', async () => {
    const { reads, boardReads, advance } = harness();
    reads.refresh(['/api'], []);
    reads.refresh(['/api'], []);
    expect(boardReads).toHaveLength(1);
    boardReads[0].answer.resolve(named('Todo'));
    await nextTurn();
    reads.refresh(['/api'], []);
    expect(boardReads).toHaveLength(1);
    advance(BOARD_STALE_MS);
    reads.refresh(['/api'], []);
    expect(boardReads).toHaveLength(2);
  });

  // A read here holds the main process while the other saved projects wait to open.
  it('reads nothing while saved projects are reopening, and everything on the first refresh after', () => {
    const { reads, boardReads, dirtyChecks, budgetReads, setRestoring } = harness();
    const readCounts = () => ({ boards: boardReads.length, scans: dirtyChecks.length, budgets: budgetReads.length });
    setRestoring(true);
    reads.refresh(['/api'], ['/api.worktrees/a']);
    expect(readCounts()).toEqual({ boards: 0, scans: 0, budgets: 0 });
    setRestoring(false);
    reads.refresh(['/api'], ['/api.worktrees/a']);
    expect(readCounts()).toEqual({ boards: 1, scans: 1, budgets: 1 });
  });

  it('draws again when an answer lands, and not when the board read back the same', async () => {
    const { reads, boardReads, onRead, advance } = harness();
    reads.refresh(['/api'], []);
    boardReads[0].answer.resolve(named('Todo'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(reads.boardOf('/api')).toEqual(named('Todo'));
    advance(BOARD_STALE_MS);
    reads.refresh(['/api'], []);
    boardReads[1].answer.resolve(named('Todo'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('reads the pull requests with the board, and draws again when only they changed', async () => {
    const { reads, boardReads, onRead, pulls } = harness();
    const red = { 'fix-login': { status: 'failed', url: 'https://github.com/o/r/pull/1', since: 5 } } as const;
    expect(reads.pullRequestsOf('/api')).toEqual({});
    reads.refresh(['/api'], []);
    boardReads[0].answer.resolve(named('Todo'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
    pulls.answer = red;
    reads.boardChanged('/api');
    boardReads[1].answer.resolve(named('Todo'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(2);
    expect(reads.pullRequestsOf('/api')).toEqual(red);
  });

  // Nothing to count would otherwise draw the project as having nothing on it.
  it('keeps the last good board when there is nothing to count', async () => {
    const { reads, boardReads, advance } = harness();
    reads.refresh(['/api'], []);
    boardReads[0].answer.resolve(named('Todo'));
    await nextTurn();
    advance(BOARD_STALE_MS);
    reads.refresh(['/api'], []);
    boardReads[1].answer.resolve(null);
    await nextTurn();
    expect(reads.boardOf('/api')).toEqual(named('Todo'));
  });

  // The change may have landed after the running read took the file, so one more read follows it.
  it('reads again after a change reported while a read was running', async () => {
    const { reads, boardReads } = harness();
    reads.refresh(['/api'], []);
    reads.boardChanged('/api');
    expect(boardReads).toHaveLength(1);
    boardReads[0].answer.resolve(named('Old'));
    await nextTurn();
    expect(boardReads).toHaveLength(2);
    boardReads[1].answer.resolve(named('New'));
    await nextTurn();
    expect(reads.boardOf('/api')).toEqual(named('New'));
  });

  it('ignores a change to a board it is not showing', () => {
    const { reads, boardReads } = harness();
    reads.boardChanged('/elsewhere');
    expect(boardReads).toHaveLength(0);
  });

  it('reads a board asked for once, and from then on only when it changes', async () => {
    const { reads, boardReads, advance } = harness();
    reads.readBoardOnce('/api');
    reads.readBoardOnce('/api');
    boardReads[0].answer.resolve(named('Todo'));
    await nextTurn();
    advance(BOARD_STALE_MS);
    reads.readBoardOnce('/api');
    expect(boardReads).toHaveLength(1);
    reads.boardChanged('/api');
    expect(boardReads).toHaveLength(2);
  });

  it('leaves a board asked for once until the saved projects have reopened', () => {
    const { reads, boardReads, setRestoring } = harness();
    setRestoring(true);
    reads.readBoardOnce('/api');
    expect(boardReads).toHaveLength(0);
    setRestoring(false);
    reads.readBoardOnce('/api');
    expect(boardReads).toHaveLength(1);
  });

  it.each([
    ['failed', (answer: PromiseWithResolvers<Board | null>) => answer.reject(new Error('EACCES'))],
    ['found nothing to count', (answer: PromiseWithResolvers<Board | null>) => answer.resolve(null)],
  ])('reads a board asked for once again when its read %s, but not until that is old', async (_ending, end) => {
    const { reads, boardReads, advance } = harness();
    reads.readBoardOnce('/api');
    end(boardReads[0].answer);
    await nextTurn();
    advance(BOARD_STALE_MS - 1);
    reads.readBoardOnce('/api');
    expect(boardReads).toHaveLength(1);
    advance(1);
    reads.readBoardOnce('/api');
    expect(boardReads).toHaveLength(2);
  });

  it('reads the board of a project that closed and opened again', async () => {
    const { reads, boardReads } = harness();
    reads.readBoardOnce('/api');
    boardReads[0].answer.resolve(named('Old'));
    await nextTurn();
    reads.forgetBoard('/api');
    reads.readBoardOnce('/api');
    expect(boardReads).toHaveLength(2);
  });

  it.each([
    { order: 'before', landings: [{ read: 0, shown: undefined }, { read: 1, shown: named('New') }] },
    { order: 'after', landings: [{ read: 1, shown: named('New') }, { read: 0, shown: named('New') }] },
  ])('takes no answer to a read the project closed under, landing $order the new one', async ({ landings }) => {
    const { reads, boardReads } = harness();
    reads.readBoardOnce('/api');
    reads.forgetBoard('/api');
    reads.readBoardOnce('/api');
    for (const { read, shown } of landings) {
      boardReads[read].answer.resolve(named(read === 0 ? 'Old' : 'New'));
      await nextTurn();
      expect(reads.boardOf('/api')).toEqual(shown);
    }
  });

  it('drops the board of a project that closed', async () => {
    const { reads, boardReads } = harness();
    reads.refresh(['/api'], []);
    boardReads[0].answer.resolve(named('Todo'));
    await nextTurn();
    reads.refresh([], []);
    expect(reads.boardOf('/api')).toBeUndefined();
  });

  it('checks the worktrees again when one appears, without waiting for the old answer to age', async () => {
    const { reads, dirtyChecks } = harness();
    reads.refresh([], ['/api.worktrees/a']);
    dirtyChecks[0].resolve(scan(['/api.worktrees/a']));
    await nextTurn();
    expect(reads.dirtiness().dirty.has('/api.worktrees/a')).toBe(true);
    reads.refresh([], ['/api.worktrees/a']);
    expect(dirtyChecks).toHaveLength(1);
    reads.refresh([], ['/api.worktrees/a', '/api.worktrees/b']);
    expect(dirtyChecks).toHaveLength(2);
  });

  it('checks again once the answer is old, or once a removal made it so', async () => {
    const { reads, dirtyChecks, advance } = harness();
    reads.refresh([], ['/w']);
    dirtyChecks[0].resolve(scan([], ['/w']));
    await nextTurn();
    advance(DIRTY_STALE_MS);
    reads.refresh([], ['/w']);
    expect(dirtyChecks).toHaveLength(2);
    dirtyChecks[1].resolve(scan([], ['/w']));
    await nextTurn();
    reads.forgetDirtiness();
    reads.refresh([], ['/w']);
    expect(dirtyChecks).toHaveLength(3);
  });

  // Keeping the old answer would call a worktree clean that nobody has looked at since.
  it('says nothing is known after a check that failed', async () => {
    const { reads, dirtyChecks, advance } = harness();
    reads.refresh([], ['/w']);
    dirtyChecks[0].resolve(scan(['/w']));
    await nextTurn();
    advance(DIRTY_STALE_MS);
    reads.refresh([], ['/w']);
    dirtyChecks[1].reject(new Error('git gone'));
    await nextTurn();
    expect(reads.dirtiness().checked).toBe(false);
  });

  // Otherwise every check rebuilds the whole list under you to show the same thing.
  it('draws again only when a check answers differently from the last one', async () => {
    const { reads, dirtyChecks, onRead, advance } = harness();
    reads.refresh([], ['/w']);
    dirtyChecks[0].resolve(scan(['/w']));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
    advance(DIRTY_STALE_MS);
    reads.refresh([], ['/w']);
    dirtyChecks[1].resolve(scan(['/w']));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
    advance(DIRTY_STALE_MS);
    reads.refresh([], ['/w']);
    dirtyChecks[2].reject(new Error('git gone'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(2);
  });

  it('lists every worktree the scan found, recorded or not, by project', async () => {
    const { reads, dirtyChecks } = harness();
    reads.refresh(['/api'], []);
    dirtyChecks[0].resolve(scan(['/api/.worktrees/agent'], ['/api.worktrees/hand']));
    await nextTurn();
    expect(reads.worktreesOf('/api').map((worktree) => worktree.worktreePath))
      .toEqual(['/api/.worktrees/agent', '/api.worktrees/hand']);
    expect(reads.worktreesOf('/web')).toEqual([]);
  });

  // git not listing a recorded worktree is git not answering for it, which is not the same as clean.
  it('calls a recorded worktree the scan did not find unreadable', async () => {
    const { reads, dirtyChecks } = harness();
    reads.refresh(['/api'], ['/api.worktrees/recorded']);
    dirtyChecks[0].resolve(scan([], [], ['/api.worktrees/locked']));
    await nextTurn();
    expect([...reads.dirtiness().unreadable].sort()).toEqual(['/api.worktrees/locked', '/api.worktrees/recorded']);
  });

  it('scans again when a project opens', async () => {
    const { reads, dirtyChecks } = harness();
    reads.refresh(['/api'], []);
    dirtyChecks[0].resolve(scan([]));
    await nextTurn();
    reads.refresh(['/api', '/web'], []);
    expect(dirtyChecks).toHaveLength(2);
  });

  it('reads the budget once, keeps it through a failed read, and reads again once it is old', async () => {
    const { reads, budgetReads, onRead, advance } = harness();
    const answer: BudgetReading = { reading: '{}', budget: { limit: 'none', weeklyCap: null, dailyShare: null }, usageLimit: null };
    reads.refresh([], []);
    reads.refresh([], []);
    expect(budgetReads).toHaveLength(1);
    expect(reads.budget()).toBeUndefined();
    budgetReads[0].resolve(answer);
    await nextTurn();
    expect(reads.budget()).toEqual(answer);
    expect(onRead).toHaveBeenCalledTimes(1);
    advance(BUDGET_STALE_MS - 1);
    reads.refresh([], []);
    expect(budgetReads).toHaveLength(1);
    advance(1);
    reads.refresh([], []);
    budgetReads[1].reject(new Error('EACCES'));
    await nextTurn();
    expect(reads.budget()).toEqual(answer);
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  // Otherwise every read rebuilds the whole list under you to show the same line.
  it('draws again only when the budget answers differently from the last one', async () => {
    const { reads, budgetReads, onRead, advance } = harness();
    const answer = (reading: string): BudgetReading => ({ reading, budget: { limit: 'none', weeklyCap: null, dailyShare: null }, usageLimit: null });
    reads.refresh([], []);
    budgetReads[0].resolve(answer('{}'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
    advance(BUDGET_STALE_MS);
    reads.refresh([], []);
    budgetReads[1].resolve(answer('{}'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(1);
    advance(BUDGET_STALE_MS);
    reads.refresh([], []);
    budgetReads[2].resolve(answer('{"usedPercentage":1}'));
    await nextTurn();
    expect(onRead).toHaveBeenCalledTimes(2);
  });
});
