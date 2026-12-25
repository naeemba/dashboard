import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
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

const MOST_TEXT = 64 * 1024;
const MOST_LINES = 200;

// The bytes of an ordinary file, or null. Neither a link nor a pipe an agent put there since it was listed
// is opened: the first could lead to a key, and the second would never answer.
export function readOrdinaryFile(file: string): Buffer | null {
  const open = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    return fstatSync(open).isFile() ? readFileSync(open) : null;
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

// The lines that differ, as one block from the first to the last of them.
// ponytail: two edits far apart show what is between them as well; a real diff if hooks get long.
function changedLines(before: string, now: string): string {
  const [old, current] = [before, now].map((text) => (text === '' ? [] : text.split('\n')));
  let first = 0;
  while (first < old.length && first < current.length && old[first] === current[first]) first += 1;
  let same = 0;
  while (same < old.length - first && same < current.length - first && old[old.length - 1 - same] === current[current.length - 1 - same]) same += 1;
  const lines = [...old.slice(first, old.length - same).map((line) => `- ${line}`), ...current.slice(first, current.length - same).map((line) => `+ ${line}`)];
  const left = lines.length - MOST_LINES;
  return [`line ${first + 1}:`, ...lines.slice(0, MOST_LINES), ...(left > 0 ? [`and ${left} more lines, not shown here: open the file`] : [])].join('\n');
}

export function hookDifference(name: string, before: HookFile | undefined, now: HookFile | undefined): string {
  if (now === undefined) return `${name} is gone.`;
  const [was, is] = [before, now].map((file) => (file === undefined ? 'new' : file.is));
  const head = before === undefined ? `${name} is new: ${is}.` : was === is ? `${name} changed.` : `${name} changed: it was ${was}, and is now ${is}.`;
  if (before?.text !== undefined && before.text === now.text) return head;
  if (now.text !== undefined) return `${head}\n${changedLines(before?.text ?? '', now.text)}`;
  return now.hash === undefined ? head : `${head}\nIts content is not shown, as it is no text or over ${MOST_TEXT / 1024} KB: open the file.`;
}
