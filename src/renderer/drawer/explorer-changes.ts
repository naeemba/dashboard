import {
  changeTotals, type BranchChanges, type BranchPullRequest, type ChangedFile, type ChangeStatus, type ExplorerPlace,
} from '../../shared/drawer/changes';
import { NO_SESSIONS, type FileEntry } from '../../shared/drawer/drawer';
import { commentsOn, lineSpan, unsentIn, type LineComment } from './line-comments';
import { PULL_REQUEST_GLYPHS, PULL_REQUEST_WORDS } from '../../shared/board/pull-request-status';
import { drawerRows, rowEntry, SHOW_ALL, type DrawerRow, type ExplorerShows } from './drawer-rows';

// What Explorer shows of a branch (drawer-decision-14): which folder it stands in, the rows over its tree,
// and how the tree takes in what the branch changed. Decisions only; drawer-view.ts draws them and
// explorer-branch.ts reads them from main.

// The rows over the tree, walked by the arrows as the files are. `send` is there while a comment waits to
// be sent, `code` where VS Code can be opened, `pull` once the forge has named an open pull request.
export type HeadRow = { kind: 'place' | 'pull' | 'only' | 'send' | 'code'; name: string; detail: string };

const HEAD_KINDS: ReadonlySet<string> = new Set<HeadRow['kind']>(['place', 'pull', 'only', 'send', 'code']);
export function isHeadRow(row: DrawerRow | undefined): row is HeadRow {
  return row !== undefined && HEAD_KINDS.has(row.kind);
}

// Everything Explorer knows of the folder it stands in. `changes` is null until they are read, and in a
// folder git does not track. `folded` is the folders closed in the changed-only tree, which starts open.
export type BranchView = {
  root: string; changes: BranchChanges | null; pull: BranchPullRequest | null; comments: readonly LineComment[];
  only: boolean; folded: ReadonlySet<string>; code: boolean;
};

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

export function headRows({ root, changes, pull, comments, only, code }: BranchView): HeadRow[] {
  if (changes === null) return code ? [CODE_ROW] : [];
  const { added, removed } = changeTotals(changes.files);
  const waiting = unsentIn(comments, root, changes.branch).length;
  const status = pull?.status ?? null;
  return [
    { kind: 'place', name: changes.branch || 'detached HEAD', detail: `+${added} −${removed}` },
    ...(pull === null ? [] : [{
      kind: 'pull' as const, name: `Pull request #${pull.number}`, detail: status === null ? '' : `${PULL_REQUEST_GLYPHS[status]} ${PULL_REQUEST_WORDS[status]}`,
    }]),
    { kind: 'only', name: only ? 'Show every file' : 'Show changed files only', detail: plural(changes.files.length, 'changed file') },
    ...(waiting === 0 ? [] : [{ kind: 'send' as const, name: 'Send to agent', detail: plural(waiting, 'comment') }]),
    ...(code ? [CODE_ROW] : []),
  ];
}
const CODE_ROW: HeadRow = { kind: 'code', name: 'Open in VS Code', detail: '' };

// A name git gives as the entry a tree row stands for.
const changedEntry = (root: string, { name }: ChangedFile): FileEntry => ({ path: `${root}/${name}`, name });

// The files read off the disk with the ones the branch deleted put back, which the disk no longer has: once
// each, though the folder was read before the file went, or keeps one git was only told to stop tracking.
function withDeleted(files: readonly FileEntry[], { root, changes }: BranchView): FileEntry[] {
  const deleted = (changes?.files ?? []).filter((file) => file.status === 'deleted');
  const gone = new Set(deleted.map((file) => file.name));
  return [...files.filter((file) => !gone.has(file.name)), ...deleted.map((file) => changedEntry(root, file))];
}

// Every folder the changed files run through, less the ones closed by hand.
export function openChanged(files: readonly ChangedFile[], folded: ReadonlySet<string>): Set<string> {
  const folders = files.flatMap(({ name }) => {
    const parts = name.split('/').slice(0, -1);
    return parts.map((_part, index) => parts.slice(0, index + 1).join('/'));
  });
  return new Set(folders.filter((folder) => !folded.has(folder)));
}

// Explorer's rows on a project page. Filtering, only the matches; else the head rows, then the tree, each
// file followed by the comments on it, those whose file has no row between the two. Changed only, the tree
// is made of what git named, whatever the folders read so far and the settings hide. `read` is the folders
// `files` were read with: an open one is not among them while its read is on its way.
export function explorerRows(
  view: BranchView, files: readonly FileEntry[], open: ReadonlySet<string>, query: string, projectPath: string,
  whole: readonly FileEntry[] | null, shows: ExplorerShows, read: ReadonlySet<string> = open,
): DrawerRow[] {
  const changed = view.only && view.changes !== null ? view.changes.files : null;
  const listed = changed === null ? withDeleted(files, view) : changed.map((file) => changedEntry(view.root, file));
  const searched = changed === null ? whole && withDeleted(whole, view) : listed;
  const folders = changed === null ? open : openChanged(changed, view.folded);
  const rows = drawerRows('explorer', listed, folders, NO_SESSIONS, query, projectPath, searched, changed === null ? shows : SHOW_ALL);
  return query === '' ? [...headRows(view), ...looseComments(rows, view, files, read), ...withComments(rows, view)] : rows;
}

// Whether the folders are read again for these changes: a file has come or gone since the ones before.
// Nothing before is a tree only just read.
export function isRelisted(before: BranchChanges | null, now: BranchChanges | null): boolean {
  const comings = (changes: BranchChanges): string => changes.files.filter((file) => file.status !== 'modified').map((file) => `${file.status} ${file.name}`).sort().join('\n');
  return before !== null && now !== null && comings(before) !== comings(now);
}

const commentsHere = ({ root, changes, comments }: BranchView): LineComment[] => (
  commentsOn(comments, root, changes?.branch ?? '').sort((one, other) => one.from - other.from)
);

// The comments whose file is in no row: gone since, put back as it was, or a dot file the settings hide.
// They are still sent, so they are still there to read and delete. A changed file in a closed folder is
// only out of sight, and so is one in a folder just opened, until it is in `read`:
// `files` alone cannot tell it from one read with nothing in it to list.
function looseComments(rows: readonly DrawerRow[], view: BranchView, files: readonly FileEntry[], read: ReadonlySet<string>): DrawerRow[] {
  if (view.changes === null) return [];
  const listed = new Set(rows.flatMap((row) => (row.kind === 'file' ? [row.file.name] : [])));
  const unlisted = rows.flatMap((row) => (row.kind === 'folder' && (!row.open || !read.has(row.path)) ? [`${row.path}/`] : []));
  const isOutOfSight = (name: string): boolean => (
    changedFile(name, view.changes) !== undefined && (files.length === 0 || unlisted.some((folder) => name.startsWith(folder)))
  );
  return commentsHere(view).filter(({ name }) => !listed.has(name) && !isOutOfSight(name))
    .sort((one, other) => one.name.localeCompare(other.name)).map((comment) => ({ kind: 'comment', comment, depth: 0, loose: true }));
}

function withComments(rows: readonly DrawerRow[], view: BranchView): DrawerRow[] {
  const here = commentsHere(view);
  if (here.length === 0) return [...rows];
  return rows.flatMap((row): DrawerRow[] => {
    if (row.kind !== 'file') return [row];
    return [row, ...here.filter((comment) => comment.name === row.file.name).map((comment) => ({ kind: 'comment' as const, comment, depth: row.depth + 1 }))];
  });
}

// A `loose` one names its file, which no row over it does.
export function commentRowText(comment: LineComment, loose = false): { name: string; detail: string } {
  return { name: comment.text.split('\n')[0], detail: `${comment.sent ? 'sent · ' : ''}${loose ? `${comment.name} ` : ''}line ${lineSpan(comment)}` };
}

// How a row is marked, as VS Code marks one: a file with its letter and line counts, a folder by colour
// alone when anything under it changed.
export type RowChange = { status: ChangeStatus; letter: string; counts: string };
const LETTERS: Record<ChangeStatus, string> = { added: 'A', modified: 'M', deleted: 'D' };

export function rowChange(row: DrawerRow, changes: BranchChanges | null): RowChange | null {
  if (changes === null) return null;
  const file = rowChangedFile(row, changes);
  if (file === undefined && row.kind === 'folder') {
    return changes.files.some((file) => file.name.startsWith(`${row.path}/`)) ? { status: 'modified', letter: '', counts: '' } : null;
  }
  return file === undefined ? null : fileChange(file);
}

export function fileChange(file: ChangedFile): RowChange {
  const counts = [file.added > 0 ? `+${file.added}` : '', file.removed > 0 ? `−${file.removed}` : ''].filter(Boolean).join(' ');
  return { status: file.status, letter: LETTERS[file.status], counts };
}

export function changedFile(name: string | undefined, changes: BranchChanges | null): ChangedFile | undefined {
  return name === undefined ? undefined : changes?.files.find((file) => file.name === name);
}

// The changed file a row is. A folder is one when git tracks it as one entry: a submodule, or a link to a
// folder. A file deleted for a folder of its name to take its place has a row of its own.
export function rowChangedFile(row: DrawerRow, changes: BranchChanges | null): ChangedFile | undefined {
  if (row.kind !== 'folder') return changedFile(rowEntry(row)?.name, changes);
  const file = changedFile(row.path, changes);
  return file?.status === 'deleted' ? undefined : file;
}

// Where the highlight starts: the first row of the tree, past the rows over it, so Enter on a drawer just
// opened is a file's.
export function firstTreeRow(rows: readonly DrawerRow[]): number {
  return Math.max(0, rows.findIndex((row) => !isHeadRow(row) && row.kind !== 'comment'));
}

// The folder picked by hand, and the pane that had the keyboard then.
export type PlacePick = { root: string; focused: string };

// The folder Explorer stands in as it opens: the one picked, for as long as the same pane is focused and
// the folder is there; else what focusing that pane does to the folder last shown.
export function placeAtOpen(
  places: readonly ExplorerPlace[], focused: string, pick: PlacePick | undefined, shown: string, projectPath: string,
): string {
  if (pick?.focused === focused && places.some((place) => place.path === pick.root)) return pick.root;
  return placeAfterFocus(places, focused, shown, projectPath);
}

// The folder once another pane is focused with Explorer open: that worker's worktree, and otherwise the
// one it shows, so going to main to talk about a branch leaves the branch in sight. A folder removed
// meanwhile gives way to the checkout.
export function placeAfterFocus(places: readonly ExplorerPlace[], focused: string, shown: string, projectPath: string): string {
  const own = places.find((place) => place.checkout !== true && place.panes.includes(focused));
  return own?.path ?? (places.some((place) => place.path === shown) ? shown : projectPath);
}

// The branch whose pull request is asked for, or null with none to ask about: a detached HEAD, a
// repository with no remote to have one on, or the base's own checkout.
export function pullAskedFor(changes: BranchChanges | null): string | null {
  if (changes === null || changes.branch === '' || !changes.base.includes('/')) return null;
  return changes.base.slice(changes.base.indexOf('/') + 1) === changes.branch ? null : changes.branch;
}
