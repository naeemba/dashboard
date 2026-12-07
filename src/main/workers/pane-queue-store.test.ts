import { writeFileSync } from 'node:fs';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import type { QueueEntry } from './pane-pool';
import { parseQueue, readQueue, writeQueue } from './pane-queue-store';

const run: QueueEntry = {
  id: 'q3', dispatcherPath: '/work/api', projectPath: '/work/crm', cardId: null, after: 'b', returnTo: null, queuedAt: '2026-11-26T12:00:00.000Z',
  work: { kind: 'run', project: 'crm', prompt: 'fix it', card: null, worktree: true, folder: null, as: 'terminal', choice: NO_CHOICE },
};
const ship: QueueEntry = { ...run, id: 'q4', cardId: 'a', after: null, returnTo: { from: 'Todo', into: 'Ship' }, work: { kind: 'ship', title: 'A', choice: NO_CHOICE } };

describe('the pane queue file', () => {
  it('reads back what it wrote, in order', () => {
    const file = path.join(temporaryFolder('dashboard-queue-'), 'pane-queue.json');
    writeQueue(file, { next: 5, entries: [run, ship] });
    expect(readQueue(file)).toEqual({ next: 5, entries: [run, ship] });
  });

  // A file from before withdrawals undid moves has no returnTo.
  it('reads an entry with no returnTo as one no move queued', () => {
    const older: Partial<QueueEntry> = { ...ship };
    delete older.returnTo;
    expect(parseQueue({ next: 5, entries: [older] }).entries).toEqual([{ ...ship, returnTo: null }]);
  });

  it('is an empty queue with no file or one that does not parse', () => {
    const folder = temporaryFolder('dashboard-queue-');
    expect(readQueue(path.join(folder, 'none.json'))).toEqual({ next: 1, entries: [] });
    writeFileSync(path.join(folder, 'broken.json'), '{');
    expect(readQueue(path.join(folder, 'broken.json'))).toEqual({ next: 1, entries: [] });
  });

  it('leaves out an entry that does not read and keeps the rest', () => {
    const broken = [{ ...run, id: '' }, { ...ship, returnTo: { from: 'Todo' } }, { ...ship, work: { kind: 'ship' } }, { ...run, work: { ...run.work, as: 'window' } }, 'q9'];
    expect(parseQueue({ next: 0, entries: [...broken, ship, { ...ship, id: 'q5', work: { kind: 'review' } }] }))
      .toEqual({ next: 1, entries: [ship, { ...ship, id: 'q5', work: { kind: 'review' } }] });
  });
});
