import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { askGit } from './git-facts';
import { readOrdinaryFile } from './hook-files';
import type { GitFacts } from './sandbox-rules';

// Whether what stands in a working tree is what its commit has there. Git is asked for the commit only: an
// agent can have the index say that nothing changed.

// By path from the top folder, as `<mode> <hash>`.
type Committed = Record<string, string>;

// What the commit checked out has at that path, or null when git does not say. By the git folder it had at
// the start: a `.git` in the tree can lead to another by now.
export async function committedAt({ top, own }: Pick<GitFacts, 'top' | 'own'>, file: string): Promise<Committed | null> {
  const listed = await askGit([`--git-dir=${own}`, 'ls-tree', '-r', '-z', '--full-tree', 'HEAD', '--', path.relative(top, file)], top).catch(() => null);
  return listed === null ? null : Object.fromEntries(listed.split('\0').filter(Boolean).map((entry) => {
    const [mode, , hash] = entry.slice(0, entry.indexOf('\t')).split(' ');
    return [entry.slice(entry.indexOf('\t') + 1), `${mode} ${hash}`];
  }));
}

// ponytail: a file that git writes in another form than it keeps (line ends, a filter) counts as changed.
export function isAsCommitted(top: string, file: string, committed: Committed): boolean {
  const left = new Map(Object.entries(committed));
  const isSame = (place: string): boolean => {
    const stats = lstatSync(place, { throwIfNoEntry: false });
    if (stats === undefined) return true;
    if (stats.isDirectory()) return readdirSync(place).every((name) => isSame(path.join(place, name)));
    const name = path.relative(top, place);
    const [mode, hash] = left.get(name)?.split(' ') ?? [];
    if (hash === undefined || !left.delete(name)) return false;
    const isLink = stats.isSymbolicLink();
    const bytes = isLink ? Buffer.from(readlinkSync(place)) : readOrdinaryFile(place);
    if (bytes === null || mode !== (isLink ? '120000' : (stats.mode & 0o100) === 0 ? '100644' : '100755')) return false;
    // As git names a file's content, in a repository of either kind of hash.
    return createHash(hash.length === 64 ? 'sha256' : 'sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') === hash;
  };
  try {
    return isSame(file) && left.size === 0;
  } catch {
    // No right to read it, or it went just now.
    return false;
  }
}
