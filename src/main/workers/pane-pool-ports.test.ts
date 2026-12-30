import { mkdirSync, writeFileSync } from 'node:fs';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { testState } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { boardFolderPath } from '../board/board-store';
import { defaultSettings } from '../../shared/settings/settings';
import type { QueueEntry } from './pane-pool';
import { budgetInForce, poolPorts } from './pane-pool-ports';
import { off } from '../../shared/testing/features-off';

const ship: QueueEntry = {
  id: 'q4', dispatcherPath: '/work/api', projectPath: '/work/crm', cardId: 'a', after: null, returnTo: { from: 'Todo', into: 'Ship' },
  queuedAt: '2026-11-26T12:00:00.000Z', work: { kind: 'ship', title: 'A', choice: NO_CHOICE },
};

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));
vi.mock('../usage/weekly-usage-file', async (original) => ({ ...await original<typeof import('../usage/weekly-usage-file')>(), WEEKLY_USAGE_FILE: '/no/such/file' }));

describe('poolPorts', () => {
  let cardsTold = 0;
  const cards = { queueChanged: () => { cardsTold += 1; }, beginCard: async () => ({ output: '' }), move: async () => ({ output: '' }), gone: () => undefined, runHeld: () => null, look: () => undefined, personTyped: () => undefined };
  it('keeps the queue for the next launch and reads the cap and the budget off the live settings', () => {
    const kept = testState().value('pane-queue');
    let settings = defaultSettings(false);
    let told = 0;
    const ports = poolPorts(kept, '', () => settings, cards, () => { told += 1; }, () => undefined, () => undefined);
    expect(ports.saved).toEqual({ next: 1, entries: [] });
    ports.save({ next: 2, entries: [ship] });
    expect(poolPorts(kept, '', () => settings, cards, () => undefined, () => undefined, () => undefined).saved).toEqual({ next: 2, entries: [ship] });
    expect(told).toBe(1);
    expect(cardsTold).toBe(1);
    expect(ports.cap()).toEqual({ project: 4, total: 8 });
    expect(ports.budget()).toBeNull();
    settings = { ...settings, workers: { ...settings.workers, cap: null, totalCap: 6 } };
    expect(ports.cap()).toEqual({ project: null, total: 6 });
  });

  it('holds nothing for a budget while usage is turned off', () => {
    const over = { ...defaultSettings(false), budget: { limit: 'cap' as const, weeklyCap: 1, dailyShare: null } };
    const ports = poolPorts(testState().value('pane-queue'), '', () => over, cards, () => undefined, () => undefined, () => undefined);
    expect(ports.budget()).not.toBeNull();
    off.add('usage');
    expect(ports.budget()).toBeNull();
    // The manager's line draws no cap either.
    expect(budgetInForce(over)).toEqual({ limit: 'none', weeklyCap: 1, dailyShare: null });
  });

  // The board skips a card file that does not parse, and the drain would then drop that card's start.
  it('reads no board for the drain while a card file does not parse, and the board for the rest', () => {
    const heard: string[] = [];
    const project = temporaryFolder('dashboard-board-');
    const cardsFolder = path.join(boardFolderPath(project), 'cards');
    mkdirSync(cardsFolder, { recursive: true });
    writeFileSync(path.join(cardsFolder, 'a.json'), '{ half saved');
    const ports = poolPorts(testState().value('pane-queue'), '', () => defaultSettings(false), cards, () => undefined, () => undefined, (projectPath) => heard.push(projectPath));
    expect(ports.board(project)).not.toBeNull();
    expect(ports.drainBoard(project)).toBeNull();
    // The one board read, for a column renamed in it.
    expect(heard).toEqual([project]);
  });
});
