import { lstatSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { lineDiff } from '../../shared/app/line-diff';
import { orMissing } from '../app/missing-file';
import { linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { digestFile, MOST_READ, readLimit, type ReadLimit } from './ordinary-file';

// A project's own hook files, read from the disk. Git is not asked what changed: an agent can write what
// it answers from (rule 1 of docs/research/v3-trial.md).

// `is` is for the person. `text` is what a difference is drawn from, where there is one.
type HookFile = { is: string; hash?: string; text?: string };
// By path from the working tree's top folder.
export type HookFiles = Record<string, HookFile>;

const GONE = 'gone';
// Tells two states of a file apart.
export const stateOf = (file: HookFile | undefined): string => (file === undefined ? GONE : [file.is, file.hash].join(' '));

const MOST_TEXT = 64 * 1024;
// Of all hooks together: it is kept in one file, which is read and written with nothing else going on.
const MOST_TEXT_IN_ALL = 1024 * 1024;
const MOST_LINES = 200;

async function readHookFile(file: string, limit: ReadLimit, textLimit: ReadLimit): Promise<HookFile | null> {
  const stats = lstatSync(file, { throwIfNoEntry: false });
  if (stats === undefined) return null;
  const target = linkTarget(file);
  if (target !== null) return { is: `a link to ${target}` };
  const mode = (stats.mode & 0o777).toString(8);
  // Nobody can set the time a file's record changed, as they can the time of its last write.
  if (stats.isFile() && stats.size > limit.left) return { is: `mode ${mode}, and not read, as it is over ${MOST_READ / 1024 / 1024} MB with the hooks smaller than it: ${stats.size} bytes, changed at ${stats.ctime.toISOString()}` };
  // No right to read it, or it went or became a link just now. Told as it is, and looked at again.
  const digest = stats.isFile() ? await digestFile(file, limit).catch(() => null) : null;
  if (digest === null) return { is: `mode ${mode}, and it cannot be read` };
  const isText = digest.size <= Math.min(MOST_TEXT, textLimit.left) && !digest.start.includes(0);
  if (isText) textLimit.left -= digest.size;
  return { is: `mode ${mode}`, hash: digest.hash, ...(isText && { text: digest.start.toString() }) };
}

// The folders to read for a hooks folder of that name: none when git's own or the whole tree would be
// read, or it is outside the tree. Husky 9 names `.husky/_`, whose files run the ones beside it.
function foldersOf(named: string, top: string, gitFolder: string): string[] {
  const folder = path.basename(named) === '_' ? path.dirname(named) : named;
  return [...new Set([folder, realPlace(folder)])].filter((each) => isInside(each, top) && each !== top && !isInside(each, gitFolder));
}

export async function readHookFiles(named: string | null, top: string, gitFolder: string): Promise<HookFiles> {
  const listed: { file: string; size: number }[] = [];
  const list = (file: string): void => {
    const stats = lstatSync(file, { throwIfNoEntry: false });
    if (stats?.isDirectory()) for (const name of orMissing(() => readdirSync(file)) ?? []) list(path.join(file, name));
    else if (stats !== undefined) listed.push({ file, size: stats.size });
  };
  if (named !== null) foldersOf(named, top, gitFolder).forEach(list);
  // The smallest first, so that no large file an agent adds keeps a real hook from being read.
  listed.sort((one, other) => one.size - other.size);
  const [limit, textLimit] = [readLimit(), { left: MOST_TEXT_IN_ALL }];
  const found: [string, HookFile][] = [];
  for (const { file } of listed) {
    const hook = await readHookFile(file, limit, textLimit);
    if (hook !== null) found.push([path.relative(top, file), hook]);
  }
  return Object.fromEntries(found);
}

// Of a long change what was added comes first, so that no removed lines crowd out one that will run.
function changedLines(before: string, now: string): string {
  const all = lineDiff(before, now);
  const [added, removed] = ['+', '-'].map((sign) => all.filter((line) => line.sign === sign));
  const shown = all.length > MOST_LINES ? [...added, ...removed].slice(0, MOST_LINES) : all;
  const left = (lines: typeof all, what: string): string[] => {
    const count = lines.filter((line) => !shown.includes(line)).length;
    return count === 0 ? [] : [`and ${count} more ${count === 1 ? 'line was' : 'lines were'} ${what}, not shown here`];
  };
  return [...shown.map(({ sign, text }) => `${sign} ${text}`), ...left(added, 'added'), ...left(removed, 'removed')].join('\n').trimEnd();
}

// `isKnown`: the person has seen this hook before, in whatever version, in this or another worktree.
export function hookDifference(name: string, before: HookFile | undefined, now: HookFile | undefined, isKnown: boolean): string {
  if (now === undefined) return `${name} is gone.`;
  const head = before === undefined
    ? isKnown ? `${name} changed, and this worktree has no earlier version to compare with: ${now.is}.` : `${name} is new: ${now.is}.`
    : before.is === now.is ? `${name} changed.` : `${name} changed: it was ${before.is}, and is now ${now.is}.`;
  if (before?.text !== undefined && before.text === now.text) return head;
  if (now.text !== undefined) return `${head}\n${changedLines(before?.text ?? '', now.text)}`;
  return now.hash === undefined ? head : `${head}\nIts content is not shown, as it is no text or too long: open the file.`;
}
