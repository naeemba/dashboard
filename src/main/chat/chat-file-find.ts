import path from 'node:path';
import { fileCandidates, firstFile } from '../nvim/file-open';

// The files the paths in a Claude screen's messages name, so only a path that is a file becomes a link
// (chat-file-links.ts). Each is looked for in the folders in order: a worker's report names paths in
// that worker's worktree, the rest the session's own folder. A secret file is never offered, so a
// message naming `.env` cannot become a way to show it.

// `.env`, `.env.local` and the like, and any file whose name says it holds credentials.
export function isSecretFile(file: string): boolean {
  const name = path.basename(file);
  return name.startsWith('.env') || /credential/i.test(name);
}

export async function findChatFiles(
  paths: readonly string[], folders: readonly (string | undefined)[], home: string,
): Promise<(string | null)[]> {
  return Promise.all(paths.map(async (filePath) => {
    const file = await firstFile(fileCandidates(filePath, folders, home));
    return file === undefined || isSecretFile(file) ? null : file;
  }));
}
