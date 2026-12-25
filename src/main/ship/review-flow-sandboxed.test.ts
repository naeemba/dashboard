import { describe, expect, it } from 'vitest';
import { readBoard, writeBoard } from '../board/board-store';
import { addComment, selectionOf } from '../../shared/board/board';
import { intoReview } from './review';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { reviewSweep, type ReviewPorts, type ReviewSweep } from './review-flow';
import { boardWithCard, CARD, commentsOnCard, flight, MOVED, ports, reviewRan, sweepWith } from './review-flow-fixture';

// The branch of an agent in the sandbox: the app starts no review of it by itself, and the person's
// start is as for any other branch (workers-decision-26).
const HELD = /an agent in the sandbox worked on ship-it.*it waits for the person.*back into it on the board, or run `dashboard board review 7bd176c4/;

function sandboxedFlight(pullRequest: number | null, over: Partial<ReviewPorts> = {}) {
  const { entry, projectPath } = flight(null);
  // As card.follow leaves it.
  if (pullRequest !== null) writeBoard(projectPath, intoReview(boardWithCard(pullRequest), CARD) ?? boardWithCard(pullRequest));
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
    // One the person asked for waits for a slot.
    expect(reviewSweep(ports({ ...entry, sandboxed: true }, { reviewQueued: () => true }).ports).holdBack(CARD)).toBeNull();
  });

  // The start by hand asks card.follow for the pull request, whose own move into Review is the app's.
  it('goes on by hand through the move that finds its pull request', async () => {
    const { projectPath, ports: made, log } = sandboxedFlight(null);
    const sweep: ReviewSweep = reviewSweep({
      ...made,
      async follow() {
        writeBoard(projectPath, intoReview(boardWithCard(12), CARD) ?? boardWithCard(12));
        expect(sweep.holdBack(CARD)).toBeNull();
        const answer = await sweep.review(CARD);
        return 'refused' in answer ? answer : { output: answer.output, ran: 'review' };
      },
    });
    expect(await sweep.review(CARD, true)).toHaveProperty('output');
    expect(log.started).toHaveLength(1);
    expect(commentsOnCard(projectPath)).toEqual([]);
  });

  // Left marked as the person's, the app's own start after the pull request opened would run unasked.
  it('is held back again after a start by hand that found no pull request', async () => {
    const { ports: made, log } = sandboxedFlight(null);
    const sweep = reviewSweep(made);
    expect(await sweep.review(CARD, true)).toMatchObject({ refused: expect.stringContaining('has not seen a pull request') as string });
    expect(sweep.holdBack(CARD)).toMatchObject({ refused: expect.stringMatching(HELD) as string });
    expect(await sweep.review(CARD)).toMatchObject({ refused: expect.stringMatching(HELD) as string });
    expect(log.started).toEqual([]);
  });

  it('tries a start by hand that met a dirty worktree again as by hand, and the app\'s own never once such an agent is on it', async () => {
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
    expect(retried).toEqual([true]);
    expect(later.log.started).toEqual([]);
  });

  it('promises no start by itself for one held while its agent works', async () => {
    const { ports: made, log } = sandboxedFlight(12, { agentWorksIn: () => true, pausedOn: () => 'waiting on 1 background task', arrived: async () => MOVED });
    const sweep = reviewSweep(made);
    await sweep.run();
    expect(log.told).toEqual([]);
    expect(reviewRan(await sweep.review(CARD, true))).toMatchObject({ refused: expect.stringContaining('start the review again once it ends') as string });
  });

  // The pull request opens while its agent goes on: told then, the person is refused, and told nothing after.
  it('says it is held once its agent has stopped, and again after a start by hand came too early', async () => {
    let isWorking = true;
    const { ports: made, log } = sandboxedFlight(12, { agentWorksIn: () => isWorking });
    const sweep = sweepWith(made);
    expect(sweep.holdBack(CARD)).toHaveProperty('refused');
    expect(log.told).toEqual([]);
    isWorking = false;
    await sweep.run();
    expect(log.told).toHaveLength(1);
    isWorking = true;
    expect(await sweep.review(CARD, true)).toHaveProperty('refused');
    isWorking = false;
    await sweep.run();
    expect(log.told).toHaveLength(2);
  });

  it('says it on the card once, also after the app starts again', async () => {
    const { ports: made, projectPath } = sandboxedFlight(12);
    await sweepWith(made).run();
    const [line] = commentsOnCard(projectPath);
    writeBoard(projectPath, addComment(readBoard(projectPath).board, selectionOf(readBoard(projectPath).board, CARD)!, 'Looks good').board);
    await sweepWith(made).run();
    expect(commentsOnCard(projectPath)).toEqual([line, 'Looks good']);
  });

  // The agent writes the board of its worktree, and could name any pull request there.
  it('takes no pull request number from the worktree of such an agent', async () => {
    const { entry, projectPath } = flight(41);
    writeBoard(projectPath, boardWithCard(null));
    const { ports: made, log } = ports({ ...entry, sandboxed: true });
    expect(await reviewSweep(made).review(CARD, true)).toMatchObject({ refused: expect.stringContaining('has not seen a pull request') as string });
    expect(log.started).toEqual([]);
  });

  it('reviews no pull request of another branch by itself, on any card, and none by hand on such an agent\'s', async () => {
    const elsewhere = { pullRequestBranch: async () => 'the-agents' };
    const plain = flight(12);
    const own = ports(plain.entry, elsewhere);
    await sweepWith(own.ports).run();
    expect(own.log.started).toEqual([]);
    expect(own.log.told).toEqual([expect.stringContaining('pull request #12 is on the-agents, not on this card\'s branch ship-it')]);
    expect(await sweepWith(own.ports).review(CARD, true)).toHaveProperty('output');
    const sandboxed = sandboxedFlight(12, elsewhere);
    expect(await sweepWith(sandboxed.ports).review(CARD, true)).toMatchObject({ refused: expect.stringContaining('is on the-agents') as string });
    expect(sandboxed.log.started).toEqual([]);
  });

  it('waits for the forge to say which branch it is, and asks again by itself', async () => {
    let answer: string | null = null;
    const unknown = { pullRequestBranch: async () => answer };
    const own = ports(flight(12).entry, unknown);
    const sweep = sweepWith(own.ports);
    await sweep.run();
    await sweep.run();
    expect(own.log.started).toEqual([]);
    expect(own.log.told).toEqual([expect.stringContaining('could not ask which branch')]);
    const sandboxed = sandboxedFlight(12, unknown);
    expect(await sweepWith(sandboxed.ports).review(CARD, true)).toMatchObject({ refused: expect.stringContaining('start the review again') as string });
    expect(sandboxed.log.started).toEqual([]);
    answer = 'ship-it';
    await sweep.run();
    expect(own.log.started).toHaveLength(1);
  });

  // Put there with `--in` while the start asked the forge or waited behind the project's other git work.
  it.each([false, true])('starts nothing on a branch such an agent was put on meanwhile (by hand: %s)', async (byHand) => {
    const { entry } = flight(12);
    let now: WorktreeEntry = entry;
    const { ports: made, log } = ports(entry, { worktrees: () => [now], queue: (_key, run) => { now = { ...entry, sandboxed: true }; return run(); } });
    expect(await reviewSweep(made).review(CARD, byHand)).toMatchObject({ refused: expect.stringMatching(HELD) as string });
    expect(log).toMatchObject({ removed: [], started: [] });
  });

  it('is by hand also when the sweep\'s own move was under way', async () => {
    const retried: boolean[] = [];
    const { ports: made } = sandboxedFlight(12, { ...dirtyUntil(() => false), retry: async (_id, byHand) => { retried.push(byHand); } });
    const sweep: ReviewSweep = reviewSweep({ ...made, async arrived() { await sweep.review(CARD, true); return MOVED; } });
    await sweep.run();
    await sweep.run();
    expect(retried).toEqual([true]);
  });

  it('is restarted as by hand when its agent died', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, intoReview(boardWithCard(12), CARD) ?? boardWithCard(12));
    let now: WorktreeEntry = { ...entry, sandboxed: true, toSetUp: 'pnpm install' };
    const retried: boolean[] = [];
    const { ports: made, log } = ports(now, { worktrees: () => [now], retry: (id, byHand) => { retried.push(byHand); return sweep.review(id, byHand); } });
    const { startReview } = made;
    made.startReview = async (record, slot, prompt) => { now = { ...record, pane: 0 }; return startReview(record, slot, prompt); };
    const sweep: ReviewSweep = reviewSweep(made);
    await sweep.review(CARD, true);
    // The mark stays for the next push, and the review installed what was left to install.
    expect(now).toMatchObject({ sandboxed: true, toSetUp: undefined });
    await sweep.agentEnded('0:0', 'killed');
    expect(retried).toEqual([true]);
    expect(log.started).toHaveLength(2);
  });

  it('says nothing of a hold while its review is being started', async () => {
    const { ports: made, log } = sandboxedFlight(12, { queue: async (_key, run) => { expect(sweep.holdBack(CARD)).toBeNull(); expect(sweep.starting()).toMatchObject([{ cardId: CARD }]); return run(); } });
    const sweep: ReviewSweep = reviewSweep(made);
    expect(await sweep.review(CARD, true)).toHaveProperty('output');
    expect(sweep.starting()).toEqual([]);
    expect(log.told).toEqual([expect.stringContaining('started')]);
  });
});
