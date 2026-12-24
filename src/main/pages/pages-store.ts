import { readdirSync } from 'node:fs';
import path from 'node:path';
import { dashboardPath } from '../app/dashboard-folder';
import { linkWriteTarget } from '../app/link-chain';
import { orMissing, readText } from '../app/missing-file';
import { replaceFile, TEMPORARY_SUFFIX } from '../app/replace-file';
import { watchFolder } from '../app/watch-folder';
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

// Tells `changed` of a write in the folder, the agent's and a tick's alike.
export function watchPages(changed: () => void): void {
  watchFolder(PAGES_FOLDER, (name) => !name?.endsWith(TEMPORARY_SUFFIX), changed);
}
