import { existsSync, lstatSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { inHeldFolder } from './held-folder';
import { readFolder, readPointer, statsOf } from './ordinary-file';
import type { GitFacts } from './sandbox-rules';

// What an agent can leave in a repository that acts later, in the person's own terminal: a link in the git
// folder, through which git writes to another file, and a repository in a submodule's place, whose
// settings name a command that `git status` runs (rule 1 and open point 6 of docs/research/v3-trial.md).

type GitFolders = Pick<GitFacts, 'shared' | 'own'>;

// In the place of where a link leads, which is never empty: a folder that links cannot be looked for in.
export const CANNOT_OPEN = '';

// Every link in these parts of the git folder, and each part that is one, with where it leads. None is
// followed, and what is closed to the agent is passed over.
export function linksInGit(parts: string[], closed: string[] = []): Record<string, string> {
  const found: [string, string][] = [];
  // `mayBeFolder`: true for a listed link as well: one that cannot be read is told as a folder that cannot
  // be opened.
  const look = (file: string, mayBeFolder: boolean): void => {
    if (closed.includes(file)) return;
    const target = linkTarget(file);
    if (target !== null) found.push([file, target]);
    if (target !== null || !mayBeFolder) return;
    const entries = readFolder(file);
    if (entries === null) found.push([file, CANNOT_OPEN]);
    for (const entry of entries ?? []) {
      if (entry.isDirectory() || entry.isSymbolicLink()) look(path.join(file, entry.name), true);
    }
  };
  for (const part of parts) {
    const stats = statsOf(part);
    look(part, stats === null || stats?.isDirectory() === true);
  }
  return Object.fromEntries(found);
}

// The names in each folder listed during one look, or null for one that could not be listed.
export type ListedFolders = Map<string, Set<string> | null>;

// Whether nothing is there, for sure. A path too long to ask about is refused also when nothing is there, so
// the nearest folder above that can be looked at answers. It is listed once for all that is asked of it: an
// agent can make thousands of such paths in one folder.
function isMissing(file: string, listed: ListedFolders): boolean {
  const stats = statsOf(file);
  if (stats !== null) return stats === undefined;
  const folder = path.dirname(file);
  const folderStats = statsOf(folder);
  if (folderStats === null) return isMissing(folder, listed);
  if (folderStats?.isDirectory() !== true) return true;
  let names = listed.get(folder);
  if (names === undefined) {
    const entries = readFolder(folder);
    names = entries && new Set(entries.map(({ name }) => name));
    listed.set(folder, names);
  }
  return names !== null && !names.has(path.basename(file));
}

// Whether what was found there before is gone: the link, or what kept the folder from being opened. Not
// while a folder on the way is closed: a link of the person's would be new to them once it is open again.
export function isGone(file: string, target: string, listed: ListedFolders): boolean {
  const stats = statsOf(file);
  if (stats === null) return isMissing(file, listed);
  if (target !== CANNOT_OPEN) return stats?.isSymbolicLink() !== true;
  return stats?.isDirectory() !== true || readFolder(file) !== null;
}

// Files git writes by itself, and never as a link.
const GITS_OWN_FILES = [
  'index', 'COMMIT_EDITMSG', 'MERGE_MSG', 'SQUASH_MSG', 'TAG_EDITMSG', 'NOTES_EDITMSG', 'MERGE_MODE', 'MERGE_RR', 'AUTO_MERGE',
  'MERGE_HEAD', 'ORIG_HEAD', 'FETCH_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'packed-refs.lock', 'index.lock', 'gc.log', 'gc.pid',
];

function leadsToFolder(link: string): boolean {
  try {
    return statSync(link, { throwIfNoEntry: false })?.isDirectory() ?? false;
  } catch {
    // A loop, or a place this account may not look at: nothing is known of it.
    return true;
  }
}

// Whether nobody but an agent makes such a link: it stands for a file only git writes, so all it does is
// send git's writing elsewhere. People do share `objects`, `refs`, `logs` or `packed-refs` between
// checkouts through links (git-new-workdir), so one that leads to a folder is not sure.
export function isSurelyPlanted(link: string, { shared, own }: GitFolders): boolean {
  return [own, shared].some((folder) => {
    const name = path.relative(folder, link);
    if (GITS_OWN_FILES.includes(name)) return true;
    return name.startsWith(`logs${path.sep}`) && !leadsToFolder(link);
  });
}

// Takes a planted link away, never what it leads to. False when it is not there as it was seen any more, or
// the folder it is in cannot be written.
export function removeLink(link: string, target: string): boolean {
  return inHeldFolder(path.dirname(link), (held) => {
    const place = path.join(held, path.basename(link));
    if (linkTarget(place) !== target) return false;
    try {
      unlinkSync(place);
      return true;
    } catch {
      return false;
    }
  }) ?? false;
}

// `absent`: git keeps an entry, and no repository is there. `module`: its git folder is in the project's
// own, where git puts it. `own`: a repository of its own, as `git init` makes.
export type SubmoduleState = 'absent' | 'module' | 'own';

export function submoduleState(folder: string, { shared, own }: GitFolders): SubmoduleState {
  const pointer = path.join(folder, '.git');
  let text: string;
  try {
    const stats = lstatSync(pointer, { throwIfNoEntry: false });
    if (stats === undefined) return 'absent';
    if (!stats.isFile()) return 'own';
    text = readPointer(pointer) ?? '';
  } catch {
    // Also a folder that cannot be opened: what is in it can be a repository.
    return 'own';
  }
  const place = realPlace(path.resolve(folder, /^gitdir: (.+)/.exec(text)?.[1] ?? '.'));
  return [shared, own].some((each) => place !== path.join(each, 'modules') && isInside(place, path.join(each, 'modules'))) && existsSync(place) ? 'module' : 'own';
}

// Whether the person has to hear of it. An entry with no repository runs nothing, and one that was there
// before is theirs, also once it is checked out.
export const isNewRepository = (before: SubmoduleState | undefined, now: SubmoduleState): boolean =>
  now !== 'absent' && (before === undefined || (now === 'own' && before !== 'own'));
