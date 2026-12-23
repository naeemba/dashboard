import { mkdirSync, readdirSync, watch } from 'node:fs';
import path from 'node:path';
import { dashboardPath } from '../app/dashboard-folder';
import { linkWriteTarget } from '../app/link-chain';
import { orMissing, readText } from '../app/missing-file';
import { replaceFile, TEMPORARY_SUFFIX } from '../app/replace-file';
import type { Refused } from '../../shared/app/bridge';
import { MANAGER_PROJECT } from '../../shared/manager/manager';
import { isPageFile, pageOrder, type PageFile } from '../../shared/pages/page-files';

// The manager's pages: ~/.dashboard/pages/*.md, the person's own config (docs/manager/README.md#pages).
export const PAGES_FOLDER = dashboardPath(MANAGER_PROJECT.path, 'pages');

// Every page in tab order. No folder is no page; any other failure is thrown, so the screen keeps
// what it shows rather than dropping every tab.
export function readPages(folder: string): PageFile[] {
  const files = orMissing(() => readdirSync(folder)) ?? [];
  return pageOrder(files.filter(isPageFile)).flatMap((file) => {
    const text = readPage(folder, file);
    return text === null ? [] : [{ file, text }];
  });
}

export const readPage = (folder: string, file: string): string | null => readText(path.join(folder, file));

// Through the link chain, so a page linked into a dotfiles repo stays a link; one it refuses is answered.
export function writePage(folder: string, file: string, text: string): Refused | undefined {
  const target = linkWriteTarget(path.join(folder, file));
  if ('refused' in target) return { refused: `${file} not written: ${target.refused}` };
  replaceFile(target.path, text);
  return undefined;
}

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
