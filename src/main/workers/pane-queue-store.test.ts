import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { describe, expect, it } from 'vitest';
import { testState } from '../testing/kept-state';
import type { QueueEntry } from './pane-pool';
import { parseQueue } from './pane-queue-store';

const run: QueueEntry = {
  id: 'q3', dispatcherPath: '/work/api', projectPath: '/work/crm', cardId: null, after: 'b', returnTo: null, queuedAt: '2026-11-26T12:00:00.000Z',
  work: { kind: 'run', project: 'crm', prompt: 'fix it', card: null, worktree: true, folder: null, as: 'terminal', choice: NO_CHOICE },
};
const ship: QueueEntry = { ...run, id: 'q4', cardId: 'a', after: null, returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'ship', title: 'A', choice: NO_CHOICE } };

describe('the saved pane queue', () => {
  it('reads back what it wrote, in order', () => {
    const kept = testState().value('pane-queue');
    kept.write({ next: 5, entries: [run, ship] });
    expect(parseQueue(kept.read())).toEqual({ next: 5, entries: [run, ship] });
  });

  // A queue from before withdrawals undid moves has no returnTo.
  it('reads an entry with no returnTo as one no move queued', () => {
    const older: Partial<QueueEntry> = { ...ship };
    delete older.returnTo;
    expect(parseQueue({ next: 5, entries: [older] }).entries).toEqual([{ ...ship, returnTo: null }]);
  });

  it('is an empty queue when none was saved', () => {
    expect(parseQueue(testState().value('pane-queue').read())).toEqual({ next: 1, entries: [] });
  });

  it('leaves out an entry that does not read and keeps the rest', () => {
    const broken = [{ ...run, id: '' }, { ...ship, returnTo: { from: 'Todo' } }, { ...ship, work: { kind: 'ship' } }, { ...run, work: { ...run.work, as: 'window' } }, 'q9'];
    expect(parseQueue({ next: 0, entries: [...broken, ship, { ...ship, id: 'q5', work: { kind: 'review' } }] }))
      .toEqual({ next: 1, entries: [ship, { ...ship, id: 'q5', work: { kind: 'review' } }] });
    // Kept, or the review the person asked for would be held back after a restart as the app's own.
    const byHand = (value: unknown) => parseQueue({ next: 0, entries: [{ ...ship, work: { kind: 'review', byHand: value } }] }).entries.map(({ work }) => work);
    expect([byHand(true), byHand('yes')]).toEqual([[{ kind: 'review', byHand: true }], [{ kind: 'review' }]]);
  });
});
