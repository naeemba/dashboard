import { expect, it } from 'vitest';
import { followStep } from '../board/pull-request-column';
import { readBoard, writeBoard } from '../board/board-store';
import { REVIEW_COLUMN, columnNamed, moveCardById, newColumn } from '../../shared/board/board';
import { reviewSweep } from './review-flow';
import { CARD, MOVED, boardWithCard, flight, ports } from './review-flow-fixture';

it('refuses a review by hand on a board with no Review column, and starts it once the card is moved as the refusal says', async () => {
  const { entry, projectPath } = flight(null);
  const pull = { number: 12, state: 'OPEN', title: 'Ship it', url: 'https://github.com/o/r/pull/12' } as const;
  const building = { columns: [newColumn('Ideas', []), newColumn('Building', boardWithCard(null).columns[0].cards), newColumn('Shipped', [], { type: 'finished' })] };
  // The pull request sweep has been by, so it will not move the card again.
  const followed = followStep(building, CARD, entry.branch, pull);
  expect(followed.column).toBeNull();
  writeBoard(projectPath, followed.board!);
  let asked = 0;
  const { ports: made, log } = ports(entry, { follow: async () => { asked += 1; return MOVED; } });
  const sweep = reviewSweep(made);
  await expect(sweep.review(CARD, true)).resolves.toEqual({
    refused: '"Ship it" cannot be reviewed: this board has no Review column; add one in .dashboard/board/column-settings.json, then move the card into Review',
  });
  expect(asked).toBe(0);

  const [ideas, inBuilding, shipped] = readBoard(projectPath).board.columns;
  const withReview = { columns: [ideas, inBuilding, newColumn(REVIEW_COLUMN, []), shipped] };
  writeBoard(projectPath, moveCardById(withReview, CARD, columnNamed(withReview, REVIEW_COLUMN))!);
  await expect(sweep.review(CARD, true)).resolves.toMatchObject({ output: expect.stringMatching(/^review started for "Ship it", pull request #12/) });
  expect(log.started).toHaveLength(1);
});
