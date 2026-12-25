import path from 'node:path';
import { lineDiff } from '../../shared/app/line-diff';
import { linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { entryOf } from './last-shown';
import { digestFile, MOST_READ, readFolder, readLimit, statsOf, type ReadLimit } from './ordinary-file';

// A project's own hook files, read from the disk. Git is not asked what changed: an agent can write what
// it answers from (rule 1 of docs/research/v3-trial.md).

// `is` is for the person. `text` is what a difference is drawn from, where there is one.
// `isClosedFolder` stands in place of the files in it. `isWayClosed`: the hooks folder itself cannot be
// looked at, so nobody knows where it leads.
export type HookFile = { is: string; hash?: string; text?: string; isClosedFolder?: true; isWayClosed?: true };
// By path from the working tree's top folder, or the full path of one outside it and of that folder itself.
export type HookFiles = Record<string, HookFile>;

const GONE = 'gone';
// Tells two states of a file apart.
export const stateOf = (file: HookFile | undefined): string => (file === undefined ? GONE : [file.is, file.hash].join(' '));

const MOST_TEXT = 64 * 1024;
// Of all hooks together: it is kept in one file, which is read and written with nothing else going on.
const MOST_TEXT_IN_ALL = 1024 * 1024;
const MOST_LINES = 200;
// Of all hooks in one notice. It also bounds the time of comparing, which nothing else can go on in.
const MOST_LINES_IN_ALL = 400;

async function readHookFile(file: string, limit: ReadLimit, textLimit: ReadLimit): Promise<HookFile | null> {
  const stats = statsOf(file);
  if (stats === undefined) return null;
  if (stats === null) return { is: 'a file that cannot be read' };
  const target = linkTarget(file);
  if (target !== null) return { is: `a link to ${target}` };
  const mode = (stats.mode & 0o777).toString(8);
  // Nobody can set the time a file's record changed, as they can the time of its last write.
  if (stats.isFile() && stats.size > limit.left) return { is: `mode ${mode}, and not read, as it is over ${MOST_READ / 1024 / 1024} MB with the hooks smaller than it: ${stats.size} bytes, changed at ${stats.ctime.toISOString()}` };
  // No right to read it, or it went or became a link just now. Told as it is, and looked at again.
  const digest = stats.isFile() ? await digestFile(file, limit).catch(() => null) : null;
  // Git still runs a program it may not read, so its time of change tells two of them apart.
  if (digest === null) return { is: `mode ${mode}, and it cannot be read${stats.isFile() ? `, changed at ${stats.ctime.toISOString()}` : ''}` };
  const isText = digest.size <= Math.min(MOST_TEXT, textLimit.left) && !digest.start.includes(0);
  if (isText) textLimit.left -= digest.size;
  return { is: `mode ${mode}`, hash: digest.hash, ...(isText && { text: digest.start.toString() }) };
}

// The smallest first, so that no large file an agent adds keeps a real one from being read. `mostText`: of
// all texts together.
export async function readFiles(listed: { file: string; size: number }[], nameOf: (file: string) => string, mostText: number): Promise<[string, HookFile][]> {
  const [limit, textLimit] = [readLimit(), { left: mostText }];
  const found: [string, HookFile][] = [];
  for (const { file } of listed.toSorted((one, other) => one.size - other.size)) {
    const read = await readHookFile(file, limit, textLimit);
    if (read !== null) found.push([nameOf(file), read]);
  }
  return found;
}

export const CLOSED_FOLDER: HookFile = { is: 'a folder that cannot be opened, so what is in it is not known', isClosedFolder: true };

// Husky 9 names `.husky/_`, whose files run the ones beside it. Nothing of a folder that is the whole tree,
// git's own or outside the tree.
export async function readHookFiles(named: string | null, top: string, gitFolder: string): Promise<HookFiles> {
  if (named === null) return {};
  const hooks = path.basename(named) === '_' ? path.dirname(named) : named;
  const listed: { file: string; size: number }[] = [];
  const found: [string, HookFile][] = [];
  const folders = [...new Set([hooks, realPlace(hooks)])].filter((each) => isInside(each, top) && each !== top && !isInside(each, gitFolder));
  const isWayClosed = folders.some((folder) => statsOf(folder) === null);
  const list = (file: string): void => {
    const stats = statsOf(file);
    if (stats === undefined) return;
    if (stats !== null && !stats.isDirectory()) {
      listed.push({ file, size: stats.size });
      return;
    }
    const entries = readFolder(file);
    if (entries === null) found.push([path.relative(top, file), { ...CLOSED_FOLDER, ...(isWayClosed && { isWayClosed }) }]);
    for (const { name } of entries ?? []) list(path.join(file, name));
  };
  folders.forEach(list);
  return Object.fromEntries([...found, ...await readFiles(listed, (file) => path.relative(top, file), MOST_TEXT_IN_ALL)]);
}

// The hooks as they are now, with those in a folder that cannot be opened as they were last seen: nobody
// knows that they are gone, and their next change is compared with that. With the way to the hooks folder
// closed that is all of them, as it can be a link to anywhere.
export function withHidden(before: HookFiles, now: HookFiles): HookFiles {
  const folders = Object.keys(now).filter((name) => now[name].isClosedFolder);
  const isWayClosed = folders.some((name) => now[name].isWayClosed);
  const hidden = Object.entries(before).filter(([name]) => isWayClosed || folders.some((folder) => name !== folder && isInside(name, folder)));
  return { ...Object.fromEntries(hidden), ...now };
}

// `now` is as `withHidden` has it.
export const changedNames = (before: HookFiles, now: HookFiles): string[] => [...new Set([...Object.keys(before), ...Object.keys(now)])]
  .filter((name) => stateOf(entryOf(before, name)) !== stateOf(entryOf(now, name)))
  // A folder that can be opened again is no news: what is in it is.
  .filter((name) => entryOf(now, name) !== undefined || !before[name].isClosedFolder);

// Of a long change what was added comes first, so that no removed lines crowd out one that will run.
function changedLines(before: string, now: string, limit: ReadLimit): string {
  const all = lineDiff(before, now);
  const [added, removed] = ['+', '-'].map((sign) => all.filter((line) => line.sign === sign));
  const most = Math.min(MOST_LINES, limit.left);
  const shown = all.length > most ? [...added, ...removed].slice(0, most) : all;
  limit.left -= shown.length;
  const left = (lines: typeof all, what: string): string[] => {
    const count = lines.filter((line) => !shown.includes(line)).length;
    return count === 0 ? [] : [`and ${count} more ${count === 1 ? 'line was' : 'lines were'} ${what}, not shown here`];
  };
  return [...shown.map(({ sign, text }) => `${sign} ${text}`), ...left(added, 'added'), ...left(removed, 'removed')].join('\n').trimEnd();
}

export const lineLimit = (): ReadLimit => ({ left: MOST_LINES_IN_ALL });

// `isKnown`: the person has seen this hook before, in whatever version, in this or another worktree.
// `limit`: of the lines of one notice, which takes what is shown here from it.
export function hookDifference(name: string, before: HookFile | undefined, now: HookFile | undefined, isKnown: boolean, limit: ReadLimit): string {
  if (now === undefined) return `${name} is gone.`;
  if (now.isClosedFolder) return `${name} is ${now.is}.`;
  const head = before === undefined
    ? isKnown ? `${name} changed, and this worktree has no earlier version to compare with: ${now.is}.` : `${name} is new: ${now.is}.`
    : before.is === now.is ? `${name} changed.` : `${name} changed: it was ${before.is}, and is now ${now.is}.`;
  if (before?.text !== undefined && before.text === now.text) return head;
  if (now.text !== undefined && limit.left > 0) return `${head}\n${changedLines(before?.text ?? '', now.text, limit)}`;
  return now.hash === undefined ? head : `${head}\nIts content is not shown, as it is no text or there is too much to show: open the file.`;
}
