import path from 'node:path';
import type { ChatFile } from '../../shared/app/bridge';
import { holdsSecrets } from '../drawer/drawer-files';
import { fileCandidates, firstFile } from '../nvim/file-open';
import { isInside } from '../panes/shell-directory';

// The files the paths in a Claude screen's messages name, so only a path that is a file becomes a link
// (chat-file-links.ts). Each is looked for in the folders in order: a worker's report names paths in
// that worker's worktree, the rest the session's own folder. A secret file is never offered, so a
// message naming `.env` cannot become a way to show it: the drawer's own rule (drawer-files.ts).

// Each found file comes with the folder of `folders` it is in, null for none: the viewer reads a file
// only inside the folder it is handed, so a worktree's file is opened as the worktree's.
export async function findChatFiles(
  paths: readonly string[], folders: readonly string[], home: string,
): Promise<(ChatFile | null)[]> {
  return Promise.all(paths.map(async (filePath) => {
    const file = await firstFile(fileCandidates(filePath, folders, home));
    if (file === undefined) return null;
    const folder = folders.find((each) => isInside(file, each));
    // Judged from the folder it is in, as the drawer judges a path from its root: a project under a
    // `.env.d` folder still has its files.
    if (holdsSecrets(folder === undefined ? file : path.relative(folder, file))) return null;
    return { file, folder: folder ?? null };
  }));
}
