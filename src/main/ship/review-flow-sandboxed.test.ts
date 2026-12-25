import { describe, expect, it } from 'vitest';
import { writeBoard } from '../board/board-store';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { reviewSweep, type ReviewPorts, type ReviewSweep } from './review-flow';
import { boardWithCard, CARD, commentsOnCard, flight, MOVED, ports, reviewRan, sweepWith } from './review-flow-fixture';

// The branch of an agent in the sandbox: the app starts no review of it by itself, and the person's
// start is as for any other branch (workers-decision-26).
const HELD = /an agent in the sandbox worked on ship-it.*only the person starts it.*back into it on the board, or run `dashboard board review 7bd176c4/;

function sandboxedFlight(pullRequest: number | null, over: Partial<ReviewPorts> = {}) {
  const { entry, projectPath } = flight(pullRequest);
  const sandboxed: WorktreeEntry = { ...entry, sandboxed: true };
  return { entry: sandboxed, projectPath, ...ports(sandboxed, over) };
}

const dirtyUntil = (isCommitted: () => boolean): Pick<ReviewPorts, 'removeWorktree'> => ({
  removeWorktree: async () => (isCommitted() ? { ok: true, message: '', dirty: [] } : { ok: false, message: '', dirty: ['notes.txt'] }),
});

describe('a review of what an agent in the sandbox wrote', () => {
  it('is held back from the app\'s own start, and says so once to main and on the card, with how to start it', async () => {
    const { ports: made, log, projectPath } = sandboxedFlight(41);
    const sweep = sweepWith(made);
    await sweep.run();
    await sweep.run();
    expect(await sweep.review(CARD)).toMatchObject({ refused: expect.stringMatching(HELD) as string, needless: true });
    expect(sweep.holdBack(CARD)).toMatchObject({ refused: expect.stringMatching(HELD) as string });
    expect(log).toMatchObject({ removed: [], started: [], told: [expect.stringMatching(/pull request #41.*is held/)] });
    expect(log.told[0]).toMatch(HELD);
    expect(commentsOnCard(projectPath)).toEqual([expect.stringMatching(/^Review not started: /)]);
    expect(commentsOnCard(projectPath)[0]).toMatch(HELD);
  });

  it('starts by hand as any other, also after the app held it back', async () => {
    const { ports: made, log } = sandboxedFlight(41);
    const sweep = sweepWith(made);
    await sweep.run();
    expect(await sweep.review(CARD, true)).toEqual({ output: 'review started for "Ship it", pull request #41, in pane 0:0' });
    expect(log.started).toHaveLength(1);
  });

  it('holds nothing back on a branch no such agent worked on, nor while a review of it runs', () => {
    const { entry } = flight(41);
    expect(reviewSweep(ports(entry).ports).holdBack(CARD)).toBeNull();
    expect(reviewSweep(ports({ ...entry, sandboxed: true, reviewing: true }).ports).holdBack(CARD)).toBeNull();
    expect(reviewSweep(ports(entry).ports).holdBack('gone')).toBeNull();
  });

  // The start by hand asks card.follow for the pull request, whose own move into Review is the app's.
  it('goes on by hand through the move that finds its pull request', async () => {
    const { entry, projectPath, ports: made, log } = sandboxedFlight(null);
    const sweep: ReviewSweep = reviewSweep({
      ...made,
      async follow() {
        const withNumber = boardWithCard(12);
        writeBoard(entry.worktreePath, withNumber);
        expect(sweep.holdBack(CARD)).toBeNull();
        const answer = await sweep.review(CARD);
        return 'refused' in answer ? answer : { output: answer.output, ran: 'review' };
      },
    });
    expect(await sweep.review(CARD, true)).toHaveProperty('output');
    expect(log.started).toHaveLength(1);
    expect(commentsOnCard(projectPath)).toEqual([]);
    expect(sweep.holdBack('gone')).toBeNull();
  });

  it('tries a start by hand that met a dirty worktree again as by hand, and the app\'s own never as that', async () => {
    let committed = false;
    const retried: boolean[] = [];
    const { ports: made, log } = sandboxedFlight(12, dirtyUntil(() => committed));
    const sweep: ReviewSweep = reviewSweep({ ...made, retry: (id, byHand) => { retried.push(byHand); return sweep.review(id, byHand); } });
    expect(await sweep.review(CARD, true)).toMatchObject({ refused: expect.stringContaining('waiting for the commit') as string });
    committed = true;
    await sweep.run();
    expect(retried).toEqual([true]);
    expect(log.started).toHaveLength(1);

    // card.follow's start, on a branch that an agent in the sandbox is put on before it is tried again.
    committed = false;
    const { entry } = flight(12);
    let now: WorktreeEntry = entry;
    const later = ports(entry, { ...dirtyUntil(() => committed), worktrees: () => [now] });
    const other: ReviewSweep = reviewSweep({ ...later.ports, retry: (id, byHand) => { retried.push(byHand); return other.review(id, byHand); } });
    await other.review(CARD);
    now = { ...entry, sandboxed: true };
    committed = true;
    await other.run();
    expect(retried).toEqual([true, false]);
    expect(later.log.started).toEqual([]);
  });

  it('promises no start by itself for one held while its agent works', async () => {
    const { ports: made, log } = sandboxedFlight(12, { agentWorksIn: () => true, pausedOn: () => 'waiting on 1 background task', arrived: async () => MOVED });
    const sweep = reviewSweep(made);
    await sweep.run();
    expect(log.told).toEqual([]);
    expect(reviewRan(await sweep.review(CARD, true))).toMatchObject({ refused: expect.stringContaining('start the review again once it ends') as string });
  });
});
