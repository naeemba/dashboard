import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { lineDiff } from '../../shared/app/line-diff';
import { orMissing } from '../app/missing-file';
import { linkTarget, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';

// A project's own hook files, read from the disk. Git is not asked what changed: an agent can write what
// it answers from (rule 1 of docs/research/v3-trial.md).

// `is` is for the person. `text` is what a difference is drawn from, where there is one.
type HookFile = { is: string; hash?: string; text?: string };
// By path from the working tree's top folder.
export type HookFiles = Record<string, HookFile>;

const GONE = 'gone';
// Tells two states of a file apart.
export const stateOf = (file: HookFile | undefined): string => (file === undefined ? GONE : [file.is, file.hash].join(' '));

// No hook and no `.git` pointer is larger. The runner holds every agent, and all of them wait for a read.
const MOST_BYTES = 4 * 1024 * 1024;
const MOST_TEXT = 64 * 1024;
const MOST_LINES = 200;

// The bytes of an ordinary file, or null, also for one that is too large. Neither a link nor a pipe an agent put there since it was listed
// is opened: the first could lead to a key, and the second would never answer.
export function readOrdinaryFile(file: string): Buffer | null {
  const open = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stats = fstatSync(open);
    return stats.isFile() && stats.size <= MOST_BYTES ? readFileSync(open) : null;
  } finally {
    closeSync(open);
  }
}

function readHookFile(file: string): HookFile | null {
  const stats = lstatSync(file, { throwIfNoEntry: false });
  if (stats === undefined) return null;
  const target = linkTarget(file);
  if (target !== null) return { is: `a link to ${target}` };
  const mode = (stats.mode & 0o777).toString(8);
  // Nobody can set the time a file's record changed, as they can the time of its last write.
  if (stats.isFile() && stats.size > MOST_BYTES) return { is: `mode ${mode}, and too large to read: ${stats.size} bytes, changed at ${stats.ctime.toISOString()}` };
  let bytes: Buffer | null = null;
  try {
    bytes = stats.isFile() ? readOrdinaryFile(file) : null;
  } catch {
    // No right to read it, or it went or became a link just now. Told as it is, and looked at again.
  }
  if (bytes === null) return { is: `mode ${mode}, and it cannot be read` };
  const isText = bytes.length <= MOST_TEXT && !bytes.includes(0);
  return { is: `mode ${mode}`, hash: createHash('sha256').update(bytes).digest('hex'), ...(isText && { text: bytes.toString() }) };
}

// The folders to read for a hooks folder of that name: none when git's own or the whole tree would be
// read, or it is outside the tree. Husky 9 names `.husky/_`, whose files run the ones beside it.
function foldersOf(named: string, top: string, gitFolder: string): string[] {
  const folder = path.basename(named) === '_' ? path.dirname(named) : named;
  return [...new Set([folder, realPlace(folder)])].filter((each) => isInside(each, top) && each !== top && !isInside(each, gitFolder));
}

export function readHookFiles(named: string | null, top: string, gitFolder: string): HookFiles {
  const found: [string, HookFile][] = [];
  const read = (file: string): void => {
    if (lstatSync(file, { throwIfNoEntry: false })?.isDirectory()) {
      for (const name of orMissing(() => readdirSync(file)) ?? []) read(path.join(file, name));
      return;
    }
    const hook = readHookFile(file);
    if (hook !== null) found.push([path.relative(top, file), hook]);
  };
  if (named !== null) foldersOf(named, top, gitFolder).forEach(read);
  return Object.fromEntries(found);
}

// Of a long change only what was added, so that no removed lines crowd out one that will run.
function changedLines(before: string, now: string): string {
  const all = lineDiff(before, now);
  const lines = (all.length > MOST_LINES ? all.filter(({ sign }) => sign === '+') : all).map(({ sign, text }) => `${sign} ${text}`);
  const left = all.length - Math.min(lines.length, MOST_LINES);
  return [...lines.slice(0, MOST_LINES), ...(left > 0 ? [`and ${left} more lines, not shown here: open the file`] : [])].join('\n').trimEnd();
}

// `isKnown`: the person has seen this hook before, in whatever version, in this or another worktree.
export function hookDifference(name: string, before: HookFile | undefined, now: HookFile | undefined, isKnown: boolean): string {
  if (now === undefined) return `${name} is gone.`;
  const head = before === undefined
    ? isKnown ? `${name} changed, and this worktree has no earlier version to compare with: ${now.is}.` : `${name} is new: ${now.is}.`
    : before.is === now.is ? `${name} changed.` : `${name} changed: it was ${before.is}, and is now ${now.is}.`;
  if (before?.text !== undefined && before.text === now.text) return head;
  if (now.text !== undefined) return `${head}\n${changedLines(before?.text ?? '', now.text)}`;
  return now.hash === undefined ? head : `${head}\nIts content is not shown, as it is no text or over ${MOST_TEXT / 1024} KB: open the file.`;
}
