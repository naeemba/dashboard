import { existsSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { isRecord } from '../../shared/app/is-record';
import { failureText } from '../../shared/errors/failure';
import { readText } from '../app/missing-file';
import { BROKEN_SUFFIX } from '../app/set-aside';
import { countsRows } from '../usage/usage-counts';
import { inTransaction, ONE_VALUE, type Rows, type StateKind } from './state';

// 2.x kept its state in JSON files in userData. Each is read into the records once and left as it was,
// so a 2.x app opened afterwards still has its state from that day (records-decision-6).

// `rows` is the file's state as rows, or null for JSON that is not the file 2.x wrote. What is inside a
// row is not looked at: whoever reads it checks it, as 2.x did when it read the file.
type OldFile = { name: string; kind: StateKind; holds: string; rows(stored: unknown): Rows | null };

const oneValue = (holds: (stored: unknown) => boolean) => (stored: unknown): Rows | null => (holds(stored) ? { [ONE_VALUE]: stored } : null);

const byName = (stored: unknown): Rows | null => (isRecord(stored) ? stored : null);

const OLD_FILES: readonly OldFile[] = [
  { name: 'session.json', kind: 'layout', holds: 'the open projects and their layout', rows: oneValue((stored) => isRecord(stored) && Array.isArray(stored.pages)) },
  { name: 'pane-queue.json', kind: 'pane-queue', holds: 'the starts waiting in the queue', rows: oneValue((stored) => isRecord(stored) && Array.isArray(stored.entries)) },
  { name: 'chat-sessions.json', kind: 'main-conversations', holds: 'the conversation each project was in', rows: byName },
  { name: 'main-contexts.json', kind: 'main-contexts', holds: 'how full each conversation was', rows: byName },
  { name: 'screen-workers.json', kind: 'screen-workers', holds: 'the workers on a Claude screen', rows: oneValue(Array.isArray) },
  { name: 'session-index.json', kind: 'session-index', holds: 'the list of past sessions', rows: byName },
  { name: 'project-names.json', kind: 'project-names', holds: 'the name each project\'s sessions go by', rows: byName },
  { name: 'browser-tabs.json', kind: 'browser-tabs', holds: 'the browser\'s open tabs', rows: byName },
  { name: 'usage-counts.json', kind: 'usage-counts', holds: 'the token counts, which are being counted again', rows: countsRows },
];

// What became of a file: `skipped` is one not looked at, since the records were damaged and replaced.
type Outcome = 'imported' | 'missing' | 'damaged' | 'skipped';
type Read = { file: OldFile; outcome: Outcome; rows: Rows };

function readOldFile(userData: string, file: OldFile): Read {
  try {
    const text = readText(path.join(userData, file.name));
    if (text === null) return { file, outcome: 'missing', rows: {} };
    const rows = file.rows(JSON.parse(text));
    if (rows !== null) return { file, outcome: 'imported', rows };
  } catch {
    // Not JSON, or not readable: it costs its own part, as in 2.x, and never the launch.
  }
  return { file, outcome: 'damaged', rows: {} };
}

// Every one of OLD_FILES not read in yet, read in one transaction with the note that it was. Called
// before anything reads the state. `tell` hears the damaged and the skipped ones and `log` what came
// over. A write that fails throws, and stops the launch as records that cannot be opened do; nothing of
// it is kept, so the next launch starts it again.
export function importOldFiles(
  database: DatabaseSync, recordsFile: string, userData: string,
  hear: { tell(message: string): void; log(message: string): void },
): void {
  const done = new Set(database.prepare('SELECT name FROM imported_files').all().map((row) => row.name));
  const pending = OLD_FILES.filter((file) => !done.has(file.name));
  if (pending.length === 0) return;
  // Records that replaced damaged ones: the files can be as old as the first import, and a queue from
  // then would start work that was finished long ago. Or they were never read in, which nothing here can
  // tell, so the person is told they were not. Only while nothing has been read in: the
  // damaged file stays there for good, and a file a later version adds to the list is still to be read.
  const replaced = done.size === 0 && existsSync(`${recordsFile}${BROKEN_SUFFIX}`);
  const read = pending.map((file): Read => (replaced ? { file, outcome: 'skipped', rows: {} } : readOldFile(userData, file)));
  const time = new Date().toISOString();
  try {
    const keep = database.prepare('INSERT INTO state (kind, name, value) VALUES (?, ?, ?)');
    const note = database.prepare('INSERT INTO imported_files (name, time, outcome) VALUES (?, ?, ?)');
    inTransaction(database, () => {
      for (const { file, outcome, rows } of read) {
        for (const [name, value] of Object.entries(rows)) keep.run(file.kind, name, JSON.stringify(value));
        note.run(file.name, time, outcome);
      }
    });
  } catch (error: unknown) {
    throw new Error(`Dashboard cannot bring your open projects and queue into its records, ${recordsFile}: ${failureText(error)}. Nothing was changed, and the next start tries again.`, { cause: error });
  }
  const names = (outcome: Outcome) => read.filter((each) => each.outcome === outcome).map(({ file }) => file.name).join(', ');
  // In one message, since the bar holds one at launch.
  const damaged = read.filter((each) => each.outcome === 'damaged').map(({ file }) => `${file.holds} (${file.name})`);
  if (damaged.length > 0) hear.tell(`Could not be read, so not brought over from the last version: ${damaged.join('; ')}. The files are as they were in ${userData}.`);
  // Says the records were damaged too: it takes the place of openRecords' own message on the bar.
  const skipped = read.filter(({ file, outcome }) => outcome === 'skipped' && existsSync(path.join(userData, file.name))).map(({ file }) => file.name);
  // The bar cuts a long line off, so where the damaged file is comes before the names, and the folders are
  // left to the log.
  if (skipped.length > 0) {
    hear.tell(`Your records were damaged and new ones started, without your projects and queue. The damaged file is beside ${path.basename(recordsFile)}, ending in ${BROKEN_SUFFIX}. Not read in: ${skipped.join(', ')}.`);
    hear.log(`Not read in, since 2.x's files can be long out of date: ${skipped.join(', ')}, in ${userData}. The damaged records are beside ${recordsFile}, ending in ${BROKEN_SUFFIX}.`);
  }
  if (names('imported') !== '') hear.log(`Brought over from ${userData}: ${names('imported')}. Not there: ${names('missing') || 'none'}.`);
}
