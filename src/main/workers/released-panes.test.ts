import { describe, expect, it } from 'vitest';
import { releasedPanes } from './released-panes';

describe('releasedPanes', () => {
  it('names who asked for a release, and the app for a worker let go of any other way', async () => {
    const ledger = releasedPanes();
    await ledger.askedBy('2:1', 'main-api', async () => { ledger.letGo('2:1', 'api-terminal-2', 'Done.', 0); });
    ledger.letGo('2:2', 'api-terminal-3', undefined, 0);
    expect(ledger.report('2:1')).toContain('by main-api; api-terminal-2\'s last message:\n\nDone.');
    expect(ledger.report('2:2')).toContain('by the app; api-terminal-3\'s last message:\n\nIt had not ended a turn.');
    expect(ledger.report('2:3')).toBeUndefined();
  });

  it('keeps only the last worker let go of in a pane', () => {
    const ledger = releasedPanes();
    ledger.letGo('2:1', 'api-terminal-2', 'First.', 0);
    ledger.letGo('2:1', 'api-terminal-2', 'Second.', 0);
    expect(ledger.report('2:1')).toContain('last message:\n\nSecond.');
    expect(ledger.report('2:1')).not.toContain('First.');
  });

  it('names the app for the next worker let go of in a pane whose release is still running', async () => {
    const ledger = releasedPanes();
    await ledger.askedBy('2:1', 'main-api', async () => {
      ledger.letGo('2:1', 'api-terminal-2', 'First.', 0);
      ledger.leftPane('2:1');
      ledger.letGo('2:1', 'api-terminal-2', 'Second.', 0);
    });
    expect(ledger.report('2:1')).toContain('by the app; api-terminal-2\'s last message:\n\nSecond.');
  });

  it('names who asked for the next release in a pane when the one before it ends first', async () => {
    const ledger = releasedPanes();
    const scopesStopped = Promise.withResolvers<void>();
    const first = ledger.askedBy('2:1', 'main-api', async () => {
      ledger.letGo('2:1', 'api-terminal-2', 'First.', 0);
      ledger.leftPane('2:1');
      await scopesStopped.promise;
    });
    await ledger.askedBy('2:1', 'main-web', async () => {
      scopesStopped.resolve();
      await first;
      ledger.letGo('2:1', 'api-terminal-2', 'Second.', 0);
    });
    expect(ledger.report('2:1')).toContain('by main-web; api-terminal-2\'s last message:\n\nSecond.');
  });
});
