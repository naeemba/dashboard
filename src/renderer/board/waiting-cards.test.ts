import { expect, it } from 'vitest';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { waitingCards } from './waiting-cards';

const entry = (cardId: string, pane: number | null): WorktreeEntry => ({
  cardId, title: cardId, projectPath: '/work/api', branch: cardId, worktreePath: `/work/api.worktrees/${cardId}`, pane, startedAt: '',
});

it('sorts the cards into asking, failing and ended', () => {
  const entries = [entry('asks', 2), entry('works', 3), entry('no pane', null)];
  const marks = {
    pullRequests: { broken: { status: 'failed' as const, url: null }, fine: { status: 'approved' as const, url: null } },
    runs: { over: { column: 'QA', ended: 'passed' as const, reason: 'it works', since: 0 } },
  };
  expect(waitingCards(entries, new Set([2]), marks)).toEqual({
    asking: new Set(['asks']), failing: new Set(['broken']), ended: new Set(['over']),
  });
});
