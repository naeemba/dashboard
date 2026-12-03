import { describe, expect, it } from 'vitest';
import { writeBoard } from '../board/board-store';
import type { Board } from '../../shared/board/board';
import { callsOf, codeOf } from '../testing/source-files';
import { intoReview } from './review';
import type { Ended } from './pull-request-ended';
import { CARD, boardWithCard, columnOfCard, commentsOnCard, flight, ports, sweepWith } from './review-flow-fixture';

function inReview(ended: Ended | null) {
  const { entry, projectPath } = flight(12);
  writeBoard(projectPath, intoReview(boardWithCard(12), CARD) as Board);
  const asked: number[] = [];
  const made = ports(entry, { pullRequestEnded: async (_path, pullRequest) => { asked.push(pullRequest); return ended; } });
  return { entry, projectPath, asked, sweep: sweepWith(made.ports), log: made.log };
}

describe('a review start on a pull request that has ended', () => {
  it.each<Ended>(['merged', 'closed'])('starts nothing from the sweep for a %s one, and asks once', async (ended) => {
    const { projectPath, asked, sweep, log } = inReview(ended);
    await sweep.run();
    await sweep.run();
    expect(asked).toEqual([12]);
    expect(log.removed).toEqual([]);
    expect(log.started).toEqual([]);
    expect(columnOfCard(projectPath)).toBe('Review');
    expect(commentsOnCard(projectPath)).toEqual([]);
  });

  it('refuses a start by hand and says why', async () => {
    const { sweep, log } = inReview('merged');
    expect(await sweep.review(CARD)).toEqual({ refused: '"Ship it": pull request #12 is merged; there is nothing to review' });
    expect(log.started).toEqual([]);
  });

  it('starts the review when the pull request is open or the forge cannot say', async () => {
    const { sweep, log } = inReview(null);
    await sweep.run();
    expect(log.started).toHaveLength(1);
  });

  // Every door (the sweep's move, `board review`, the MCP tool, a key) reaches review-flow.ts's
  // `review` through the pane pool; the review's pane is started only in startSwapped, which only
  // `review` calls, after it asks the forge. A new start anywhere else fails here.
  it('starts the review pane only in the swap that follows the check', () => {
    expect(callsOf('.startReview(')).toEqual({ 'src/main/ship/review-flow.ts': 1 });
    expect(callsOf('startSwapped(')).toEqual({ 'src/main/ship/review-flow.ts': 2 });
    const code = codeOf('src/main/ship/review-flow.ts');
    expect(code.indexOf('ports.pullRequestEnded(')).toBeGreaterThan(-1);
    expect(code.indexOf('ports.pullRequestEnded(')).toBeLessThan(code.indexOf('startSwapped(ports, entry'));
  });
});
