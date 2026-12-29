import { expect, it } from 'vitest';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { waitingCards } from './waiting-cards';

const entry = (cardId: string, pane: number | null, reviewing = false): WorktreeEntry => ({
  cardId, title: cardId, projectPath: '/work/api', branch: cardId, worktreePath: `/work/api.worktrees/${cardId}`, pane, startedAt: '', reviewing,
});

it('sorts the cards into reviewed here, asking, failing and ended, an asking review counting as reviewed', () => {
  const entries = [entry('reviewed', 1, true), entry('asks', 2), entry('works', 3), entry('no pane', null)];
  const marks = {
    pullRequests: { broken: { status: 'failed' as const, url: null }, fine: { status: 'approved' as const, url: null } },
    runs: { over: { column: 'QA', ended: 'passed' as const, reason: 'it works', since: 0 } },
  };
  expect(waitingCards(entries, new Set([1, 2]), marks)).toEqual({
    reviewing: new Set(['reviewed']), asking: new Set(['asks']), failing: new Set(['broken']), ended: new Set(['over']),
  });
});
