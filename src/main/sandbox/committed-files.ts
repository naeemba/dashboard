import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { askGit } from './git-facts';
import { entryOf } from './last-shown';
import { digestFile, readLimit } from './ordinary-file';
import type { GitFacts } from './sandbox-rules';

// Whether what stands in a working tree is what its commit has there. Git is asked for the commit only: an
// agent can have the index say that nothing changed.

// By path from the top folder, as `<mode> <hash>`.
type Committed = Record<string, string>;
export type Tree = Pick<GitFacts, 'top' | 'own'>;

// What that commit has at that path, or null when git does not say, or there is no such commit. By the
// git folder it had at the start: a `.git` in the tree can lead to another by now.
async function committedAt({ top, own }: Tree, commit: string, file: string): Promise<Committed | null> {
  const listed = await askGit([`--git-dir=${own}`, 'ls-tree', '-r', '-z', '--full-tree', commit, '--', path.relative(top, file)], top).catch(() => null);
  return listed === null ? null : Object.fromEntries(listed.split('\0').filter(Boolean).map((entry) => {
    const [mode, , hash] = entry.slice(0, entry.indexOf('\t')).split(' ');
    return [entry.slice(entry.indexOf('\t') + 1), `${mode} ${hash}`];
  }));
}

// ponytail: a file that git writes in another form than it keeps (line ends, a filter) counts as changed.
// Null when something there cannot be read, and also for what is in none of `commits`: then no file of
// an agent's own is read further.
async function standing(top: string, file: string, commits: Committed[]): Promise<Committed | null> {
  const found: Committed = {};
  const limit = readLimit();
  const hasOf = async (place: string): Promise<boolean> => {
    const stats = lstatSync(place, { throwIfNoEntry: false });
    if (stats === undefined) return true;
    if (stats.isDirectory()) {
      for (const name of readdirSync(place)) if (!await hasOf(path.join(place, name))) return false;
      return true;
    }
    const name = path.relative(top, place);
    const known = commits.flatMap((commit) => entryOf(commit, name) ?? []);
    if (known.length === 0) return false;
    // As git names a file's content, in a repository of either kind of hash.
    const algorithm = known[0].split(' ')[1].length === 64 ? 'sha256' : 'sha1';
    const head = (size: number): string => `blob ${size}\0`;
    if (stats.isSymbolicLink()) {
      const target = Buffer.from(readlinkSync(place));
      found[name] = `120000 ${createHash(algorithm).update(head(target.length)).update(target).digest('hex')}`;
    } else {
      const digest = await digestFile(place, limit, algorithm, head);
      found[name] = `${(stats.mode & 0o100) === 0 ? '100644' : '100755'} ${digest?.hash}`;
    }
    return known.includes(found[name]);
  };
  try {
    return await hasOf(file) ? found : null;
  } catch {
    // No right to read it, or it went just now.
    return null;
  }
}

// While a merge, rebase, cherry-pick or revert is stopped at a conflict, what it brought is on the disk
// and not in HEAD yet. A revert brings what was there before its commit.
const COMMITS = ['HEAD', 'MERGE_HEAD', 'REBASE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD^'];

// What stands at that path, when each file is there, or is missing, as the commit checked out or one being
// applied has it: a merge of two that both changed a folder takes some files from each.
export async function standsAsCommitted(tree: Tree, file: string): Promise<Committed | null> {
  const commits = (await Promise.all(COMMITS.map((commit) => committedAt(tree, commit, file)))).filter((each) => each !== null);
  const found = await standing(tree.top, file, commits);
  if (found === null) return null;
  // Nothing there: each file can be missing in one of them, but one has to have nothing there itself.
  if (Object.keys(found).length === 0) return commits.some((commit) => Object.keys(commit).length === 0) ? found : null;
  const isMissingInOne = (name: string): boolean => commits.some((commit) => entryOf(commit, name) === undefined);
  return commits.flatMap((commit) => Object.keys(commit)).every((name) => Object.hasOwn(found, name) || isMissingInOne(name)) ? found : null;
}
