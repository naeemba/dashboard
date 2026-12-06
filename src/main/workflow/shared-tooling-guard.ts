// The PreToolUse hook that keeps a worker off the tooling every Claude session on the machine shares
// (workflow-decision-16): ~/.claude, and the folders the links directly in it point into (a dotfiles
// repository's rules and skills, the review loop's checkout), reached through the link or by their own
// path. A change there reaches every project's sessions the moment it is written: a worker that edited
// the review loop for a minute had every loop starting anywhere run its edit. The worker is told to
// ask its main instead. Its own project's memory folder stays writable, and every read goes through.
//
// It runs inside `board guard --worker` (guard-program.ts), the entry only a worker's settings name
// (board-guard.ts), so a main session and a Claude of your own are not refused.
// ponytail: it reads the command's text. A redirect (`>`, `>>`, `&>`, `>|`) outside quotes, `tee`,
// `sed -i`/`perl -i`, the paths of rm, rmdir, mv, touch, mkdir, chmod, chown, truncate, unlink,
// shred and the Windows removals, moves and writers (Remove-Item, rd, del, Move-Item, ren,
// Set-Content, Out-File, New-Item, md…), the `-t` folder or last path of cp, install, ln and rsync,
// and the destination of Copy-Item, copy, xcopy and robocopy are read, also behind a `cd`,
// `time`, `stdbuf` or `xargs`, in a `find`'s `-exec` or `-delete`, or inside `sh -c '…'` or a heredoc
// fed to `sh`, `bash`, `zsh` or `dash`, and any other heredoc's
// body is not; `~`, `$HOME`, the Windows home folder (`$USERPROFILE`, `$env:USERPROFILE`,
// `${env:USERPROFILE}`, `%USERPROFILE%`) and `$PWD` are the only expansions read. A script that writes
// (`python -c "open(…, 'w')"`, `node -e`), `dd of=`, a write inside a quoted `$( … )`, a `git` run
// in one of those folders and any other variable are out of reach:
// matching those means running them, and this is a guard rail.

import path from 'node:path';
import { FILE_FIELDS, hookRefusal, shellWrites, textField } from './hook-answer';
import { isInside } from '../panes/shell-directory';

// What the guard reads of the disk, passed in so a test can stand in for it.
export type ToolingDisk = {
  // Claude Code's folder, ~/.claude unless CLAUDE_CONFIG_DIR names another (claudeFolder).
  claude: string;
  // Where `file` really is, links followed, a part not there yet kept as written.
  realPath: (file: string) => string;
  // The real paths the links directly in `folder` point at.
  linkTargets: (folder: string) => readonly string[];
  // The folders the session's memory may be kept under: its start folder and the other worktrees of
  // its repository, the main checkout's included, which is the one Claude Code names it for.
  ownFolders: () => readonly string[];
};

const REASON = 'That path is tooling every Claude session on this machine shares (~/.claude, or a repository '
  + 'its links point into): a change there reaches every project\'s sessions the moment it is written. A '
  + 'worker does not change it. Say in your report to your main what you need changed there and why.';

// The folder Claude Code keeps a project's memory in: its path with every character but a letter or
// a digit made a dash, under `projects`, ~/.claude/projects or where it really is.
const memoryFolder = (projects: string, folder: string) => path.join(projects, folder.replace(/[^a-zA-Z0-9]/g, '-'), 'memory');

// Whether writing any of `files`, absolute paths, changes the shared tooling: one, or where it really
// is, is in ~/.claude or a folder a link there points into, and not in the session's own memory folder.
function changesSharedTooling(files: readonly string[], disk: ToolingDisk): boolean {
  if (files.length === 0) return false;
  const { claude } = disk;
  const roots = [claude, disk.realPath(claude), ...disk.linkTargets(claude)];
  const candidates = files.flatMap((file) => [file, disk.realPath(file)]).filter((candidate) => roots.some((root) => isInside(candidate, root)));
  if (candidates.length === 0) return false;
  // Named under the folder and under where it really is, never through a link of its own: a memory
  // folder made a link into the shared tooling is not let through. Under where ~/.claude/projects
  // really is counts too, for one kept in a dotfiles repository: only that folder may be a link, so a
  // memory folder linked to another `…/projects/<dashed>/memory` is still refused.
  const named = path.join(claude, 'projects');
  const projects = [named, path.join(roots[1], 'projects'), disk.realPath(named)];
  const memories = disk.ownFolders().flatMap((folder) => projects.map((each) => memoryFolder(each, folder)));
  return candidates.some((candidate) => !memories.some((memory) => isInside(candidate, memory)));
}

// Whether the call writes the shared tooling: a file tool's file, or a file a shell command writes.
export function writesSharedTooling(toolName: string, toolInput: unknown, cwd: string, disk: ToolingDisk): boolean {
  if (Object.hasOwn(FILE_FIELDS, toolName)) {
    const file = textField(toolInput, FILE_FIELDS[toolName]);
    return file !== '' && changesSharedTooling([path.resolve(cwd, file)], disk);
  }
  if (toolName !== 'Bash') return false;
  return changesSharedTooling(shellWrites(textField(toolInput, 'command'), cwd), disk);
}

// The hook's answer, as `board guard` prints it on stdout; undefined lets the call through.
export function sharedToolingGuard(toolName: string, toolInput: unknown, cwd: string, disk: ToolingDisk) {
  return writesSharedTooling(toolName, toolInput, cwd, disk) ? hookRefusal(REASON) : undefined;
}
