import { isUtf8 } from 'node:buffer';
import { chmodSync, closeSync, constants, copyFileSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync, type Stats } from 'node:fs';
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

function factsOf(file: string): Stats | undefined {
  try {
    return lstatSync(file, { throwIfNoEntry: false });
  } catch (error: unknown) {
    // A file stands where a folder on the way would be.
    if ((error as NodeJS.ErrnoException).code === 'ENOTDIR') return undefined;
    throw error;
  }
}

function foundAt(file: string): Found {
  const facts = factsOf(file);
  if (facts === undefined) return null;
  if (facts.isSymbolicLink()) return { mode: LINK, text: Buffer.from(readlinkSync(file)) };
  if (!facts.isFile()) return null;
  let opened: number | undefined;
  try {
    // An agent can put a pipe or a link here meanwhile, and a pipe's reader waits for ever.
    opened = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const found = fstatSync(opened);
    if (!found.isFile()) return null;
    return { mode: found.mode & 0o100 ? '100755' : '100644', text: readFileSync(opened) };
  } catch {
    // An agent can close a file that is open to it. That is no text anybody agreed to.
    return { mode: UNREADABLE, text: Buffer.alloc(0) };
  } finally {
    if (opened !== undefined) closeSync(opened);
  }
}
// Git sees no file behind a link, and deletes none there.
const foundByGit = (folder: string, name: string): Found => (linkBeneath(folder, path.dirname(path.join(folder, name))) === null ? foundAt(path.join(folder, name)) : null);
const isAsFound = (one: Found, other: Found): boolean => (one === null || other === null ? one === other : one.mode === other.mode && one.text.equals(other.text));

// `passing` hold the same before and after, and can be written in between. `kept`: what else stands in the
// folders that are opened, for the update's sandbox to keep closed. `isMoving`: git has to run without its search
// for renames.
export type Plan = { head: string; changes: Change[]; passing: Change[]; kept: string[]; isMoving: boolean };

// Whether a side renames a closed file. Git then writes the other side's change under the new name, which the
// plan, made path by path, does not know.
async function movesClosed(place: Place, update: Update, head: string): Promise<boolean> {
  const sides: [string, string][] = [];
  if (update.verb === 'merge' || update.verb === 'rebase') {
    const base = (await read(place, 'merge-base', head, update.commit)).trim();
    sides.push([base, head], [base, update.commit]);
  } else if ('commits' in update) {
    for (const commit of update.commits) {
      const parent = await parentOf(place, commit);
      sides.push(...(update.verb === 'revert' ? [[commit, head], [commit, parent]] : [[parent, head], [parent, commit]]) as [string, string][]);
    }
  }
  for (const side of sides) {
    // As many as a merge looks at.
    const renamed = await read(place, 'diff-tree', '-r', '-M', '-l7000', '--diff-filter=R', '--name-status', '-z', ...side);
    if (closedAbove(renamed.split('\0').map((name) => ({ name })), place.closed).length > 0) return true;
  }
  return false;
}

// A file where the other side has a folder: both are in what is put together, and only one can be on the disk.
function fileOnTheWay(tree: Tree): string | undefined {
  return [...tree.keys()].find((name) => {
    for (let above = path.dirname(name); above !== '.'; above = path.dirname(above)) if (tree.has(above)) return true;
    return false;
  });
}

// What git takes away to write `name`: a file where a folder on the way has to be, or what a folder under that
// very name holds.
function* inTheWay({ folder, closed }: Place, name: string): Generator<string> {
  for (let above = path.dirname(name); closedAbove([{ name: above }], closed).length > 0; above = path.dirname(above)) {
    if (factsOf(path.join(folder, above))?.isDirectory() === false) yield above;
  }
  for (const standing of standingAt(folder, name)) if (standing.name !== name) yield standing.name;
}

// What stands under `name` and is none of `known`, a folder by its own name where nothing known is in it. Git
// deletes such a file once it is staged, and the agent can stage one after the last look at the index. An empty
// folder is left out: git deletes no file with it, and a mount on it would stop a reset that writes a file there.
// `problem`: why it cannot be kept.
function* besides(folder: string, name: string, known: Set<string>): Generator<Standing & { isLink: boolean }> {
  const facts = factsOf(path.join(folder, name));
  if (facts === undefined) return;
  if (!facts.isDirectory()) {
    if (!known.has(name)) yield { name, isLink: facts.isSymbolicLink() };
  } else if ([...known].some((one) => isInside(one, name))) {
    for (const one of readdirSync(path.join(folder, name), { encoding: 'buffer' })) {
      const below = path.join(name, one.toString());
      if (isUtf8(one)) yield* besides(folder, below, known);
      else yield { name: below, isLink: false, problem: `the name of ${below} is not UTF-8, so it could not be kept from git. Only the person can move it away` };
    }
  } else if (standingAt(folder, name).next().done !== true) yield { name, isLink: false };
}

// An agent can write a tree or an index by hand, with a `..` in a name that git itself never puts there. Such a
// name leads the app, which no sandbox holds, out of the folder.
// One that is not UTF-8 reads as another's too, so the person would see one file and git write two.
const isFileName = (name: string): boolean => !name.includes('\uFFFD') && name.split('/').every((part) => !['', '.', '..', '.git'].includes(part.toLowerCase()));

// Each is read, on the one thread that serves every agent.
const MOST_FILES = 10_000;

// The closed files the command changes. A refusal says why the app does not run it at all.
export async function planOf(place: Place, update: Update): Promise<Plan | { refused: string }> {
  const head = (await read(place, 'rev-parse', '--verify', 'HEAD')).trim();
  const ours = await treeOf(place, head);
  const result = await after(place, update, ours);
  const both = 'both' in result ? result.both : fileOnTheWay(result.tree);
  if ('both' in result || both !== undefined) return { refused: `${both} was changed on both sides, so only the person can put the two together` };
  const plan: Plan = { head, changes: [], passing: [], kept: [], isMoving: await movesClosed(place, update, head) };
  // A hard reset also deletes what is staged and in neither commit.
  const staged = update.verb === 'reset' ? (await read(place, 'ls-files', '-z', '--', ...place.closed)).split('\0').filter(Boolean) : [];
  const names = new Set([...ours.keys(), ...result.tree.keys(), ...result.passing, ...staged]);
  if (names.size > MOST_FILES) return { refused: `more than ${MOST_FILES} files here are closed to agents, so only the person can update them` };
  const strange = [...names].find((name) => !isFileName(name));
  if (strange !== undefined) return { refused: `${strange} is no name of a file the app can keep closed` };
  for (const name of names) {
    const kept = result.tree.get(name);
    if ([kept, ours.get(name)].some((one) => one?.mode === MODULE)) return { refused: `${name} is a repository of its own, which the app does not update for an agent` };
    const blob = kept?.blob;
    const isKept = update.verb !== 'reset' && isSame(ours.get(name), kept);
    if (isKept && !result.passing.includes(name)) continue;
    if (kept !== undefined || result.passing.includes(name)) {
      for (const one of inTheWay(place, name)) {
        if (!names.has(one)) return { refused: `${one} is in no commit, and git could delete it to write ${name}. Only the person can move it away` };
      }
    }
    const before = foundByGit(place.folder, name);
    if (before?.mode === UNREADABLE) return { refused: `${name} cannot be read` };
    if (isKept) {
      plan.passing.push({ name, blob, before, after: before });
      continue;
    }
    // `git cat-file` and not `git show`: no filter the repository names runs.
    const wanted = kept === undefined ? null
      : { mode: kept.mode, text: Buffer.from(await answerOf('git', [...READING, 'cat-file', 'blob', kept.blob], { cwd: place.folder, environment: place.environment, encoding: 'latin1' }), 'latin1') };
    if (!isAsFound(before, wanted)) plan.changes.push({ name, blob, before, after: wanted });
  }
  const planned = new Set([...plan.changes, ...plan.passing].map(({ name }) => name));
  const touched = closedAbove([...plan.changes, ...plan.passing], place.closed);
  // The files beside them are open to git too, and the agent can move a branch after the yes: git then brings
  // other lines than were shown.
  for (const name of names) {
    if (planned.has(name) || !touched.some((opened) => isInside(name, opened))) continue;
    const found = foundByGit(place.folder, name);
    if (found?.mode === UNREADABLE) return { refused: `${name} cannot be read` };
    plan.passing.push({ name, blob: ours.get(name)?.blob, before: found, after: found });
  }
  for (const opened of touched) {
    for (const { name, isLink, problem } of besides(place.folder, opened, names)) {
      if (problem !== undefined) return { refused: problem };
      if (!isLink) plan.kept.push(name);
      else {
        // No mount holds a link in place, so it is put right afterwards.
        const found = foundAt(path.join(place.folder, name));
        plan.passing.push({ name, blob: undefined, before: found, after: found });
      }
    }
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

// Whether the disk holds `wanted`. Behind a link git has no file, so only none is right there: one wrong for that
// would have `put` take away a link the person agreed to.
export function holds(folder: string, name: string, wanted: Found): boolean {
  const file = path.join(folder, name);
  try {
    if (linkBeneath(folder, path.dirname(file)) !== null) return wanted === null;
    const facts = factsOf(file);
    if (wanted === null) return facts === undefined || facts.isDirectory();
    // Before the text is read: an agent can have left more there than fits in memory.
    if (facts?.isFile() && facts.size !== wanted.text.length) return false;
    return isAsFound(foundAt(file), wanted);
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

// The files in the opened folders that stand there since the command and that the plan does not know.
export function unplanned({ folder }: Place, { changes, passing, kept }: Plan, opened: string[]): string[] {
  const known = new Set([...changes, ...passing].map(({ name }) => name));
  const closed = new Set(kept);
  return opened.flatMap((one) => [...standingAt(folder, one, closed)].map(({ name }) => name)).filter((name) => !known.has(name));
}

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

const NOT_UTF8 = 'its name is not UTF-8, so it was left where it is';
type Standing = { name: string; problem?: string };

// What stands under a name and is no folder, by name only: what it holds may not fit in memory. `problem`: why
// it cannot be looked at. `skipped`: not looked into, since a whole checkout can stand there.
function* standingAt(folder: string, name: string, skipped?: Set<string>): Generator<Standing> {
  if (skipped?.has(name)) return;
  const file = path.join(folder, name);
  let inside: Buffer[];
  try {
    const facts = factsOf(file);
    if (facts === undefined) return;
    if (!facts.isDirectory()) return yield { name };
    inside = readdirSync(file, { encoding: 'buffer' });
  } catch (error: unknown) {
    return yield { name, problem: failureText(error) };
  }
  for (const one of inside) {
    const below = path.join(name, one.toString());
    // Such a name is not found again by its text.
    if (isUtf8(one)) yield* standingAt(folder, below, skipped);
    else yield { name: below, problem: NOT_UTF8 };
  }
}

// How much is set aside for one agent: it chose how much there is, and the disk is the person's. `files`: how
// many are looked at beside the ones that return, kept or not, since each is a line the person is told.
export type Room = { files: number; bytes: number };
const ROOM: Room = { files: 1000, bytes: 256 * 1024 * 1024 };

// Copies what stands under `name` into `own`, and answers where. Throws when no copy can be kept.
function setAside(folder: string, name: string, own: string, room: Room): string {
  const file = path.join(folder, name);
  if (linkBeneath(folder, path.dirname(file)) !== null) return 'a link stood on the way to it';
  const facts = factsOf(file);
  if (facts === undefined) return 'nothing was there';
  if (facts.isDirectory()) return 'a folder was there';
  if (!facts.isFile() && !facts.isSymbolicLink()) return 'what was there holds no text to keep';
  if (facts.size > room.bytes) throw new Error('too much stands there to keep a copy, so it was left where it is');
  mkdirSync(path.join(own, 'aside'), { recursive: true });
  const place = mkdtempSync(path.join(own, 'aside', 'file-'));
  const kept = path.join(place, path.basename(name));
  try {
    // Not moved: the project can be on another disk.
    if (facts.isSymbolicLink()) symlinkSync(readlinkSync(file, { encoding: 'buffer' }), kept);
    else copyFileSync(file, kept);
  } catch (error: unknown) {
    rmSync(place, { recursive: true, force: true });
    throw error;
  }
  room.bytes -= facts.size;
  return kept;
}

// Copies of files the app is about to write over, which the person may have just written, by name. One that no
// copy can be kept of is not among them.
export function copiesOf(folder: string, names: string[], own: string): Map<string, string> {
  const room = { ...ROOM };
  return new Map(names.flatMap((name) => {
    try {
      return [[name, setAside(folder, name, own, room)]];
    } catch {
      return [];
    }
  }));
}

// What was left where it is, since no copy of it could be kept, is not deleted for a file that returns.
function refuseOverLeft(folder: string, name: string): void {
  if (linkBeneath(folder, path.dirname(path.join(folder, name))) !== null) throw new Error('a link that was left stands on the way to it');
  const left = standingAt(folder, name).next().value as Standing | undefined;
  if (left !== undefined && (left.name !== name || left.problem !== undefined)) throw new Error(`${left.name} was left and stands in its place`);
}

export type PutBack = { description: string; isBack: boolean };

// What the files hold that the person agreed to, by name.
export type Files = Map<string, Found>;

// Once the agent that could write there is gone: what no longer is as `files` says is put back, and what is in
// none of them is taken away. What stood there is set aside in `own` first, since the person may have written
// it, and is left alone where that fails. Answers where. Never throws: whoever ends an agent goes on after it.
export function putBack(folder: string, names: string[], files: Files, own: string, limit = ROOM): PutBack[] {
  const room = { ...limit };
  const told: PutBack[] = [];
  // Each step by itself: an agent picks what fails, and must not keep the next file from being put back.
  function attempt<Result>(description: string, step: () => Result): Result | undefined {
    try {
      return step();
    } catch (error: unknown) {
      told.push({ description: `${description}: ${failureText(error)}`, isBack: false });
      return undefined;
    }
  }
  function replace(name: string, found: Found, where: string): void {
    const description = `${name}: ${where}`;
    attempt(description, () => {
      if (found !== null) refuseOverLeft(folder, name);
      put(folder, name, found);
      told.push({ description, isBack: true });
    });
  }
  for (const closed of names) attempt(closed, () => { openUp(folder, closed); });
  // The ones that return come first, under every name, so that no number of other files takes their room.
  const returning = [...files].filter(([name, found]) => closedAbove([{ name }], names).length > 0 && !holds(folder, name, found))
    .map(([name, found]) => ({ name, found, where: attempt(name, () => setAside(folder, name, own, room)) }));
  everyName: for (const closed of names) {
    // U+FFFD stands for bytes that are no text, and no file is found by that name.
    if (room.files > 0 && closed.includes('\uFFFD') && attempt(closed, () => factsOf(path.join(folder, closed))) === undefined) {
      room.files -= 1;
      told.push({ description: `${closed}: ${NOT_UTF8}`, isBack: false });
      continue;
    }
    const link = linkBeneath(folder, path.dirname(path.join(folder, closed)));
    for (const { name, problem } of standingAt(folder, link === null ? closed : path.relative(folder, link))) {
      if (files.has(name)) continue;
      if (room.files < 1) {
        told.push({ description: `${closed}: more files stand there and under the other closed names than are looked at, and the others were left where they are`, isBack: false });
        // Once: there can be a name for each file.
        break everyName;
      }
      room.files -= 1;
      if (problem !== undefined) {
        told.push({ description: `${name}: ${problem}`, isBack: false });
        continue;
      }
      const where = attempt(name, () => setAside(folder, name, own, room));
      if (where !== undefined) replace(name, null, where);
    }
  }
  for (const { name, found, where } of returning) if (where !== undefined) replace(name, found, where);
  return told;
}
