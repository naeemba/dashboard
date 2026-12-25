import { describe, expect, it, vi } from 'vitest';
import { writeBoard } from '../board/board-store';
import { flight, inDone, ports, sweepWith } from './review-flow-fixture';
import { off } from '../../shared/testing/features-off';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

describe('reviewSweep with a feature turned off', () => {
  it('still removes a finished card\'s worktree in a project with its workers turned off', async () => {
    const { entry, projectPath } = flight(12);
    writeBoard(projectPath, inDone(12));
    const { ports: made, log } = ports(entry);
    off.add('workers');
    await sweepWith(made).run();
    expect(log.removed).toEqual([entry.worktreePath]);
    expect(log.started).toEqual([]);
  });

  it.each(['workers', 'board'] as const)('starts no review in a project with its %s turned off', async (feature) => {
    const { entry } = flight(12);
    const { ports: made, log } = ports(entry);
    off.add(feature);
    await sweepWith(made).run();
    // The worktree swapped for the review's is what a start does first.
    expect({ started: log.started, removed: log.removed }).toEqual({ started: [], removed: [] });
  });
});
