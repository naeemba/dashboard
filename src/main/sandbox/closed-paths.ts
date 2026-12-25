import { lstatSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { orMissing, readText } from '../app/missing-file';
import { processAlive } from '../app/process-alive';
import { followed, realPlace } from '../app/real-path';
import { replaceFile } from '../app/replace-file';
import { isInside } from '../panes/shell-directory';
import { excludeWith } from '../ship/worktree-roots';
import { bootId } from '../workers/dead-host';
import type { ClosedPath } from './sandbox-rules';

// The closed files and folders the app makes before a start, and takes away once nothing in the project
// runs any more. Every one is noted on the disk before it is made, so the app's next launch finishes
// what a crash cut off.

type Made = {
  project: string;
  path: string;
  // The text of a file, null for a folder.
  text: string | null;
  // The line that keeps a file in the working tree out of `git add -A`, and the file it is in.
  exclude?: { file: string; line: string };
};

type Repository = { top: string; shared: string };

// What a program that runs now relies on. An agent's own settings are shared by every project, so a path
// one project made can be holding for a program of another.
type Hold = { recordsFolder: string; project: string; paths: string[] };
const holds = new Set<Hold>();
// The holds of this process, on the disk for the others: after an update two runners start agents side by
// side, and one's last agent must not take away a path the other's relies on.
// ponytail: two processes that change the record in the same instant can lose an entry, which leaves a
// made file behind; a lock file if that is ever seen.
const holdsFile = (recordsFolder: string, pid: number): string => path.join(recordsFolder, `holds-${pid}.json`);
const ownHolds = (recordsFolder: string): Hold[] => [...holds].filter((hold) => hold.recordsFolder === recordsFolder);
function shareHolds(recordsFolder: string): void {
  const own = ownHolds(recordsFolder);
  if (own.length === 0) rmSync(holdsFile(recordsFolder, process.pid), { force: true });
  else replaceFile(holdsFile(recordsFolder, process.pid), JSON.stringify({ boot: bootId(), holds: own }), 0o600);
}
function holdsIn(recordsFolder: string): Hold[] {
  const others = (orMissing(() => readdirSync(recordsFolder)) ?? []).flatMap((name) => /^holds-(\d+)\.json$/.exec(name)?.[1] ?? [])
    .map(Number).filter((pid) => pid !== process.pid);
  return [...ownHolds(recordsFolder), ...others.flatMap((pid) => {
    const file = holdsFile(recordsFolder, pid);
    const kept = JSON.parse(readText(file) ?? '{}') as { boot?: string; holds?: Hold[] };
    // A number from before a restart is somebody else's now.
    if (kept.boot === bootId() && processAlive(pid)) return kept.holds ?? [];
    rmSync(file, { force: true });
    return [];
  })];
}
const recordFile = (recordsFolder: string): string => path.join(recordsFolder, 'closed-paths.json');
const readRecord = (recordsFolder: string): Made[] => JSON.parse(readText(recordFile(recordsFolder)) ?? '[]') as Made[];
const writeRecord = (recordsFolder: string, record: Made[]): void => replaceFile(recordFile(recordsFolder), JSON.stringify(record, null, 2), 0o600);

function present(file: string): boolean {
  return lstatSync(file, { throwIfNoEntry: false }) !== undefined;
}

// The ones the program could write otherwise. A hooks folder can be anywhere: `/dev/null` turns hooks
// off, and closing that would fail every command that writes to it.
export function withinReach(closed: ClosedPath[], mayWrite: string[]): ClosedPath[] {
  const open = mayWrite.map(realPlace);
  return closed.filter(({ path: name }) => [name, realPlace(name)].some((place) => [...mayWrite, ...open].some((folder) => isInside(place, folder))));
}

// The first link on the way from `root`, a real path, down to `file`, or null.
export function linkBeneath(root: string, file: string): string | null {
  if (!isInside(file, root)) return null;
  return followed(file).links.find((link) => link !== root && isInside(link, root)) ?? null;
}

function excludeFor(file: string, repository: Repository | null): Made['exclude'] {
  if (repository === null || !isInside(file, repository.top) || isInside(file, repository.shared)) return undefined;
  return { file: path.join(repository.shared, 'info/exclude'), line: `/${path.relative(repository.top, file).split(path.sep).join('/')}` };
}

// The missing folders above `file`, the highest first, so they go again when it does.
function missingAbove(file: string): string[] {
  const parent = path.dirname(file);
  return parent === file || present(parent) ? [] : [...missingAbove(parent), parent];
}

function removeExcludeLine({ file, line }: NonNullable<Made['exclude']>): void {
  const lines = (readText(file) ?? '').split('\n');
  const at = lines.lastIndexOf(line);
  if (at !== -1) writeFileSync(file, lines.toSpliced(at, 1).join('\n'));
}

// Whether a `.gitignore` made here now keeps something out of git: an agent the person ran in the project
// meanwhile installs packages beside it, and without it the next `git add -A` takes them all.
// Its lines are plain names, never patterns.
const hidesSomething = (file: string, text: string): boolean =>
  path.basename(file) === '.gitignore' && text.split('\n').some((name) => name !== '' && name !== '.gitignore' && present(path.join(path.dirname(file), name)));

// Only what is still as it was made: one the person has written in since is theirs.
function remove({ path: made, text, exclude }: Made): void {
  try {
    if (text === null) rmdirSync(made);
    else if (lstatSync(made).isFile() && readFileSync(made, 'utf8') === text && !hidesSomething(made, text)) unlinkSync(made);
  } catch {
    // Gone already, or a folder with something in it.
  }
  if (exclude !== undefined) removeExcludeLine(exclude);
}

// Takes away what no running program needs: at a program's end, and at the app's launch for what a crash
// left. A project's own stay until its last program ends, since its worktrees share one list of files git
// leaves out.
export function removeClosedPathsLeftBehind(recordsFolder: string): void {
  const held = holdsIn(recordsFolder);
  const isHeld = (made: Made): boolean => held.some(({ project, paths }) => project === made.project || paths.some((name) => isInside(name, made.path)));
  const record = readRecord(recordsFolder);
  const done = record.filter((made) => !isHeld(made));
  if (done.length === 0) return;
  // Last made, first removed: a folder is empty only once what was made in it is gone.
  for (const made of done.toReversed()) remove(made);
  writeRecord(recordsFolder, record.filter(isHeld));
}

// What has to be made for these paths, each folder before what is in it. Under a link nothing is made: it
// would be made wherever the link points.
function planned(closed: ClosedPath[], { project, repository }: Options): Made[] {
  const plan = new Map<string, Made>();
  for (const { path: file, made } of closed) {
    if (made === undefined || present(file)) continue;
    for (const folder of missingAbove(file)) plan.set(folder, { project, path: folder, text: null });
    if (made.kind === 'folder') plan.set(file, { project, path: file, text: null });
    else {
      const exclude = excludeFor(file, repository);
      const isNew = exclude !== undefined && excludeWith(readText(exclude.file) ?? '', exclude.line) !== null;
      plan.set(file, { project, path: file, text: made.text, ...(isNew ? { exclude } : {}) });
    }
  }
  return [...plan.values()];
}

function make({ path: file, text, exclude }: Made): void {
  if (text === null) {
    // There already when two paths lead to it, one through a link.
    mkdirSync(file, { recursive: true });
    return;
  }
  if (exclude !== undefined) {
    const lines = excludeWith(readText(exclude.file) ?? '', exclude.line);
    mkdirSync(path.dirname(exclude.file), { recursive: true });
    // Written into the file that is there: one moved into its place would open what is closed by name.
    if (lines !== null) writeFileSync(exclude.file, lines);
  }
  // Never through a link: `wx` refuses one that points at nothing, where a plain write would follow it.
  try {
    writeFileSync(file, text, { flag: 'wx' });
  } catch (error: unknown) {
    // A start in another process came first: the runner of another build, or another copy of the app.
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !lstatSync(file).isFile()) throw error;
  }
}

type Options = { project: string; repository: Repository | null; recordsFolder: string; mayWrite: string[] };

// Makes the ones that are missing. `giveBack` is for the program's end: they go when no
// program that runs needs them.
// `links` are the ones no mount can hold in place: a program that may write the folder a link is in can
// put a file of its own there.
export function makeClosedPaths(closed: ClosedPath[], options: Options): { giveBack: () => void; links: string[] } {
  const { project, recordsFolder, mayWrite } = options;
  const linkOf = new Map(closed.map((one) => [one, mayWrite.map((folder) => linkBeneath(folder, one.path)).find((link) => link !== null)]));
  const hold: Hold = { recordsFolder, project, paths: closed.map((one) => one.path) };
  holds.add(hold);
  const giveBack = (): void => {
    if (!holds.delete(hold)) return;
    shareHolds(recordsFolder);
    removeClosedPathsLeftBehind(recordsFolder);
  };
  try {
    shareHolds(recordsFolder);
    const plan = planned(closed.filter((one) => linkOf.get(one) === undefined), options);
    if (plan.length > 0) writeRecord(recordsFolder, [...readRecord(recordsFolder), ...plan]);
    plan.forEach(make);
    return { giveBack, links: [...new Set([...linkOf.values()].filter((link) => link !== undefined))] };
  } catch (error: unknown) {
    giveBack();
    throw error;
  }
}
