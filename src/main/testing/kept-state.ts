import path from 'node:path';
import { afterAll } from 'vitest';
import { openRecords } from '../records/open-records';
import { keptState, type KeptState } from '../records/state';
import { temporaryFolder } from './temporary-folder';

// The app's state in a records file of its own, for a test of a store kept in it. Handed to a second
// store, it is what a restart finds. Closed after the file, before temporaryFolder removes the folder:
// Windows removes no open file.

const open: { close(): void }[] = [];

afterAll(() => {
  for (const database of open.splice(0)) database.close();
});

export function testState(): KeptState {
  const fail = (what: unknown): never => { throw what instanceof Error ? what : new Error(String(what)); };
  const database = openRecords(path.join(temporaryFolder('state-'), 'dashboard.sqlite'), fail);
  open.push(database);
  return keptState(database, (_kind, error) => fail(error));
}
