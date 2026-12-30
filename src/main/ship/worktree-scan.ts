import { existsSync } from 'node:fs';
import path from 'node:path';
import { git } from '../app/git';
import { isDirectory } from '../app/projects';
import { realPath } from '../app/real-path';
import { runFile } from '../app/run-file';
import {
  diskUsageBytes, distinctWorktrees, parseWorktreeList, type GitWorktree, type ScannedWorktree, type WorktreeRecord,
} from '../../shared/ship/git-worktrees';
import { WORK_STATUS, workChanges } from './ship';
import { createWorktreeSizes } from './worktree-sizes';

// The manager's scan: every worktree git knows of in each project, the ones a ship made and every other
// one, with whether each is dirty and its size. Main-process spawning, so it sits outside main.ts but
// carries no decision of its own — parsing and matching are git-worktrees.ts's, when to measure a size
// is worktree-sizes.ts's.

// Whether a worktree has uncommitted changes, or git could not answer for it. workChanges is the
// predicate worktree:remove asks (removalChanges), so a row and the removal it offers agree on what is in the way. A
// worktree git cannot read comes back unreadable rather than clean: silence is not no changes.
export async function worktreeState(worktreePath: string): Promise<{ dirty: boolean; unreadable: boolean }> {
  try {
    return { dirty: workChanges(await git([...WORK_STATUS], worktreePath)).length > 0, unreadable: false };
  } catch {
    return { dirty: false, unreadable: true };
  }
}

// du exits non-zero over a single unreadable file but still prints the total, so the output is read
// off the failure as well. When to measure and which answer to keep is worktree-sizes.ts's.
const sizes = createWorktreeSizes({
  now: Date.now,
  // Not commandOutput: that gives up after two seconds, and a folder with node_modules in it takes longer.
  measure: (worktreePath) => runFile('du', ['-sk', worktreePath])
    .then(({ stdout }) => stdout, (error: { stdout?: string }) => error.stdout ?? '')
    .then(diskUsageBytes),
});

export const forgetSize = sizes.forget;

// Every worktree git lists for a project, the repository's main checkout (git's first block) left out
// unless `parse` keeps it: that is the project's own checkout only when the project was opened there.
// A project git cannot list answers with nothing rather than failing: the scan below and
// `pane run --in` (run-folder.ts) both ask.
export async function listWorktrees(projectPath: string, parse = parseWorktreeList): Promise<GitWorktree[]> {
  try {
    return parse(await git(['worktree', 'list', '--porcelain'], projectPath), projectPath);
  } catch {
    return [];
  }
}

// Whether git has to be asked for a project's worktrees. A repository keeps each one it made under
// `.git/worktrees` and removes that folder with the last, so without it there is none to list. A `.git`
// that is no folder, or none at all, is a worktree or a folder inside a repository: git knows. One that
// cannot be read is git's to fail on, for that project alone.
export function mayHaveWorktrees(projectPath: string): boolean {
  const gitFolder = path.join(projectPath, '.git');
  try {
    return !isDirectory(gitFolder) || existsSync(path.join(gitFolder, 'worktrees'));
  } catch {
    return true;
  }
}

// `records` are the app's own, so a worktree git lists is answered under the path and project its
// record names.
export async function scanWorktrees(
  projectPaths: readonly string[], records: readonly WorktreeRecord[],
): Promise<ScannedWorktree[]> {
  const listed = await Promise.all(projectPaths.filter(mayHaveWorktrees).map((projectPath) => listWorktrees(projectPath)));
  const byRealPath = new Map(records.map((record) => [realPath(record.worktreePath), record]));
  const openFolders = new Set(projectPaths.map(realPath));
  return Promise.all(distinctWorktrees(listed.flat(), byRealPath, openFolders).map(async (worktree) => (
    { ...worktree, ...await worktreeState(worktree.worktreePath), bytes: sizes.sizeOf(worktree.worktreePath) }
  )));
}
