import type { ChatFile } from '../../shared/app/bridge';
import { fileCandidates, firstFile } from '../nvim/file-open';

// The files the paths in a Claude screen's messages name, so only a path that is a file becomes a link
// (chat-file-links.ts). Each is looked for in the folders in order: a worker's report names paths in
// that worker's worktree, the rest the session's own folder. A `.env` links like any file: the viewer
// opens every file (drawer-decision-8).
export async function findChatFiles(
  paths: readonly string[], folders: readonly string[], home: string,
): Promise<(ChatFile | null)[]> {
  return Promise.all(paths.map(async (filePath) => {
    const file = await firstFile(fileCandidates(filePath, folders, home));
    return file === undefined ? null : { file };
  }));
}
