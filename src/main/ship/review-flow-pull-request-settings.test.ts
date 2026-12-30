import { describe, expect, it, vi } from 'vitest';
import { writeBoard } from '../board/board-store';
import { newColumn, type Card } from '../../shared/board/board';
import type { ReviewPorts } from './review-flow';
import { CARD, columnOfCard, flight, ports, sweepWith } from './review-flow-fixture';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

// A board that goes by the names has its reviewed cards past Review and the others before it. Here QA stands
// past it, and Ready to release before it.
function project(column: string, state: 'opened' | 'merged', over: Partial<ReviewPorts> = {}) {
  const { entry, projectPath } = flight(null);
  const card: Card = { id: CARD, title: 'Ship it', notes: '', priority: 'medium', parent: null, pullRequest: 12, comments: [{ body: `Pull request #12 ${state}: Ship it` }] };
  const moveTo = (into: string) => {
    writeBoard(projectPath, { columns: [
      newColumn('Doing', []),
      newColumn('Ready to release', [], { type: 'in progress', pullRequestMerged: true }),
      newColumn('Review', [], { type: 'in progress', pullRequestOpened: true }),
      newColumn('QA', []),
    ].map((each) => (each.name === into ? { ...each, cards: [card] } : each)) });
  };
  moveTo(column);
  const { ports: made, log } = ports(entry, over);
  return { log, moveTo, sweep: sweepWith(made), column: () => columnOfCard(projectPath) };
}

describe('the review sweep on a board with pull request settings', () => {
  it.each(['Doing', 'QA'])('leaves a card in %s alone, its worktree too, and reviews it once it is in the column for open ones', async (column) => {
    const { sweep, log, moveTo, column: now } = project(column, 'opened');
    await sweep.run();
    expect(log).toMatchObject({ started: [], removed: [] });
    expect(now()).toBe(column);
    moveTo('Review');
    await sweep.run();
    expect(log.started).toHaveLength(1);
  });

  it('runs a review asked for by hand where the card is', async () => {
    const { sweep, log, column } = project('QA', 'opened');
    await expect(sweep.review(CARD, true)).resolves.toHaveProperty('output');
    expect(log.started).toHaveLength(1);
    expect(column()).toBe('QA');
  });

  it('promises no later start for a card it does not review by itself', async () => {
    const atWork = { agentWorksIn: () => true };
    const refused = 'the agent on "Ship it" is still working';
    await expect(project('QA', 'opened', atWork).sweep.review(CARD, true)).resolves.toEqual({ refused });
    await expect(project('Review', 'opened', atWork).sweep.review(CARD, true)).resolves.toEqual({ refused, needless: true });
  });

  it('tells main of a review held by a paused agent only for a card it reviews by itself', async () => {
    const paused = { agentWorksIn: () => true, pausedOn: () => 'waiting on 1 background task' };
    for (const [column, notices] of [['QA', 0], ['Review', 1]] as const) {
      const { sweep, log } = project(column, 'opened', paused);
      await sweep.run();
      expect(log.told).toHaveLength(notices);
    }
  });

  it('clears the worktree of a merged card, though its column is not finished', async () => {
    const { sweep, log } = project('Ready to release', 'merged');
    await sweep.run();
    expect(log).toMatchObject({ started: [], removed: [expect.any(String)] });
  });

  it('keeps the worktree of a merged card moved back to work', async () => {
    const { sweep, log } = project('Doing', 'merged');
    await sweep.run();
    expect(log).toMatchObject({ started: [], removed: [] });
  });
});
