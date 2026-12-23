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
export function readPages(folder = PAGES_FOLDER): PageFile[] {
  const files = orMissing(() => readdirSync(folder)) ?? [];
  return pageOrder(files.filter(isPageFile)).flatMap((file) => {
    const text = readText(path.join(folder, file));
    return text === null ? [] : [{ file, text }];
  });
}

export function readPage(file: string, folder = PAGES_FOLDER): string | null {
  return readText(path.join(folder, file));
}

export function writePage(file: string, text: string, folder = PAGES_FOLDER): void {
  replaceFile(path.join(folder, file), text);
}

// How long a burst of events waits: an editor's save is a few, an agent's write one or two.
const SETTLE_MS = 50;

// Tells `changed` once a burst of writes in the folder settles, the agent's and a tick's alike. The
// folder is made first: fs.watch refuses one that is not there, and an empty folder costs nothing.
export function watchPages(changed: () => void, folder = PAGES_FOLDER): void {
  mkdirSync(folder, { recursive: true });
  let timer: NodeJS.Timeout | undefined;
  watch(folder, (_event, name) => {
    if (name?.endsWith(TEMPORARY_SUFFIX)) return;
    clearTimeout(timer);
    timer = setTimeout(changed, SETTLE_MS);
  });
}
