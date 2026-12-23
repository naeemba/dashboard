import { mkdirSync, readdirSync, watch } from 'node:fs';
import path from 'node:path';
import { dashboardPath } from '../app/dashboard-folder';
import { orMissing, readText } from '../app/missing-file';
import { replaceFile, TEMPORARY_SUFFIX } from '../app/replace-file';
import { MANAGER_PROJECT } from '../../shared/manager/manager';
import { isPageFile, pageOrder, type PageFile } from '../../shared/pages/page-files';

// The manager's pages: ~/.dashboard/pages/*.md, the person's own config (docs/manager/README.md#pages).
export const PAGES_FOLDER = dashboardPath(MANAGER_PROJECT.path, 'pages');

// Every page in tab order. No folder is no page; any other failure is thrown, so the screen keeps
// what it shows rather than dropping every tab.
export function readPages(): PageFile[] {
  const files = orMissing(() => readdirSync(PAGES_FOLDER)) ?? [];
  return pageOrder(files.filter(isPageFile)).flatMap((file) => {
    const text = readPage(file);
    return text === null ? [] : [{ file, text }];
  });
}

export const readPage = (file: string): string | null => readText(path.join(PAGES_FOLDER, file));

export const writePage = (file: string, text: string): void => replaceFile(path.join(PAGES_FOLDER, file), text);

// How long a burst of events waits: an editor's save is a few, an agent's write one or two.
const SETTLE_MS = 50;

// Tells `changed` once a burst of writes in the folder settles, the agent's and a tick's alike. The
// folder is made first: fs.watch refuses one that is not there, and an empty folder costs nothing. A
// watch that fails later (the folder deleted) stops, as the friction log's does, rather than throwing.
export function watchPages(changed: () => void): void {
  mkdirSync(PAGES_FOLDER, { recursive: true });
  let timer: NodeJS.Timeout | undefined;
  watch(PAGES_FOLDER, (_event, name) => {
    if (name?.endsWith(TEMPORARY_SUFFIX)) return;
    clearTimeout(timer);
    timer = setTimeout(changed, SETTLE_MS);
  }).on('error', () => undefined);
}
