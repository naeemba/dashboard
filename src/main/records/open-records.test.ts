import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { copyAsKilled } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { openRecords } from './open-records';
import { LAYOUT_STEPS } from './layout-steps';

const ONE = 'CREATE TABLE cards (id TEXT) STRICT;';
const TWO = 'ALTER TABLE cards ADD COLUMN title TEXT;';
const FAILS = 'CREATE TABLE half (id TEXT) STRICT; INSERT INTO nowhere VALUES (1);';

const newFile = () => path.join(temporaryFolder('records-'), 'inside', 'dashboard.sqlite');
const silent = (message: string) => { throw new Error(`nothing to tell, but was told: ${message}`); };

// What a file holds, read by a connection of its own once the app's is closed.
function holds(file: string, sql: string): unknown[] {
  const database = new DatabaseSync(file);
  try {
    return database.prepare(sql).all().map((row) => ({ ...row }));
  } finally {
    database.close();
  }
}

// A file at the layout of `steps` with one card in it, closed.
function written(steps: readonly string[], file = newFile()): string {
  const database = openRecords(file, silent, steps);
  database.exec("INSERT INTO cards (id) VALUES ('a')");
  database.close();
  return file;
}

const layoutOf = (file: string) => holds(file, 'PRAGMA user_version')[0];
// The files beside it that hold something: a look leaves SQLite's index of the log (-shm) and an empty log.
const beside = (file: string) => readdirSync(path.dirname(file)).sort()
  .filter((name) => !name.endsWith('-shm') && !(name.endsWith('-wal') && statSync(path.join(path.dirname(file), name)).size === 0));

describe('openRecords', () => {
  it('makes a new file, its folder with it, at the newest layout and with no copy', () => {
    const file = newFile();
    openRecords(file, silent, [ONE, TWO]).close();
    expect(layoutOf(file)).toEqual({ user_version: 2 });
    expect(beside(file)).toEqual(['dashboard.sqlite']);
  });

  posixModesOnly('keeps the file and its copies to this user', () => {
    const file = written([ONE]);
    openRecords(file, silent, [ONE, TWO]).close();
    for (const name of beside(file)) expect(statSync(path.join(path.dirname(file), name)).mode & 0o777).toBe(0o600);
  });

  it('opens a file at the newest layout as it is', () => {
    const file = written([ONE]);
    openRecords(file, silent, [ONE]).close();
    expect(holds(file, 'SELECT id FROM cards')).toEqual([{ id: 'a' }]);
    expect(beside(file)).toEqual(['dashboard.sqlite']);
  });

  it('saves without waiting for the disk', () => {
    const database = openRecords(newFile(), silent, [ONE]);
    // 1 is NORMAL: https://sqlite.org/pragma.html#pragma_synchronous
    expect(database.prepare('PRAGMA synchronous').get()).toEqual({ synchronous: 1 });
    database.close();
  });

  it('runs only the steps a file has not had, and keeps a copy from before', () => {
    const file = written([ONE]);
    openRecords(file, silent, [ONE, TWO]).close();
    expect(holds(file, 'SELECT id, title FROM cards')).toEqual([{ id: 'a', title: null }]);
    expect(layoutOf(file)).toEqual({ user_version: 2 });
    expect(beside(file)).toEqual(['dashboard.sqlite', 'dashboard.sqlite.layout-1']);
    expect(layoutOf(`${file}.layout-1`)).toEqual({ user_version: 1 });
    expect(holds(`${file}.layout-1`, 'SELECT * FROM cards')).toEqual([{ id: 'a' }]);
  });

  it('keeps the newest copies and drops the older ones, counted as numbers', () => {
    const steps = [ONE, ...Array.from({ length: 11 }, (_, index) => `CREATE TABLE extra_${index} (id TEXT) STRICT;`)];
    const file = newFile();
    for (let layout = 1; layout <= steps.length; layout += 1) openRecords(file, silent, steps.slice(0, layout)).close();
    expect(beside(file)).toEqual(['dashboard.sqlite', 'dashboard.sqlite.layout-10', 'dashboard.sqlite.layout-11', 'dashboard.sqlite.layout-9']);
  });

  it('keeps the copy it just made, beside copies from a newer app', () => {
    const steps = [ONE, TWO, 'CREATE TABLE extra (id TEXT) STRICT;'];
    const file = written(steps.slice(0, 2));
    for (const layout of [5, 6, 7]) writeFileSync(`${file}.layout-${layout}`, 'newer');
    openRecords(file, silent, steps).close();
    expect(beside(file)).toEqual(['dashboard.sqlite', 'dashboard.sqlite.layout-2', 'dashboard.sqlite.layout-6', 'dashboard.sqlite.layout-7']);
  });

  it('leaves the old file whole when a step fails, the steps before it undone too', () => {
    const file = written([ONE]);
    expect(() => openRecords(file, silent, [ONE, TWO, FAILS])).toThrow(/cannot open its records.*dashboard\.sqlite.*nowhere.*left as it was/s);
    expect(layoutOf(file)).toEqual({ user_version: 1 });
    expect(holds(file, 'SELECT * FROM cards')).toEqual([{ id: 'a' }]);
    expect(holds(file, "SELECT name FROM sqlite_schema WHERE type = 'table'")).toEqual([{ name: 'cards' }]);
    // The build that fixes the step carries on from there.
    openRecords(file, silent, [ONE, TWO]).close();
    expect(layoutOf(file)).toEqual({ user_version: 2 });
  });

  it('writes one copy however many launches a failing step stops', () => {
    const file = written([ONE]);
    for (let launch = 0; launch < 5; launch += 1) expect(() => openRecords(file, silent, [ONE, FAILS])).toThrow();
    expect(beside(file)).toEqual(['dashboard.sqlite', 'dashboard.sqlite.layout-1']);
  });

  it('refuses a file from a newer app and leaves its bytes alone', () => {
    const file = written([ONE, TWO]);
    const before = readFileSync(file);
    expect(() => openRecords(file, silent, [ONE])).toThrow(/a newer Dashboard wrote them \(layout 2, this version knows up to 1\)/);
    expect(readFileSync(file)).toEqual(before);
    expect(beside(file)).toEqual(['dashboard.sqlite']);
  });

  it('leaves alone what a newer app that crashed had not yet put in the file', () => {
    const { file, database } = crashed([ONE, TWO]);
    const before = [readFileSync(file), readFileSync(`${file}-wal`)];
    expect(() => openRecords(file, silent, [ONE])).toThrow(/a newer Dashboard/);
    expect([readFileSync(file), readFileSync(`${file}-wal`)]).toEqual(before);
    database.close();
  });

  it('brings back what a crash left beside the file', () => {
    const { file, database } = crashed([ONE]);
    openRecords(file, silent, [ONE]).close();
    expect(holds(file, 'SELECT id FROM cards')).toEqual([{ id: 'late' }]);
    database.close();
  });

  it('opens a file whose first launch crashed on its way to the write-ahead log', () => {
    const file = path.join(temporaryFolder('records-'), 'dashboard.sqlite');
    const source = path.join(temporaryFolder('records-'), 'source.sqlite');
    // A transaction that has spilled into the file with its undo journal beside it, copied mid-way.
    const database = new DatabaseSync(source);
    database.exec(`${ONE} INSERT INTO cards VALUES ('a'); PRAGMA user_version = 1; PRAGMA cache_size = 1; BEGIN;`);
    for (let index = 0; index < 2000; index += 1) database.exec(`INSERT INTO cards VALUES ('${'x'.repeat(200)}')`);
    copyFileSync(source, file);
    copyFileSync(`${source}-journal`, `${file}-journal`);
    database.exec('ROLLBACK');
    database.close();
    openRecords(file, silent, [ONE]).close();
    expect(holds(file, 'SELECT id FROM cards')).toEqual([{ id: 'a' }]);
  });

  it.each([
    ['not a database', () => Buffer.from('not a database at all '.repeat(50))],
    ['cut short', (whole: Buffer) => whole.subarray(0, 5000)],
    ['overwritten in the middle', (whole: Buffer) => Buffer.from(whole).fill(255, 4096 * 2, 4096 * 3)],
  ])('puts a file that is %s aside, says so, and starts a new one', (_name, damage) => {
    const file = newFile();
    const full = openRecords(file, silent, [ONE]);
    full.exec(`INSERT INTO cards VALUES ${Array.from({ length: 200 }, () => `('${'x'.repeat(200)}')`).join(', ')}`);
    full.close();
    const damaged = damage(readFileSync(file));
    writeFileSync(file, damaged);
    const told: string[] = [];
    openRecords(file, (message) => told.push(message), [ONE]).close();
    expect(readFileSync(`${file}.broken`)).toEqual(damaged);
    expect(told).toHaveLength(1);
    expect(told[0]).toContain(`${file}.broken`);
    expect(holds(file, 'SELECT * FROM cards')).toEqual([]);
  });

  it('puts the log beside a damaged file aside with it, never into the new file, and keeps every damaged one', () => {
    const { file, database } = crashed([ONE]);
    writeFileSync(file, 'damaged');
    openRecords(file, () => undefined, [ONE]).close();
    expect(holds(file, 'SELECT * FROM cards')).toEqual([]);
    expect(existsSync(`${file}.broken-wal`)).toBe(true);
    writeFileSync(file, 'damaged again');
    openRecords(file, () => undefined, [ONE]).close();
    expect(readFileSync(`${file}.broken`, 'utf8')).toBe('damaged');
    expect(readFileSync(`${file}.2.broken`, 'utf8')).toBe('damaged again');
    database.close();
  });

  it('keeps the log a launch that died part way had already put aside', () => {
    const { file, database } = crashed([ONE]);
    const log = readFileSync(`${file}-wal`);
    renameSync(`${file}-wal`, `${file}.broken-wal`);
    // The header stays whole, so the look opens it as a file on a log and makes a new one.
    writeFileSync(file, readFileSync(file).fill(255, 4096));
    openRecords(file, () => undefined, [ONE]).close();
    expect(existsSync(`${file}.broken`)).toBe(true);
    expect(readFileSync(`${file}.broken-wal`)).toEqual(log);
    database.close();
  });

  it('says where the damaged file is when the new one cannot be made', () => {
    const file = newFile();
    openRecords(file, silent, [ONE]).close();
    writeFileSync(file, 'damaged');
    const open = () => openRecords(file, () => undefined, [FAILS]);
    expect(open).toThrow(`The damaged file is kept at ${file}.broken.`);
    expect(readFileSync(`${file}.broken`, 'utf8')).toBe('damaged');
  });

  it('is the only one with the file open, and says so to a second', () => {
    const file = newFile();
    const database = openRecords(file, silent, [ONE]);
    expect(() => openRecords(file, silent, [ONE])).toThrow(/database is locked/);
    expect(beside(file).some((name) => name.includes('broken'))).toBe(false);
    database.close();
  });
});

// A file whose app died with its last write still in the log beside it: copied from under a live
// connection, which is what a kill leaves. The connection is the caller's to close.
function crashed(steps: readonly string[]): { file: string; database: DatabaseSync } {
  const source = path.join(temporaryFolder('records-'), 'source.sqlite');
  const database = new DatabaseSync(source);
  database.exec(`PRAGMA journal_mode = WAL; ${steps.join('')} PRAGMA user_version = ${steps.length}; PRAGMA wal_checkpoint(TRUNCATE); INSERT INTO cards (id) VALUES ('late');`);
  return { file: copyAsKilled(source), database };
}

// A step that has shipped has run on people's files and never runs there again, so an edit to it
// reaches nobody but new installs (records-rule-1). Add a step instead, and its line here.
describe('LAYOUT_STEPS', () => {
  it('gives a file that has the messages the agents\' tables too, and a new file both', () => {
    const tables = (file: string) => holds(file, "SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('messages', 'agent_sessions', 'agent_events') ORDER BY name").map((row) => (row as { name: string }).name);
    const atMessages = LAYOUT_STEPS.findIndex((step) => step.includes('CREATE TABLE messages')) + 1;
    const old = newFile();
    const database = openRecords(old, silent, LAYOUT_STEPS.slice(0, atMessages));
    database.exec("INSERT INTO messages (key, time, receiver_project, receiver_place, text, urgency, state) VALUES ('k', 't', '/work', 0, 'hello', 'wakes', 'written')");
    database.close();
    expect(tables(old)).toEqual(['messages']);
    for (const file of [old, newFile()]) {
      openRecords(file, silent).close();
      expect(tables(file)).toEqual(['agent_events', 'agent_sessions', 'messages']);
      expect(layoutOf(file)).toEqual({ user_version: LAYOUT_STEPS.length });
    }
    expect(holds(old, 'SELECT text FROM messages')).toEqual([{ text: 'hello' }]);
  });

  it('are only ever added to', () => {
    expect(LAYOUT_STEPS).toMatchInlineSnapshot(`
      [
        "CREATE TABLE events (
          id INTEGER PRIMARY KEY,
          time TEXT NOT NULL,
          kind TEXT NOT NULL,
          project TEXT,
          card TEXT,
          detail TEXT NOT NULL
        ) STRICT;
        CREATE TRIGGER events_never_changed BEFORE UPDATE ON events
          BEGIN SELECT RAISE(ABORT, 'events are only added to'); END;
        CREATE TRIGGER events_never_removed BEFORE DELETE ON events
          BEGIN SELECT RAISE(ABORT, 'events are only added to'); END;",
        "CREATE TABLE state (
          kind TEXT NOT NULL,
          name TEXT NOT NULL,
          value TEXT NOT NULL CHECK (json_valid(value)),
          PRIMARY KEY (kind, name)
        ) STRICT;
        CREATE TABLE imported_files (
          name TEXT PRIMARY KEY,
          time TEXT NOT NULL,
          outcome TEXT NOT NULL
        ) STRICT;",
        "CREATE TABLE messages (
          id INTEGER PRIMARY KEY,
          key TEXT NOT NULL UNIQUE,
          time TEXT NOT NULL,
          sender_project TEXT,
          sender_place INTEGER,
          receiver_project TEXT NOT NULL,
          receiver_place INTEGER NOT NULL,
          text TEXT NOT NULL,
          urgency TEXT NOT NULL CHECK (urgency IN ('wakes', 'waits')),
          state TEXT NOT NULL CHECK (state IN ('written', 'handed', 'delivered', 'dropped')),
          carrier TEXT,
          repeated INTEGER NOT NULL DEFAULT 0,
          counted INTEGER NOT NULL DEFAULT 0
        ) STRICT;
        CREATE INDEX messages_by_receiver ON messages (receiver_project, receiver_place, state);
        CREATE INDEX messages_by_carrier ON messages (carrier);
        CREATE INDEX messages_counted ON messages (id) WHERE counted = 1;
        INSERT INTO messages (key, time, receiver_project, receiver_place, text, urgency, state)
          SELECT lower(hex(randomblob(16))), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), state.name, 0, held.value, 'waits', 'written'
          FROM state, json_each(state.value) AS held
          WHERE state.kind = 'held-notices' AND held.type = 'text'
          ORDER BY state.name, held.key;
        DELETE FROM state WHERE kind = 'held-notices';",
        "CREATE TABLE agent_sessions (
          id TEXT PRIMARY KEY,
          agent TEXT NOT NULL,
          agent_session TEXT,
          project TEXT NOT NULL,
          role TEXT NOT NULL,
          folder TEXT NOT NULL,
          level TEXT NOT NULL,
          model TEXT,
          effort TEXT,
          switches TEXT NOT NULL CHECK (json_valid(switches)),
          state TEXT NOT NULL,
          reason TEXT,
          protection TEXT CHECK (json_valid(protection)),
          copied INTEGER NOT NULL
        ) STRICT;
        CREATE TABLE agent_events (
          session TEXT NOT NULL REFERENCES agent_sessions (id),
          number INTEGER NOT NULL,
          time TEXT NOT NULL,
          event TEXT NOT NULL CHECK (json_valid(event)),
          PRIMARY KEY (session, number)
        ) STRICT, WITHOUT ROWID;",
        "CREATE INDEX agent_prompts ON agent_events (session, number)
          WHERE event ->> '$.record.kind' = 'message' AND event ->> '$.record.who' = 'person';",
        "ALTER TABLE messages ADD COLUMN from_sandbox INTEGER NOT NULL DEFAULT 0;",
        "ALTER TABLE messages ADD COLUMN receiver_session TEXT;",
      ]
    `);
  });
});
