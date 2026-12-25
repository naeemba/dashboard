import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { failureText } from '../../shared/errors/failure';
import { SAFE_GIT } from '../app/git';
import { isInside } from '../panes/shell-directory';
import { linkBeneath } from '../sandbox/closed-paths';
import type { Update } from './door-protocol';
import { answerOf } from './run-outside';

// The files closed to an agent, before and after a git command that changes them: worked out from the commits
// before anything is changed, so what the person agrees to is what has to be there afterwards.

type Kept = { mode: string; blob: string };
// By path in the working folder. A file that is not there is in none.
type Tree = Map<string, Kept>;
const LINK = '120000';
const MODULE = '160000';
const UNREADABLE = 'unreadable';

export type Place = { folder: string; closed: string[]; environment: Record<string, string> };

// Reads only. What an agent put in `refs/replace` would answer with another text than the commit's.
const READING = [...SAFE_GIT, '--no-replace-objects', '--no-optional-locks'];
const read = ({ folder, environment }: Place, ...words: string[]): Promise<string> => answerOf('git', [...READING, ...words], { cwd: folder, environment });

async function treeOf(place: Place, commit: string): Promise<Tree> {
  const listed = await read(place, 'ls-tree', '-r', '-z', '--full-tree', commit, '--', ...place.closed);
  return new Map(listed.split('\0').filter(Boolean).map((line) => {
    const [mode, , blob] = line.split(/\s/, 3);
    return [line.slice(line.indexOf('\t') + 1), { mode, blob }];
  }));
}

const isSame = (one: Kept | undefined, other: Kept | undefined): boolean => one?.blob === other?.blob && one?.mode === other?.mode;

// Both sides' changes since `base`, file by file, or the first that both changed: which lines win there is no
// question to ask a person with a yes and a no.
export function together(base: Tree, ours: Tree, theirs: Tree): Tree | { both: string } {
  const result: Tree = new Map(ours);
  for (const name of new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])) {
    const [was, own, other] = [base.get(name), ours.get(name), theirs.get(name)];
    if (isSame(was, other) || isSame(own, other)) continue;
    if (!isSame(was, own)) return { both: name };
    if (other === undefined) result.delete(name);
    else result.set(name, other);
  }
  return result;
}

const parentOf = (place: Place, commit: string): Promise<string> => read(place, 'rev-parse', '--verify', `${commit}^`).then((hash) => hash.trim());

const differing = (one: Tree, other: Tree): string[] => [...new Set([...one.keys(), ...other.keys()])].filter((name) => !isSame(one.get(name), other.get(name)));

// The files afterwards. `passing`: the ones git writes on the way, whatever they hold at the end. A rebase goes
// to the other side first and then puts each commit of this one on it.
type After = { tree: Tree; passing: string[] } | { both: string };
async function after(place: Place, update: Update, ours: Tree): Promise<After> {
  if (update.verb === 'switch' || update.verb === 'reset') return { tree: await treeOf(place, update.commit), passing: [] };
  if (update.verb === 'merge' || update.verb === 'rebase') {
    const base = await treeOf(place, (await read(place, 'merge-base', 'HEAD', update.commit)).trim());
    const theirs = await treeOf(place, update.commit);
    const tree = together(base, ours, theirs);
    return 'both' in tree ? tree : { tree, passing: update.verb === 'rebase' ? [...differing(base, ours), ...differing(base, theirs)] : [] };
  }
  let tree = ours;
  const passing: string[] = [];
  for (const commit of update.commits) {
    const [parent, picked] = await Promise.all([parentOf(place, commit).then((hash) => treeOf(place, hash)), treeOf(place, commit)]);
    const next = update.verb === 'revert' ? together(picked, tree, parent) : together(parent, tree, picked);
    if ('both' in next) return next;
    tree = next;
    passing.push(...differing(parent, picked));
  }
  return { tree, passing };
}

// What stands on the disk under a name, no link followed. Null when nothing does.
type Found = { mode: string; text: Buffer } | null;
// `blob`: what git calls the text it has afterwards.
export type Change = { name: string; before: Found; after: Found; blob: string | undefined };

function foundAt(file: string): Found {
  const facts = lstatSync(file, { throwIfNoEntry: false });
  if (facts === undefined) return null;
  if (facts.isSymbolicLink()) return { mode: LINK, text: Buffer.from(readlinkSync(file)) };
  if (!facts.isFile()) return null;
  try {
    return { mode: facts.mode & 0o100 ? '100755' : '100644', text: readFileSync(file) };
  } catch {
    // An agent can close a file that is open to it. That is no text anybody agreed to.
    return { mode: UNREADABLE, text: Buffer.alloc(0) };
  }
}
const isAsFound = (one: Found, other: Found): boolean => (one === null || other === null ? one === other : one.mode === other.mode && one.text.equals(other.text));

// `passing` hold the same before and after, and are written in between.
export type Plan = { head: string; changes: Change[]; passing: Change[] };

// The closed files the command changes. A refusal says why the app does not run it at all.
export async function planOf(place: Place, update: Update): Promise<Plan | { refused: string }> {
  const head = (await read(place, 'rev-parse', '--verify', 'HEAD')).trim();
  const ours = await treeOf(place, head);
  const result = await after(place, update, ours);
  if ('both' in result) return { refused: `${result.both} was changed on both sides, so only the person can put the two together` };
  const plan: Plan = { head, changes: [], passing: [] };
  for (const name of new Set([...ours.keys(), ...result.tree.keys(), ...result.passing])) {
    const kept = result.tree.get(name);
    if ([kept, ours.get(name)].some((one) => one?.mode === MODULE)) return { refused: `${name} is a repository of its own, which the app does not update for an agent` };
    const [file, blob] = [path.join(place.folder, name), kept?.blob];
    if (update.verb !== 'reset' && isSame(ours.get(name), kept)) {
      if (result.passing.includes(name)) plan.passing.push({ name, blob, before: foundAt(file), after: foundAt(file) });
      continue;
    }
    const before = foundAt(file);
    if (before?.mode === UNREADABLE) return { refused: `${name} cannot be read` };
    // `git cat-file` and not `git show`: no filter the repository names runs.
    const wanted = kept === undefined ? null
      : { mode: kept.mode, text: Buffer.from(await answerOf('git', [...READING, 'cat-file', 'blob', kept.blob], { cwd: place.folder, environment: place.environment, encoding: 'latin1' }), 'latin1') };
    if (!isAsFound(before, wanted)) plan.changes.push({ name, blob, before, after: wanted });
  }
  return plan;
}

// Whether a yes to one is a yes to the other: the same commit to start from, and the same lines.
export const isSamePlan = (one: Plan, other: Plan): boolean =>
  one.head === other.head && one.changes.length === other.changes.length
  && one.changes.every(({ name, before, after: wanted }, at) => name === other.changes[at].name && isAsFound(before, other.changes[at].before) && isAsFound(wanted, other.changes[at].after));

const LONGEST_SHOWN = 60_000;

// The lines as `git diff` shows them. Made in a folder no agent sees.
export async function shownChanges({ changes }: Plan, own: string, environment: Record<string, string>): Promise<string> {
  const folder = mkdtempSync(path.join(own, `shown-${process.pid}-`));
  try {
    for (const side of ['a', 'b']) mkdirSync(path.join(folder, side));
    for (const { name, before, after } of changes) {
      for (const [side, found] of [['a', before], ['b', after]] as const) if (found !== null) put(path.join(folder, side), name, found);
    }
    const shown = await answerOf('git', [...SAFE_GIT, 'diff', '--no-index', '--no-prefix', '--no-ext-diff', '--no-textconv', '--no-color', 'a', 'b'], { cwd: folder, environment })
      // Files that differ are its exit code 1.
      .catch((error: unknown) => (error as { code?: unknown }).code === 1 ? String((error as { stdout?: unknown }).stdout) : Promise.reject(error as Error));
    return shown.length <= LONGEST_SHOWN ? shown : `${shown.slice(0, LONGEST_SHOWN)}\n\nThis is not all of it: ${shown.length - LONGEST_SHOWN} more characters are not shown. Look at the commit before you say yes.`;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// Puts `found` under `name` in `folder`, through no link: one on the way is taken away.
export function put(folder: string, name: string, found: Found): void {
  const file = path.join(folder, name);
  for (let link = linkBeneath(folder, path.dirname(file)); link !== null; link = linkBeneath(folder, path.dirname(file))) rmSync(link);
  if (found === null) {
    rmSync(file, { force: true });
    return;
  }
  mkdirSync(path.dirname(file), { recursive: true });
  rmSync(file, { recursive: true, force: true });
  if (found.mode === LINK) symlinkSync(found.text.toString(), file);
  else writeFileSync(file, found.text, { flag: 'wx', mode: found.mode === '100755' ? 0o755 : 0o644 });
}

// Whether the file is reached through no link and holds what it has to.
export function holds(folder: string, name: string, wanted: Found): boolean {
  try {
    return linkBeneath(folder, path.dirname(path.join(folder, name))) === null && isAsFound(foundAt(path.join(folder, name)), wanted);
  } catch {
    // A folder on the way that the agent closed.
    return false;
  }
}

// After the command: each file holds what the person agreed to where the command got that far, and what it
// held before where it did not.
export type Expected = { name: string; found: Found };
export async function heldToPlan(place: Place, { changes, passing }: Plan): Promise<Expected[]> {
  const listed = await read(place, 'ls-files', '-s', '-z', '--', ...place.closed);
  const inIndex = new Map(listed.split('\0').filter(Boolean).map((line) => [line.slice(line.indexOf('\t') + 1), line.split(' ')[1]]));
  return [...changes, ...passing].map(({ name, blob, before, after }) =>
    ({ name, found: inIndex.get(name) === blob || holds(place.folder, name, after) ? after : before }));
}

// The closed paths the files are in, as the sandbox knows them.
export const closedAbove = (files: { name: string }[], closed: string[]): string[] => closed.filter((one) => files.some(({ name }) => isInside(name, one)));

// What a mount holds: another file or folder under the same name is open to an agent that already runs.
export function identityOf(file: string): string | null {
  try {
    const facts = lstatSync(file, { bigint: true });
    // The number of a file that was deleted is given to the next one.
    return `${facts.dev}:${facts.ino}:${facts.birthtimeNs}`;
  } catch {
    return null;
  }
}

// Every file under the names, each a file or a folder in `folder`, with what it holds. Without what cannot be
// read.
export type Files = Map<string, Found>;
export function everythingAt(folder: string, names: string[]): Files {
  const files: Files = new Map();
  const add = (name: string): void => {
    const file = path.join(folder, name);
    try {
      if (lstatSync(file).isDirectory()) for (const inside of readdirSync(file)) add(path.join(name, inside));
      else {
        const found = foundAt(file);
        if (found?.mode !== UNREADABLE) files.set(name, found);
      }
    } catch {
      // Not there, or a folder the agent closed.
    }
  };
  names.forEach(add);
  return files;
}

// Gives the person back what is theirs to read and write. Only with the agent gone: it could put a link here.
// Answers whether it is a folder that can be looked into. One that cannot be opened is met again by `put`.
function openOne(file: string): boolean {
  try {
    const facts = lstatSync(file);
    if (facts.isSymbolicLink()) return false;
    const needed = facts.isDirectory() ? 0o700 : 0o600;
    if ((facts.mode & needed) !== needed) chmodSync(file, (facts.mode & 0o777) | needed);
    return facts.isDirectory();
  } catch {
    return false;
  }
}

function openAll(file: string): void {
  if (openOne(file)) for (const inside of readdirSync(file)) openAll(path.join(file, inside));
}

// With the folders on the way to it, which the agent can have closed too.
function openUp(folder: string, name: string): void {
  const parts = name.split(path.sep);
  if (parts.every((_part, at) => openOne(path.join(folder, ...parts.slice(0, at))))) openAll(path.join(folder, name));
}

export type PutBack = { description: string; isBack: boolean };

// Once the agent that could write there is gone: what no longer is as `files` says is put back. What stood
// there instead is set aside in `own` and not deleted, since the person may have written it. Answers where.
// Never throws: whoever ends an agent goes on after it.
export function putBack(folder: string, names: string[], files: Files, own: string): PutBack[] {
  return names.flatMap((closed) => {
    try {
      openUp(folder, closed);
      const now = everythingAt(folder, [closed]);
      const expected = [...files.keys()].filter((name) => isInside(name, closed));
      const wrong = [...new Set([...expected, ...now.keys()])]
        .map((name) => ({ name, found: files.get(name) ?? null }))
        .filter(({ name, found }) => !holds(folder, name, found))
        // All of them before any is put back: a file that returns takes away the folder that stands in its place.
        .map(({ name, found }) => ({ name, found, description: `${name}: ${setAside(own, name, now.get(name))}` }));
      // What has to go first, since it can stand where a folder or a file has to be.
      return [...wrong.filter(({ found }) => found === null), ...wrong.filter(({ found }) => found !== null)].map(({ name, found, description }) => {
        try {
          put(folder, name, found);
          return { description, isBack: true };
        } catch (error: unknown) {
          return { description: `${description}: ${failureText(error)}`, isBack: false };
        }
      });
    } catch (error: unknown) {
      return [{ description: `${closed}: ${failureText(error)}`, isBack: false }];
    }
  });
}

function setAside(own: string, name: string, found: Found | undefined): string {
  if (found === undefined) return 'nothing was there';
  mkdirSync(path.join(own, 'aside'), { recursive: true });
  const kept = path.join(mkdtempSync(path.join(own, 'aside', 'file-')), path.basename(name));
  // Not moved: the project can be on another disk.
  put(path.dirname(kept), path.basename(kept), found);
  return kept;
}
