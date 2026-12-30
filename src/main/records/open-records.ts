import { closeSync, existsSync, mkdirSync, openSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { failureText } from '../../shared/errors/failure';
import { TEMPORARY_SUFFIX } from '../app/replace-file';
import { setAsidePath } from '../app/set-aside';
import { LAYOUT_STEPS } from './layout-steps';

// The app's own records: one SQLite file, opened at launch and held until the quit (docs/records). It
// is opened once and by the app alone: the lock is held for the whole run, so a second process is
// refused rather than left to write beside it, and a command asks the app instead.

// The copies kept from before a layout change: the one just made, and the newest layouts of the rest.
const COPIES_KEPT = 3;

// What SQLite keeps beside a file: the log a crash leaves its last writes in, and the undo journal of a
// file not yet on that log. Either belongs to its own file only, and one left beside a new file under
// the old name would be written into it.
const COMPANIONS = ['-wal', '-shm', '-journal'];

// SQLITE_CORRUPT and SQLITE_NOTADB, the low byte of an error's code: https://sqlite.org/rescode.html.
const DAMAGE_CODES = [11, 26];

// How long to wait for a file another process holds, before saying it is locked. The launch waits on it.
const LOCK_WAIT_MS = 2000;

// The database, at the newest layout. A damaged file is put aside, a new one started, and `tell` hears
// where the old one went. Anything else in the way throws with a message for a person, which says where
// the file is now: main lets it stop the launch (records-decision-3).
export function openRecords(file: string, tell: (message: string) => void, steps: readonly string[] = LAYOUT_STEPS): DatabaseSync {
  let aside: string | undefined;
  try {
    mkdirSync(path.dirname(file), { recursive: true });
    makePrivate(file);
    let layout = readLayout(file, steps.length);
    if (layout === 'damaged') {
      aside = putAside(file);
      tell(`The app's own records were damaged. They are kept at ${aside}, and new ones were started.`);
      makePrivate(file);
      layout = 0;
    }
    if (layout > steps.length) {
      throw new Error(`a newer Dashboard wrote them (layout ${layout}, this version knows up to ${steps.length}), so open that version or a newer one`);
    }
    return openAtNewest(file, layout, steps);
  } catch (error: unknown) {
    // What `tell` heard is held for a bar this launch never draws, so the box has to say it.
    const kept = aside === undefined ? 'The file was left as it was.' : `The damaged file is kept at ${aside}.`;
    throw new Error(`Dashboard cannot open its records, ${file}: ${failureText(error)}. ${kept}`, { cause: error });
  }
}

// An empty file is a database with nothing in it, and SQLite gives its companions the file's mode. Made
// here because SQLite would make it readable by everyone on the machine.
function makePrivate(file: string): void {
  closeSync(openSync(file, 'a', 0o600));
}

// The layout the file is at, 0 for a new one. Read-only, so a newer app's file is not touched by the
// look: a connection that can write folds the log a crash left into the file as it closes. An undo
// journal is the exception, since it has to be put back before anything reads and only a writer can;
// a file has one only until its first launch has moved it onto the log.
// ponytail: quick_check reads the whole file at each launch, 51 ms for 100 MB; check in the background
// if the records grow to gigabytes.
function readLayout(file: string, newest: number): number | 'damaged' {
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(file, { readOnly: !existsSync(`${file}-journal`), timeout: LOCK_WAIT_MS });
    const layout = Number(database.prepare('PRAGMA user_version').get()?.user_version);
    // A newer file is refused whatever it holds, so nothing in it is judged by rules it may not follow.
    if (layout > newest) return layout;
    return database.prepare('PRAGMA quick_check(1)').get()?.quick_check === 'ok' ? layout : 'damaged';
  } catch (error: unknown) {
    if (DAMAGE_CODES.includes(Number((error as { errcode?: number }).errcode) & 0xff)) return 'damaged';
    throw error;
  } finally {
    database?.close();
  }
}

function putAside(file: string): string {
  const aside = setAsidePath(file);
  for (const suffix of COMPANIONS) {
    if (!existsSync(file + suffix)) continue;
    // An empty one is what the look at a damaged file made, and would replace the real log where a
    // launch before this one died after moving it.
    if (statSync(file + suffix).size === 0) rmSync(file + suffix);
    else renameSync(file + suffix, aside + suffix);
  }
  // Last: stopped part way, the next launch still finds a damaged file and moves the rest.
  renameSync(file, aside);
  return aside;
}

function openAtNewest(file: string, layout: number, steps: readonly string[]): DatabaseSync {
  const database = new DatabaseSync(file, { timeout: LOCK_WAIT_MS });
  try {
    // NORMAL: a commit does not wait for the disk on main's thread, and a power cut can lose the last
    // records but damages nothing (records-decision-1).
    database.exec('PRAGMA locking_mode = EXCLUSIVE; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    if (layout < steps.length) {
      if (layout > 0) keepCopy(database, file, layout);
      database.exec(`BEGIN IMMEDIATE; ${steps.slice(layout).join('\n')} PRAGMA user_version = ${steps.length}; COMMIT;`);
    }
    return database;
  } catch (error: unknown) {
    // Closing takes back a transaction that did not reach its end.
    database.close();
    throw error;
  }
}

// One copy per layout, so a step that fails at every launch writes over its own copy and never pushes an
// older one out. VACUUM INTO, not a file copy: the last writes may still be in the log. Under a
// temporary name until it is whole.
function keepCopy(database: DatabaseSync, file: string, layout: number): void {
  const prefix = `${file}.layout-`;
  const copy = `${prefix}${layout}`;
  const temporary = `${copy}${TEMPORARY_SUFFIX}`;
  rmSync(temporary, { force: true });
  makePrivate(temporary);
  database.prepare('VACUUM INTO ?').run(temporary);
  renameSync(temporary, copy);
  const named = path.basename(prefix);
  const layouts = readdirSync(path.dirname(file))
    .filter((name) => name.startsWith(named))
    .map((name) => Number(name.slice(named.length)))
    // Not the one just made: beside copies from a newer app it would be the oldest, and go.
    .filter((kept) => Number.isInteger(kept) && kept !== layout)
    .sort((one, other) => other - one);
  for (const old of layouts.slice(COPIES_KEPT - 1)) rmSync(`${prefix}${old}`);
}
