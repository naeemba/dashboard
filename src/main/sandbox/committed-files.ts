import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { askGit } from './git-facts';
import { digestFile, readLimit } from './ordinary-file';
import type { GitFacts } from './sandbox-rules';

// Whether what stands in a working tree is what its commit has there. Git is asked for the commit only: an
// agent can have the index say that nothing changed.

// By path from the top folder, as `<mode> <hash>`.
type Committed = Record<string, string>;
type Tree = Pick<GitFacts, 'top' | 'own'>;

// What that commit has at that path, or null when git does not say, or there is no such commit. By the git folder it had at
// the start: a `.git` in the tree can lead to another by now.
async function committedAt({ top, own }: Tree, commit: string, file: string): Promise<Committed | null> {
  const listed = await askGit([`--git-dir=${own}`, 'ls-tree', '-r', '-z', '--full-tree', commit, '--', path.relative(top, file)], top).catch(() => null);
  return listed === null ? null : Object.fromEntries(listed.split('\0').filter(Boolean).map((entry) => {
    const [mode, , hash] = entry.slice(0, entry.indexOf('\t')).split(' ');
    return [entry.slice(entry.indexOf('\t') + 1), `${mode} ${hash}`];
  }));
}

// ponytail: a file that git writes in another form than it keeps (line ends, a filter) counts as changed.
async function isAsCommitted(top: string, file: string, committed: Committed): Promise<boolean> {
  const left = new Map(Object.entries(committed));
  const limit = readLimit();
  const isSame = async (place: string): Promise<boolean> => {
    const stats = lstatSync(place, { throwIfNoEntry: false });
    if (stats === undefined) return true;
    if (stats.isDirectory()) {
      for (const name of readdirSync(place)) if (!await isSame(path.join(place, name))) return false;
      return true;
    }
    const name = path.relative(top, place);
    const [mode, hash] = left.get(name)?.split(' ') ?? [];
    if (hash === undefined || !left.delete(name)) return false;
    const isLink = stats.isSymbolicLink();
    if (mode !== (isLink ? '120000' : (stats.mode & 0o100) === 0 ? '100644' : '100755')) return false;
    // As git names a file's content, in a repository of either kind of hash.
    const algorithm = hash.length === 64 ? 'sha256' : 'sha1';
    const head = (size: number): string => `blob ${size}\0`;
    if (!isLink) return (await digestFile(place, limit, algorithm, head))?.hash === hash;
    const target = Buffer.from(readlinkSync(place));
    return createHash(algorithm).update(head(target.length)).update(target).digest('hex') === hash;
  };
  try {
    return await isSame(file) && left.size === 0;
  } catch {
    // No right to read it, or it went just now.
    return false;
  }
}

// While a merge, rebase, cherry-pick or revert is stopped at a conflict, what it brought is on the disk
// and not in HEAD yet. A revert brings what was there before its commit.
const COMMITS = ['HEAD', 'MERGE_HEAD', 'REBASE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD^'];

// What stands at that path, when it is what the commit checked out or one being applied has there.
export async function standsAsCommitted(tree: Tree, file: string): Promise<Committed | null> {
  for (const commit of COMMITS) {
    const committed = await committedAt(tree, commit, file);
    if (committed !== null && await isAsCommitted(tree.top, file, committed)) return committed;
  }
  return null;
}
