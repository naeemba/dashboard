import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { channels } from './channels';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { registerWhatsNew } from './whats-new-store';
import { temporaryFolder } from '../testing/temporary-folder';

function store(history = false) {
  const userData = temporaryFolder('whats-new-store-');
  const table = channels();
  registerWhatsNew(table, userData, history);
  const record = (commit: string) => table.invoke(LOCAL_SCREEN, 'whats-new:record', [{ newest: { commit, time: '2026-11-06T12:00:00Z' } }]);
  const shownFor = (commit: string) => ({ newest: { commit, time: '2026-11-06T12:00:00Z' } });
  return { userData, record, shownFor };
}

describe('whats-new:record', () => {
  it('answers no record and no history on a fresh folder, then the build it was handed', async () => {
    const { record, shownFor } = store();
    expect(await record('one')).toEqual({ shown: null, history: false });
    expect(await record('two')).toEqual({ shown: shownFor('one'), history: false });
  });

  it('says a copy with a saved layout has history', async () => {
    const { record } = store(true);
    expect(await record('one')).toEqual({ shown: null, history: true });
  });

  it('reads a record that does not parse as none, and writes over it', async () => {
    const { userData, record, shownFor } = store();
    writeFileSync(path.join(userData, 'whats-new.json'), '{ not json');
    expect(await record('one')).toEqual({ shown: null, history: false });
    expect(await record('two')).toEqual({ shown: shownFor('one'), history: false });
  });
});
