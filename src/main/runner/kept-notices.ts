import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { orMissing } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import type { Found } from '../sandbox/settings-links';

// What the runner found with no session to tell it in, kept until an app has told it: a link that was put
// back is not found again. A file for each, so the runner writes while the app reads and deletes, and
// neither can lose what the other did.

export type Notice = Pick<Found, 'title' | 'description'>;

const noticeFolder = (runnerFolder: string): string => path.join(runnerFolder, 'notices');

export function keepNotice(runnerFolder: string, notice: Notice): void {
  replaceFile(path.join(noticeFolder(runnerFolder), `${randomUUID()}.json`), JSON.stringify(notice), 0o600);
}

export function takeNotices(runnerFolder: string, tell: (notice: Notice) => void): void {
  const folder = noticeFolder(runnerFolder);
  // Not one that is still being written, which has another ending.
  for (const name of orMissing(() => readdirSync(folder))?.filter((each) => each.endsWith('.json')) ?? []) {
    const file = path.join(folder, name);
    tell(JSON.parse(readFileSync(file, 'utf8')) as Notice);
    rmSync(file);
  }
}
