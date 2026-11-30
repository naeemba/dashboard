import { describe, expect, it } from 'vitest';
import { writeBoard } from '../board/board-store';
import type { Board } from '../../shared/board/board';
import { reviewSweep } from './review-flow';
import { intoReview } from './review';
import { CARD, boardWithCard, flight, ports, sweepWith } from './review-flow-fixture';
import { heldNotices, workingRefusal } from './review-notices';

const PAUSE = 'waiting on 1 background task (pnpm dev)';

describe('review notices', () => {
  it('says each hold once, and again only for a new reason or after a start', () => {
    const held = heldNotices();
    expect(held.said(CARD, 'a')).toBe(false);
    expect([held.due(CARD, 'a'), held.due(CARD, 'a'), held.due(CARD, 'b'), held.due('other', 'b')]).toEqual([true, false, true, true]);
    expect(held.said(CARD, 'b')).toBe(true);
    held.clear(CARD);
    expect(held.due(CARD, 'b')).toBe(true);
  });

  it('names what a paused agent waits on, and only says working for one in a turn', () => {
    expect(workingRefusal('Ship it', '0:2', null)).toBe('the agent on "Ship it" is still working');
    expect(workingRefusal('Ship it', '0:2', PAUSE)).toMatch(/^the agent on "Ship it" ended its turn but is paused in 0:2, waiting on 1 background task \(pnpm dev\); /);
  });

  // Every door (the sweep's move, `board review`, the key, a queued start) reaches review(), so a
  // start any of them makes is told to main there, and nothing has to poll for it.
  it('tells main of a start, whichever door made it', async () => {
    const swept = flight(12);
    const bySweep = ports(swept.entry);
    await sweepWith(bySweep.ports).run();
    expect(bySweep.log.told).toEqual(['The review of "Ship it" started on pull request #12.']);
    const asked = flight(12);
    writeBoard(asked.projectPath, intoReview(boardWithCard(12), CARD) as Board);
    const byHand = ports(asked.entry);
    await expect(reviewSweep(byHand.ports).review(CARD)).resolves.toEqual({ output: 'review started for "Ship it", pull request #12' });
    expect(byHand.log.told).toEqual(['The review of "Ship it" started on pull request #12.']);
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
    expect(log.told.at(-1)).toBe('The review of "Ship it" started on pull request #12.');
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

  it('names the pause in the refusal a person or main is answered with', async () => {
    const { entry } = flight(12);
    await expect(reviewSweep(ports(entry, { agentWorksIn: () => true, pausedOn: () => PAUSE }).ports).review(CARD))
      .resolves.toMatchObject({ refused: expect.stringContaining(`paused in 0:${entry.pane}, ${PAUSE}`) });
  });
});
