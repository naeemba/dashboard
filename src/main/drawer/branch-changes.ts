import { existsSync } from 'node:fs';
import { lstat, readFile, readlink } from 'node:fs/promises';
import path from 'node:path';
import { addedPatch, parseChanges, type BranchChanges, type ChangeDiff, type ChangedFile } from '../../shared/drawer/changes';
import { formatSize } from '../../shared/ship/git-worktrees';
import { baseBranch } from '../app/base-branch';
import { git } from '../app/git';
import { VIEWER_SIZE_LIMIT } from './drawer-files';

// What a branch changed against its base, for Explorer: from the commit it was cut at to the files as
// they are on disk now, so what is committed, staged, edited and new all show, and what the base gained
// since does not. An agent is at work in most of these folders, so git takes no lock there
// (GIT_OPTIONAL_LOCKS), and no external diff or textconv program is run. A clean filter still is: without
// Git LFS's, every file it keeps would read as changed.

const ask = (gitArguments: string[], folder: string): Promise<string> => (
  git(['--literal-pathspecs', ...gitArguments], folder, { environment: { GIT_OPTIONAL_LOCKS: '0' } })
);
// Without renames: Explorer marks a file added, changed or deleted, nothing else.
const DIFF = ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--relative'];

// The branch's base by its name and the commit the branch left it at. A repository with no remote, or a
// branch sharing no commit with it, is compared with its own last commit; one with no commit yet with
// nothing, null, every file in it being new.
async function comparedWith(folder: string): Promise<{ name: string; commit: string | null }> {
  if (await ask(['rev-parse', '--verify', '--quiet', 'HEAD'], folder).catch(() => null) === null) return { name: 'HEAD', commit: null };
  try {
    const { remote, branch } = await baseBranch(folder);
    return { name: `${remote}/${branch}`, commit: await ask(['merge-base', `refs/remotes/${remote}/${branch}`, 'HEAD'], folder) };
  } catch {
    return { name: 'HEAD', commit: 'HEAD' };
  }
}

// The files git has no version of to compare: those it does not track or ignore, and with no commit yet
// the staged ones too. An untracked repository comes back as its folder, and is dropped. `only` asks of
// one name alone.
async function newFiles(folder: string, commit: string | null, only: string[] = []): Promise<string[]> {
  const staged = commit === null ? ['--cached'] : [];
  return (await ask(['ls-files', '--others', ...staged, '--exclude-standard', '-z', '--', ...only], folder)).split('\0').filter((name) => name !== '' && !name.endsWith('/'));
}

// A new file as the diff that adds it. A link is the path it holds, as git keeps one: never the
// file it leads to, which can be anywhere.
async function newFileDiff(file: string): Promise<{ patch: string } | { unshown: string }> {
  const stats = await lstat(file);
  if (stats.isSymbolicLink()) return { patch: addedPatch(await readlink(file)) };
  if (!stats.isFile()) return { unshown: 'This is not a file, so it has no diff to show.' };
  if (stats.size > VIEWER_SIZE_LIMIT) return { unshown: tooLarge(stats.size) };
  const bytes = await readFile(file);
  return bytes.includes(0) ? { unshown: BINARY } : { patch: addedPatch(bytes.toString('utf8')) };
}

const BINARY = 'This file is binary, so it has no lines to show.';
const tooLarge = (size: number): string => `This diff is ${formatSize(size)}, more than the ${formatSize(VIEWER_SIZE_LIMIT)} the viewer shows.`;

// Each folder's new files as last counted: Explorer asks every few seconds while it is open, and a file
// of the same size and modified time is not read again.
type Counted = { size: number; modified: number; file: ChangedFile };
const countedIn = new Map<string, ReadonlyMap<string, Counted>>();

async function countNewFile(folder: string, name: string): Promise<Counted> {
  const { size, mtimeMs: modified } = await lstat(path.join(folder, name));
  const before = countedIn.get(folder)?.get(name);
  if (before?.size === size && before.modified === modified) return before;
  const diff = await newFileDiff(path.join(folder, name));
  const added = 'patch' in diff && diff.patch !== '' ? diff.patch.split('\n').length - 1 : 0;
  return { size, modified, file: { name, status: 'added', added, removed: 0 } };
}

// Null for a folder git does not track, which has no branch to compare.
export async function readChanges(folder: string): Promise<BranchChanges | null> {
  const branch = await ask(['branch', '--show-current'], folder).catch(() => null);
  if (branch === null) return null;
  const base = await comparedWith(folder);
  const tracked = base.commit === null ? [] : parseChanges(await ask([...DIFF, '--raw', '--numstat', '-z', base.commit, '--'], folder));
  // ponytail: each new file is read whole the first time, one after another, and asked its size and time on
  // every read after; a cap on how many are counted if a folder of thousands git does not ignore is slow.
  const counted = new Map<string, Counted>();
  for (const name of await newFiles(folder, base.commit)) {
    // Gone since git listed it: no change any more.
    const count = await countNewFile(folder, name).catch(() => null);
    if (count !== null) counted.set(name, count);
  }
  countedIn.set(folder, counted);
  const added = [...counted.values()].map(({ file }) => file);
  // One entry a name: a file git was told to stop tracking is both deleted and new, and is there.
  return { branch, base: base.name, files: [...new Map([...tracked, ...added].map((file) => [file.name, file])).values()] };
}

// With the branch it is of, which the comments on it are kept under.
export async function readChangeDiff(folder: string, name: string): Promise<ChangeDiff> {
  // A tab outlives its worktree, and git started in a folder that is not there says git is missing.
  if (!existsSync(folder)) return { unshown: `The folder this branch was checked out in is gone: ${folder}` };
  const branch = await ask(['branch', '--show-current'], folder);
  const { commit } = await comparedWith(folder);
  // Asked first, as readChanges decides: one git was told to stop tracking is new, not deleted.
  if ((await newFiles(folder, commit, [name])).includes(name)) {
    const diff = await newFileDiff(path.join(folder, name));
    if ('unshown' in diff) return diff;
    return diff.patch === '' ? { unshown: NO_LINES } : { patch: diff.patch, branch };
  }
  const patch = commit === null ? '' : await ask([...DIFF, commit, '--', name], folder);
  if (patch.length > VIEWER_SIZE_LIMIT) return { unshown: tooLarge(patch.length) };
  if (/^Binary files .* differ$/m.test(patch.split('\n@@ ')[0])) return { unshown: BINARY };
  if (patch !== '') return patch.includes('\n@@ ') ? { patch, branch } : { unshown: NO_LINES };
  return { unshown: 'Nothing in this file differs from the base any more.' };
}

const NO_LINES = 'No line of this file changed: it is empty, or only its mode did.';
