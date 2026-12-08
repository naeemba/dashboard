import { describe, expect, it } from 'vitest';
import { writeBoard } from '../board/board-store';
import type { Board } from '../../shared/board/board';
import { reviewSweep } from './review-flow';
import { intoReview } from './review';
import { CARD, boardWithCard, flight, heldBy, ports, sweepWith } from './review-flow-fixture';
import { heldNotices, reviewHeldNotice, reviewStartedNotice, workingRefusal } from './review-notices';
import { wakesMain } from '../chat/notice-hold';

const PAUSE = 'waiting on 1 background task (pnpm dev)';

describe('review notices', () => {
  // A start and a hold that ends by itself ask main for nothing, so they wait for a notice that wakes it.
  it('wakes main only for a hold that does not pass by itself', () => {
    expect(wakesMain(reviewStartedNotice('Ship it', 12, '0:0'))).toBe(false);
    expect(wakesMain(reviewHeldNotice('Ship it', 12, 'the agent on "Ship it" is still working', true))).toBe(false);
    expect(wakesMain(reviewHeldNotice('Ship it', 12, '/pr-loop is not installed', false))).toBe(true);
  });

  it('says each hold once, and again only for a new reason or after a start', () => {
    const held = heldNotices();
    expect(held.said(CARD, 'a')).toBe(false);
    expect([held.due(CARD, 'a'), held.due(CARD, 'a'), held.due(CARD, 'b'), held.due('other', 'b')]).toEqual([true, false, true, true]);
    expect(held.said(CARD, 'b')).toBe(true);
    held.clear(CARD);
    expect(held.due(CARD, 'b')).toBe(true);
  });

  it('names what a paused agent waits on, and only says working for one in a turn', () => {
    expect(workingRefusal('Ship it', '0:2', null, true)).toBe('the agent on "Ship it" is still working');
    expect(workingRefusal('Ship it', '0:2', PAUSE, true)).toMatch(/^the agent on "Ship it" ended its turn but is paused in 0:2, waiting on 1 background task \(pnpm dev\); the review starts once that ends/);
    expect(workingRefusal('Ship it', '0:2', PAUSE, false)).toContain('; start the review again once it ends;');
  });

  // Every door (the sweep's move, `board review`, the key, a queued start) reaches review(), so a
  // start any of them makes is told to main there, and nothing has to poll for it.
  it('tells main of a start, whichever door made it', async () => {
    const swept = flight(12);
    const bySweep = ports(swept.entry);
    await sweepWith(bySweep.ports).run();
    expect(bySweep.log.told).toEqual(['The review of "Ship it" started on pull request #12 in pane 0:0.']);
    const asked = flight(12);
    writeBoard(asked.projectPath, intoReview(boardWithCard(12), CARD) as Board);
    const byHand = ports(asked.entry);
    await expect(reviewSweep(byHand.ports).review(CARD)).resolves.toEqual({ output: 'review started for "Ship it", pull request #12, in pane 0:0' });
    expect(byHand.log.told).toEqual(['The review of "Ship it" started on pull request #12 in pane 0:0.']);
  });

  // PR #91: the worker reported, left a dev server running, and its pause held the review while main
  // polled for a start that was never coming.
  it('tells main once what a paused worker holds the review on, then of the start', async () => {
    const { entry } = flight(12);
    let paused = true;
    const { ports: made, log } = ports(entry, { agentWorksIn: () => paused, pausedOn: () => (paused ? PAUSE : null) });
    const sweep = sweepWith(made);
    await sweep.run();
    await sweep.run();
    expect(log.told).toHaveLength(1);
    expect(log.told[0]).toMatch(/^The review of "Ship it" \(pull request #12\) is held: the agent on "Ship it" ended its turn but is paused in 0:\d, waiting on 1 background task \(pnpm dev\)/);
    expect(log.started).toEqual([]);
    paused = false;
    await sweep.run();
    expect(log.told.at(-1)).toBe('The review of "Ship it" started on pull request #12 in pane 0:0.');
  });

  it('tells main nothing of an agent in a turn, a review\'s own agent paused, or a card with no pull request', async () => {
    for (const [entry, pausedOn] of [
      [flight(12).entry, null],
      [{ ...flight(12).entry, reviewing: true }, PAUSE],
      [flight(null).entry, PAUSE],
    ] as const) {
      const { ports: made, log } = ports(entry, { agentWorksIn: () => true, pausedOn: () => pausedOn });
      await sweepWith(made).run();
      expect(log.told).toEqual([]);
    }
  });

  // With review.autoLoop off the sweep's move starts nothing, so no start follows the pause.
  it('tells main nothing of a pause with the loop off, and the refusal promises no start', async () => {
    const { entry } = flight(12);
    const { ports: made, log } = ports(entry, { autoLoop: () => false, agentWorksIn: () => true, pausedOn: () => PAUSE });
    const sweep = sweepWith(made);
    await sweep.run();
    expect(log.told).toEqual([]);
    await expect(sweep.review(CARD)).resolves.toMatchObject({ refused: expect.stringContaining('start the review again once it ends') });
  });

  // A card the sweep already tried is not tried again, so its worker's pause promises nothing.
  it('tells main nothing of a pause on a card the sweep already marked', async () => {
    const { entry } = flight(12);
    let paused = false;
    const { ports: made, log } = ports(entry, {
      loopMissing: () => '/pr-loop is not installed',
      agentWorksIn: () => paused,
      pausedOn: () => (paused ? PAUSE : null),
    });
    const sweep = sweepWith(made);
    await sweep.run();
    paused = true;
    await sweep.run();
    expect(log.told).toEqual(['The review of "Ship it" (pull request #12) is held: /pr-loop is not installed.']);
  });

  // With the loop off, a start by hand that met a dirty worktree is still retried by the sweep.
  it('promises a start for a pause on a review started by hand that met a dirty worktree, with the loop off', async () => {
    const { entry } = flight(12);
    let paused = false;
    const { ports: made } = ports(entry, {
      autoLoop: () => false,
      removeWorktree: async () => ({ ok: false, message: '', dirty: ['src/a.ts'] }),
      agentWorksIn: () => paused,
      pausedOn: () => (paused ? PAUSE : null),
    });
    const sweep = sweepWith(made);
    await expect(sweep.review(CARD)).resolves.toMatchObject({ refused: expect.stringContaining('waiting for the commit') });
    paused = true;
    await expect(sweep.review(CARD)).resolves.toMatchObject({ refused: expect.stringContaining('the review starts once that ends') });
  });

  it('tells main once of a sweep-started review held by another agent in its worktree', async () => {
    const { entry } = flight(12);
    const { ports: made, log } = ports(entry, { worktreeHeld: heldBy('0:7') });
    const sweep = sweepWith(made);
    await sweep.run();
    await sweep.run();
    expect(log.told).toEqual([`The review of "Ship it" is held: 0:7 already has an agent at work in ${entry.worktreePath}.`]);
  });

  it('tells main once of a sweep-started review held by a missing review loop, and nothing of one by hand', async () => {
    const swept = flight(12);
    const bySweep = ports(swept.entry, { loopMissing: () => '/pr-loop is not installed' });
    await sweepWith(bySweep.ports).run();
    expect(bySweep.log.told).toEqual(['The review of "Ship it" (pull request #12) is held: /pr-loop is not installed.']);
    const asked = flight(12);
    writeBoard(asked.projectPath, intoReview(boardWithCard(12), CARD) as Board);
    const byHand = ports(asked.entry, { loopMissing: () => '/pr-loop is not installed' });
    await reviewSweep(byHand.ports).review(CARD);
    expect(byHand.log.told).toEqual([]);
  });

  it('tells main of a sweep-started review whose swap failed, and nothing of one by hand', async () => {
    const swept = flight(12);
    const bySweep = ports(swept.entry, { queue: async () => { throw new Error('index.lock exists'); } });
    await sweepWith(bySweep.ports).run();
    expect(bySweep.log.told).toEqual(['The review of "Ship it" (pull request #12) is held: review failed: index.lock exists.']);
    const asked = flight(12);
    writeBoard(asked.projectPath, intoReview(boardWithCard(12), CARD) as Board);
    const byHand = ports(asked.entry, { queue: async () => { throw new Error('index.lock exists'); } });
    await reviewSweep(byHand.ports).review(CARD);
    expect(byHand.log.told).toEqual([]);
  });

  it('names the pause in the refusal a person or main is answered with', async () => {
    const { entry } = flight(12);
    await expect(reviewSweep(ports(entry, { agentWorksIn: () => true, pausedOn: () => PAUSE }).ports).review(CARD))
      .resolves.toMatchObject({ refused: expect.stringContaining(`paused in 0:${entry.pane}, ${PAUSE}`) });
  });
});
