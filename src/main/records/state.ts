import type { DatabaseSync } from 'node:sqlite';

// The app's own state, in the `state` table: read once at launch, and written whenever it changes. Each
// kind's shape, and what a row that does not read costs, is its own module's: what comes back is only
// known to be JSON (records-decision-5).

// Which door a kind goes through is part of what it is: one opened as a value would drop its rows.
type ValueKind = 'layout' | 'pane-queue' | 'screen-workers' | 'agent-panes' | 'agent-line' | 'snoozes' | 'worker-stops' | 'column-runs' | 'seen-instructions' | 'run-counts' | 'run-moves';
type RowsKind = 'main-conversations' | 'main-contexts' | 'session-index' | 'project-names' | 'browser-tabs' | 'git-folders';
type TextsKind = 'usage-counts';
export type StateKind = ValueKind | RowsKind | TextsKind;

export type Rows = Readonly<Record<string, unknown>>;

// A kind of many values by name. `write` takes all of them: a row that says the same is not written
// again, and one left out goes.
export type KeptRows = { read(): Record<string, unknown>; write(rows: Rows): void };
// A kind that is one value; undefined when it was never written.
export type KeptValue = { read(): unknown; write(value: unknown): void };
// Rows as text, for a kind too large to go through JSON on main's thread. `change` leaves alone the
// rows it does not name, and answers whether it was written: whoever hands it only what changed has to
// know what is there.
export type KeptTexts = { read(): [name: string, value: string][]; change(changed: readonly [name: string, value: string][], gone: readonly string[]): boolean };

export type KeptState = {
  rows(kind: RowsKind): KeptRows;
  value(kind: ValueKind): KeptValue;
  texts(kind: TextsKind): KeptTexts;
};

// Runs `work` as one transaction: all of it, or none and the error thrown.
export function inTransaction(database: DatabaseSync, work: () => void): void {
  database.exec('BEGIN IMMEDIATE');
  try {
    work();
    database.exec('COMMIT');
  } catch (error: unknown) {
    // A full disk ends the transaction by itself, and a second ROLLBACK would hide why.
    if (database.isTransaction) database.exec('ROLLBACK');
    throw error;
  }
}

// Waits until everything written so far is on the disk, and throws when it is not. A commit alone does not
// wait (records-decision-1).
export function flushRecords(database: DatabaseSync): void {
  const { busy, log, checkpointed } = database.prepare('PRAGMA wal_checkpoint(PASSIVE)').get() ?? {};
  if (busy !== 0 || log !== checkpointed) throw new Error('the records could not all be put on the disk');
}

// A write that fails is told to `failed` and dropped: what it was about goes on in this run, and the
// next launch has the row as it was before.
export function keptState(database: DatabaseSync, failed: (kind: StateKind, error: unknown) => void): KeptState {
  const select = database.prepare('SELECT name, value FROM state WHERE kind = ?');
  // Only where the value differs, so a save with nothing new in it touches no disk.
  const keep = database.prepare(`INSERT INTO state (kind, name, value) VALUES (?, ?, ?)
    ON CONFLICT (kind, name) DO UPDATE SET value = excluded.value WHERE value IS NOT excluded.value`);
  const dropOthers = database.prepare('DELETE FROM state WHERE kind = ? AND name NOT IN (SELECT value FROM json_each(?))');
  const drop = database.prepare('DELETE FROM state WHERE kind = ? AND name = ?');

  const textsOf = (kind: StateKind) => select.all(kind).map((row): [string, string] => [String(row.name), String(row.value)]);

  function write(kind: StateKind, work: () => void): boolean {
    try {
      inTransaction(database, work);
      // Lost in a power cut, the next start would believe whatever `.git` an agent left meanwhile.
      if (kind === 'git-folders') flushRecords(database);
      return true;
    } catch (error: unknown) {
      failed(kind, error);
      return false;
    }
  }

  const rows = (kind: StateKind): KeptRows => ({
    read: () => Object.fromEntries(textsOf(kind).map(([name, text]) => [name, JSON.parse(text) as unknown])),
    write: (next) => { write(kind, () => {
      for (const [name, value] of Object.entries(next)) keep.run(kind, name, JSON.stringify(value));
      dropOthers.run(kind, JSON.stringify(Object.keys(next)));
    }); },
  });

  return {
    rows,
    value: (kind) => ({ read: () => rows(kind).read()[ONE_VALUE], write: (value) => rows(kind).write({ [ONE_VALUE]: value }) }),
    texts: (kind) => ({
      read: () => textsOf(kind),
      change: (changed, gone) => write(kind, () => {
        for (const [name, text] of changed) keep.run(kind, name, text);
        for (const name of gone) drop.run(kind, name);
      }),
    }),
  };
}

// The name of the row of a kind that is one value.
export const ONE_VALUE = '';
