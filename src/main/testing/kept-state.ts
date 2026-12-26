import { copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { afterAll } from 'vitest';
import { openRecords } from '../records/open-records';
import { keptState, type KeptState, type KeptValue } from '../records/state';
import { temporaryFolder } from './temporary-folder';

// The app's state in a records file of its own, for a test of a store kept in it. Handed to a second
// store, it is what a restart finds. Closed after the file, before temporaryFolder removes the folder:
// Windows removes no open file.

const open: { close(): void }[] = [];

afterAll(() => {
  for (const database of open.splice(0)) database.close();
});

const fail = (what: unknown): never => { throw what instanceof Error ? what : new Error(String(what)); };

// A records file of its own, or the one a restart finds (copyAsKilled).
export function testRecords(file = path.join(temporaryFolder('state-'), 'dashboard.sqlite')) {
  const database = openRecords(file, fail);
  open.push(database);
  return { file, database };
}

export function testState(): KeptState {
  return keptState(testRecords().database, (_kind, error) => fail(error));
}

// The records as a kill leaves them, in a folder of their own: copied from under the connection that
// has them open, the log beside them. Answers the copy's path.
export function copyAsKilled(file: string): string {
  const copy = path.join(temporaryFolder('killed-'), 'dashboard.sqlite');
  copyFileSync(file, copy);
  if (existsSync(`${file}-wal`)) copyFileSync(`${file}-wal`, `${copy}-wal`);
  return copy;
}

// A kept value in memory. Handed to a second store, it is what a restart finds.
export function keptInMemory(): KeptValue {
  let value: unknown;
  return { read: () => value, write: (next) => { value = JSON.parse(JSON.stringify(next)); } };
}
