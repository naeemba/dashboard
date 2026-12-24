import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { failureText } from '../../shared/errors/failure';
import { testState } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { openRecords } from './open-records';
import { inTransaction, keptState } from './state';

const refuse = (message: string) => { throw new Error(message); };
const opened = (file = path.join(temporaryFolder('state-'), 'dashboard.sqlite')) => ({ file, database: openRecords(file, refuse) });
const stateOf = (database: DatabaseSync) => keptState(database, (_kind, error) => { throw error; });

// The records as a kill leaves them: copied from under the app that has them open, the log beside them.
function killed(file: string): DatabaseSync {
  const copy = path.join(temporaryFolder('state-'), 'dashboard.sqlite');
  copyFileSync(file, copy);
  if (existsSync(`${file}-wal`)) copyFileSync(`${file}-wal`, `${copy}-wal`);
  return openRecords(copy, refuse);
}

describe('keptState', () => {
  it('reads back one value, and undefined for one never written', () => {
    const queue = testState().value('pane-queue');
    expect(queue.read()).toBeUndefined();
    queue.write({ next: 2, entries: [] });
    expect(queue.read()).toEqual({ next: 2, entries: [] });
  });

  it('keeps the rows of a kind as the last write had them, apart from every other kind', () => {
    const state = testState();
    state.rows('project-names').write({ '/api': 'api' });
    const conversations = state.rows('main-conversations');
    conversations.write({ '/api': 'one', '/web': 'two' });
    conversations.write({ '/api': 'three' });
    expect(conversations.read()).toEqual({ '/api': 'three' });
    expect(state.rows('project-names').read()).toEqual({ '/api': 'api' });
  });

  it('changes only the rows it is handed as text', () => {
    const counts = testState().texts('usage-counts');
    counts.change([['/a', '1'], ['/b', '2'], ['/c', '3']], []);
    counts.change([['/b', '4']], ['/a']);
    expect(counts.read()).toEqual([['/b', '4'], ['/c', '3']]);
  });

  it('writes nothing to disk for a save that says what is there', () => {
    const { database } = opened();
    const layout = stateOf(database).value('layout');
    layout.write({ pages: [] });
    const changes = () => database.prepare('SELECT total_changes() AS changes').get()?.changes;
    const before = changes();
    layout.write({ pages: [] });
    expect(changes()).toBe(before);
    database.close();
  });

  // A full disk: the app goes on, and the next launch has what the last good write said.
  it('tells of a write that fails and keeps what was there, every row of it', () => {
    const { database } = opened();
    const failures: unknown[] = [];
    const names = keptState(database, (kind, error) => failures.push([kind, failureText(error)])).rows('project-names');
    names.write({ '/api': 'api' });
    database.exec("CREATE TRIGGER full BEFORE INSERT ON state WHEN NEW.name = '/web' BEGIN SELECT RAISE(ABORT, 'disk is full'); END");
    names.write({ '/api': 'changed', '/web': 'web' });
    expect(failures).toEqual([['project-names', expect.stringContaining('disk is full')]]);
    expect(names.read()).toEqual({ '/api': 'api' });
    names.write({ '/api': 'later' });
    expect(names.read()).toEqual({ '/api': 'later' });
    database.close();
  });

  it('has the last write after the app is killed before it closes', () => {
    const { file, database } = opened();
    stateOf(database).value('layout').write({ pages: ['kept'] });
    const after = killed(file);
    expect(stateOf(after).value('layout').read()).toEqual({ pages: ['kept'] });
    after.close();
    database.close();
  });

  it('has the state from before a write the app was killed in the middle of', () => {
    const { file, database } = opened();
    stateOf(database).value('layout').write({ pages: ['before'] });
    let after: DatabaseSync | undefined;
    inTransaction(database, () => {
      database.exec("UPDATE state SET value = '{\"pages\":[\"half\"]}'");
      after = killed(file);
    });
    expect(after && stateOf(after).value('layout').read()).toEqual({ pages: ['before'] });
    after?.close();
    database.close();
  });
});
