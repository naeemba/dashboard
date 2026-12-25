import { existsSync, lstatSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { orMissing } from '../app/missing-file';
import { linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { readOrdinaryFile } from './hook-files';
import type { GitFacts } from './sandbox-rules';

// What an agent can leave in a repository that acts later, in the person's own terminal: a link in the git
// folder, through which git writes to another file, and a repository in a submodule's place, whose
// settings name a command that `git status` runs (rule 1 and open point 6 of docs/research/v3-trial.md).

type GitFolders = Pick<GitFacts, 'shared' | 'own'>;

// In the main checkout: closed to every agent, or looked at by the agents of each worktree.
const NOT_MAINS = ['hooks', 'info', 'worktrees'];
const OF_A_WORKTREE = ['objects', 'refs', 'logs', 'reftable', 'lfs'];

// Every link in the parts of the git folder an agent there may write, with where it leads. None is followed.
export function linksInGit({ shared, own }: GitFolders, { whole }: { whole: boolean }): Record<string, string> {
  const found: [string, string][] = [];
  const look = (file: string): void => {
    const target = linkTarget(file);
    if (target !== null) found.push([file, target]);
  };
  const walk = (folder: string, but: string[] = []): void => {
    // Git deletes folders of its own while this reads.
    for (const entry of orMissing(() => readdirSync(folder, { withFileTypes: true })) ?? []) {
      if (but.includes(entry.name)) continue;
      const file = path.join(folder, entry.name);
      if (entry.isSymbolicLink()) look(file);
      else if (entry.isDirectory()) walk(file);
    }
  };
  if (whole || own === shared) walk(shared, whole ? [] : NOT_MAINS);
  else {
    for (const part of OF_A_WORKTREE.map((name) => path.join(shared, name))) {
      if (lstatSync(part, { throwIfNoEntry: false })?.isSymbolicLink()) look(part);
      else walk(part);
    }
    walk(own);
  }
  return Object.fromEntries(found);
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

// Takes a planted link away, never what it leads to. False when it is not there as it was seen any more.
export function removeLink(link: string, target: string): boolean {
  if (linkTarget(link) !== target || realPlace(path.dirname(link)) !== path.dirname(link)) return false;
  unlinkSync(link);
  return true;
}

// `absent`: git keeps an entry, and no repository is there. `module`: its git folder is in the project's
// own, where git puts it. `own`: a repository of its own, as `git init` makes.
export type SubmoduleState = 'absent' | 'module' | 'own';

export function submoduleState(folder: string, { shared, own }: GitFolders): SubmoduleState {
  const pointer = path.join(folder, '.git');
  const stats = lstatSync(pointer, { throwIfNoEntry: false });
  if (stats === undefined) return 'absent';
  if (!stats.isFile()) return 'own';
  let text: string;
  try {
    text = readOrdinaryFile(pointer)?.toString() ?? '';
  } catch {
    return 'own';
  }
  const place = realPlace(path.resolve(folder, /^gitdir: (.+)/.exec(text)?.[1] ?? '.'));
  return [shared, own].some((each) => place !== path.join(each, 'modules') && isInside(place, path.join(each, 'modules'))) && existsSync(place) ? 'module' : 'own';
}

// Whether the person has to hear of it. An entry with no repository runs nothing, and one that was there
// before is theirs, also once it is checked out.
export const isNewRepository = (before: SubmoduleState | undefined, now: SubmoduleState): boolean =>
  now !== 'absent' && (before === undefined || (now === 'own' && before !== 'own'));
