// The PreToolUse hook that keeps a worker off the tooling every Claude session on the machine shares
// (workflow-decision-16): ~/.claude, and the folders the links directly in it point into (a dotfiles
// repository's rules and skills, the review loop's checkout), reached through the link or by their own
// path. A change there reaches every project's sessions the moment it is written: a worker that edited
// the review loop for a minute had every loop starting anywhere run its edit. The worker is told to
// ask its main instead. Its own project's memory folder stays writable, and every read goes through.
//
// It runs inside `board guard --worker` (guard-program.ts), the entry only a worker's settings name
// (board-guard.ts), so a main session and a Claude of your own are not refused.
// ponytail: it reads the command's text. A redirect (`>`, `>>`, `&>`), `tee`, `sed -i`/`perl -i`, and
// the paths of rm, rmdir, mv, touch, mkdir, chmod, chown, truncate, unlink and shred, and the last path
// of cp, install, ln and rsync, are read, also behind a `cd` or inside `sh -c '…'`; `~`, `$HOME` and
// `$PWD` are the only expansions read. A script that writes (`python -c "open(…, 'w')"`, `node -e`),
// `dd of=`, a `git` run in one of those folders and any other variable are out of reach: matching
// those means running them, and this is a guard rail.

import path from 'node:path';
import { FILE_FIELDS, hookRefusal, invocation, partsWithFolders, resolveWord, shellBody, textField } from './hook-answer';
import { isInside } from '../panes/shell-directory';

// What the guard reads of the disk, passed in so a test can stand in for it.
export type ToolingDisk = {
  home: string;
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
// a digit made a dash, under ~/.claude/projects.
const memoryFolder = (claude: string, folder: string) => path.join(claude, 'projects', folder.replace(/[^a-zA-Z0-9]/g, '-'), 'memory');

// Whether writing `file`, an absolute path, changes the shared tooling: it, or where it really is, is
// in ~/.claude or a folder a link there points into, and not in the session's own memory folder.
export function changesSharedTooling(file: string, disk: ToolingDisk): boolean {
  const claude = path.join(disk.home, '.claude');
  const roots = [claude, disk.realPath(claude), ...disk.linkTargets(claude)];
  const candidates = [file, disk.realPath(file)].filter((candidate) => roots.some((root) => isInside(candidate, root)));
  if (candidates.length === 0) return false;
  const memories = disk.ownFolders().map((folder) => memoryFolder(claude, folder)).flatMap((memory) => [memory, disk.realPath(memory)]);
  return candidates.some((candidate) => !memories.some((memory) => isInside(candidate, memory)));
}

// A redirect's target: `>`, `>>`, `&>`, `2>`, `>|`, never a `>&2` into another descriptor.
const REDIRECT = /(?<![<>])\d*>>?\|?\s*(?!&)("[^"]*"|'[^']*'|[^\s;|&<>()]+)/g;
// The verbs that change every path they are given: removed, moved away, made, changed in place.
const CHANGES_EACH = 'rm|rmdir|mv|touch|mkdir|chmod|chown|truncate|tee|unlink|shred';
// The verbs that write only their last path, copying the others into it.
const WRITES_LAST = 'cp|install|ln|rsync';
const IN_PLACE = 'sed|perl';

const unquoted = (word: string) => word.replace(/^(["'])(.*)\1$/, '$2');

// The words of one simple command that name a file it writes, as written.
function writtenWords(part: string): string[] {
  const redirected = [...part.matchAll(REDIRECT)].map((match) => unquoted(match[1]));
  const bare = part.replace(REDIRECT, '');
  const operands = (words: readonly string[]) => words.filter((word) => !word.startsWith('-'));
  const each = invocation(bare, CHANGES_EACH);
  const last = invocation(bare, WRITES_LAST);
  const inPlace = invocation(bare, IN_PLACE);
  const edited = inPlace?.words.some((word) => /^-\w*i|^--in-place/.test(word)) ? operands(inPlace.words) : [];
  return [...redirected, ...operands(each?.words ?? []), ...operands(last?.words ?? []).slice(-1), ...edited];
}

// Every file `command` writes, as an absolute path from where each of its simple commands runs.
export function shellWrites(command: string, cwd: string): string[] {
  return partsWithFolders(command, cwd).flatMap(({ part, folder }) => {
    const body = shellBody(part);
    if (body !== null) return shellWrites(body, folder);
    return writtenWords(part).filter((word) => word !== '').map((word) => resolveWord(word, folder));
  });
}

// Whether the call writes the shared tooling: a file tool's file, or a file a shell command writes.
export function writesSharedTooling(toolName: string, toolInput: unknown, cwd: string, disk: ToolingDisk): boolean {
  if (Object.hasOwn(FILE_FIELDS, toolName)) {
    const file = textField(toolInput, FILE_FIELDS[toolName]);
    return file !== '' && changesSharedTooling(path.resolve(cwd, file), disk);
  }
  if (toolName !== 'Bash') return false;
  return shellWrites(textField(toolInput, 'command'), cwd).some((file) => changesSharedTooling(file, disk));
}

// The hook's answer, as `board guard` prints it on stdout; undefined lets the call through.
export function sharedToolingGuard(toolName: string, toolInput: unknown, cwd: string, disk: ToolingDisk) {
  return writesSharedTooling(toolName, toolInput, cwd, disk) ? hookRefusal(REASON) : undefined;
}
