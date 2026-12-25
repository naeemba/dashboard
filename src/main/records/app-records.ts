import type { DatabaseSync } from 'node:sqlite';
import { errorDetail } from '../../shared/app/log-error';
import type { LogDraft } from '../../shared/app/log-entry';
import { failureText } from '../../shared/errors/failure';
import { eventWriter } from './events';
import { importOldFiles } from './import-files';
import { openRecords } from './open-records';
import { recordsFile } from './records-file';
import { keptState } from './state';

// The app's own records as the launch needs them, held open until the quit: the database to close, the
// events to add to and the state to read. A file it cannot open throws, and the launch stops there with
// a box naming it, before a project or a pane comes back (records-decision-3). `tell` is for what the
// person has to know.
export function appRecords(
  { userData, home, platform }: { userData: string; home: string; platform: NodeJS.Platform },
  hear: { tell(message: string): void; log(draft: LogDraft): void },
) {
  const file = recordsFile(userData, home, platform);
  const database: DatabaseSync = openRecords(file, hear.tell);
  const notRecorded = (what: string, error: unknown) => hear.log({ level: 'error', kind: 'app', message: `${what} not recorded: ${failureText(error)}`, error: errorDetail(error) });
  // 2.x's files read in, once, before anything reads the state they held (records-decision-6).
  importOldFiles(database, file, userData, { tell: hear.tell, log: (message) => hear.log({ level: 'info', kind: 'app', message }) });
  return {
    database,
    messageFailed: (error: unknown) => notRecorded('Message', error),
    recordEvent: eventWriter(database, (error) => notRecorded('Event', error)),
    kept: keptState(database, (kind, error) => notRecorded(`State (${kind})`, error)),
  };
}
