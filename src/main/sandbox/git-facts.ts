import { existsSync, lstatSync } from 'node:fs';
import path from 'node:path';
import { git, gitMessage, type GitOptions } from '../app/git';
import { readText } from '../app/missing-file';
import { realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import type { GitFacts } from './sandbox-rules';

// Git answers from this machine's disk. An agent can put something in the index's place that never ends.
const LIMIT_MS = 30_000;

export async function askGit(gitArguments: string[], folder: string, limit = LIMIT_MS, options: GitOptions = {}): Promise<string> {
  return git(gitArguments, folder, { ...options, timeout: limit }).catch((error: unknown) => {
    if ((error as { killed?: unknown }).killed !== true) throw error;
    throw new Error(`Git did not answer within ${limit / 1000} seconds in ${folder}`, { cause: error });
  });
}

// "No" is git's to say, with an exit code: one that was stopped said nothing.
const answers = (gitArguments: string[], folder: string, limit: number): Promise<boolean> => askGit(gitArguments, folder, limit).then(() => true, (error: unknown) => {
  if (typeof (error as { code?: unknown }).code === 'number') return false;
  throw error;
});

// The folders of the submodule entries. Read from the index, which runs no command that a submodule's own
// settings name; `git status` and `git submodule` do.
export async function submoduleFolders(top: string, limit?: number): Promise<string[]> {
  const entries = (await askGit(['ls-files', '-s', '-z'], top, limit)).split('\0').filter((entry) => entry.startsWith('160000 '));
  // One in a conflict is there more than once.
  return [...new Set(entries.map((entry) => path.join(top, entry.slice(entry.indexOf('\t') + 1))))];
}

// The submodules of a working tree, and theirs.
async function submodulesOf(top: string, limit: number): Promise<GitFacts['submodules']> {
  const found = await Promise.all((await submoduleFolders(top, limit)).map(async (module) => {
    if (!existsSync(path.join(module, '.git'))) return [{ path: module, checkedOut: false }];
    return [{ path: module, checkedOut: true }, ...await submodulesOf(module, limit)];
  }));
  return found.flat();
}

// The folder core.hooksPath names, by that name, or null when it is not set.
export async function namedHooksFolder(top: string, limit?: number): Promise<string | null> {
  const configured = await askGit(['config', '--type=path', '--get', 'core.hooksPath'], top, limit).catch((error: unknown) => {
    // Only this is "not set". Any other failure taken for it would leave a hooks folder open, unseen.
    if ((error as { code?: unknown }).code === 1) return '';
    throw error;
  });
  return configured === '' ? null : path.resolve(top, configured);
}

// The hooks folder the project names, when a hook changed there would show in no `git status`: git
// ignores it, as Husky 9's `.husky/_`, or it is outside the working tree, or it is not there yet and the
// main checkout has none either, so an install is about to make it. A tracked one an old branch lacks
// stays open, or merging would fail.
async function unseenHooksFolders(top: string, shared: string, limit: number): Promise<string[]> {
  const named = await namedHooksFolder(top, limit);
  if (named === null) return [];
  const folder = realPlace(named);
  const both = [...new Set([named, folder])];
  // Closing the whole working tree would stop all work.
  if (isInside(top, folder)) return [];
  // In git's own folder, or in another that the program may be allowed to write: no `git status` looks there.
  if (isInside(folder, shared) || !isInside(folder, top)) return both;
  if (existsSync(folder)) return await answers(['check-ignore', '-q', path.join(folder, 'pre-commit')], top, limit) ? both : [];
  const tracked = await askGit([`--git-dir=${shared}`, 'ls-tree', 'HEAD', '--', path.relative(top, folder)], top, limit).catch(() => '');
  return tracked === '' ? both : [];
}

// Whether the repository itself keeps `folder` as a linked worktree. What the folder's own `.git` names is
// not enough: main can write that file, and it would choose the git folder the next worker opens. The
// record in `<shared>/worktrees` is closed to every agent whose git settings are. The `.git` it names is
// compared as it is, not followed: it could be a link to another worktree's.
export function isRecordedWorktree(folder: string, { top, shared, own }: Pick<GitFacts, 'top' | 'shared' | 'own'>): boolean {
  if (top !== folder || path.dirname(own) !== path.join(shared, 'worktrees')) return false;
  const recorded = readText(path.join(own, 'gitdir'))?.trimEnd();
  if (recorded === undefined) return false;
  const pointer = path.resolve(own, recorded);
  return path.basename(pointer) === '.git' && realPlace(path.dirname(pointer)) === folder;
}

// Whether the folder's `.git` leads to the project's own git folder. Main can write what decides it: the
// `.git` file or link, a `commondir` in it, or a whole repository where there was none.
export function isOwnGitFolder({ shared }: GitFacts, gitFolder: string | null): boolean {
  return realPlace(shared) === gitFolder;
}

// Null for a folder in no repository. Any other failure is thrown, never taken for that: without these
// facts a repository's hooks and settings would be left open.
export async function readGitFacts(folder: string, { withSubmodules, limit = LIMIT_MS }: { withSubmodules: boolean; limit?: number }): Promise<GitFacts | null> {
  let places: string;
  try {
    places = await askGit(['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir', '--absolute-git-dir'], folder, limit, { environment: { LC_ALL: 'C' } });
  } catch (error: unknown) {
    if (gitMessage(error).includes('not a git repository') && !existsSync(path.join(folder, '.git'))) return null;
    throw error;
  }
  const [top, shared, own] = places.split('\n').map((place) => path.normalize(place));
  const [remotes, submodules, unseen] = await Promise.all([askGit(['remote'], top, limit), withSubmodules ? submodulesOf(top, limit) : [], unseenHooksFolders(top, shared, limit)]);
  const isPointerLink = lstatSync(path.join(top, '.git'), { throwIfNoEntry: false })?.isSymbolicLink() ?? false;
  return { top, shared, own, isPointerLink, remotes: remotes.split('\n').filter(Boolean), submodules, unseenHooksFolders: unseen };
}
