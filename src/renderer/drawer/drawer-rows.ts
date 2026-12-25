import { ranked } from '../../shared/app/fuzzy';
import { FILE_ROW_LIMIT, rankFiles, type FileMatch } from '../app/file-match';
import { baseName } from '../../shared/app/base-name';
import { clampIndex } from '../../shared/app/clamp-index';
import { DRAWER_TOOLS, type DrawerToolId, type FileEntry, type ListedSession, type SessionList, type SessionRecord } from '../../shared/drawer/drawer';
import { isActionOn } from '../../shared/features/features';
import { DRAWER_ACTIONS, drawerToolAction } from '../../shared/keys/drawer-actions';
import { isManagerPath } from '../../shared/manager/manager';
import type { Settings } from '../../shared/settings/settings';
import type { LineComment } from './line-comments';
import type { HeadRow } from './explorer-changes';
import { treeOrder } from './tree-order';

// What the drawer lists and what a key does in it. drawer-view.ts puts it on screen; every rule with a
// branch is here so it has a test.

// One line the arrows walk. The tool's heading is drawn by the view and is not a row: there is
// nothing to press Enter on.
// A file's depth is where it sits in the tree. Filtered, the list is flat matches, each its name then
// its folder, quick open's way. A comment sits under its file, or, `loose`, over the tree when its file has
// no row there, and a head row over the tree; both are explorer-changes.ts's.
export type DrawerRow =
  | { kind: 'folder'; path: string; name: string; depth: number; open: boolean; ignored?: true }
  | { kind: 'file'; file: FileEntry; depth: number }
  | { kind: 'match'; match: FileMatch<FileEntry> }
  | { kind: 'session'; session: ListedSession }
  | { kind: 'comment'; comment: LineComment; depth: number; loose?: true }
  | HeadRow
  | { kind: 'more' };

// What a session row says beside its label: the worktree it ran in when it was not the project's own
// checkout, so two workers on two cards read apart. The manager has no worktrees, so its rows say
// nothing there.
export function sessionDetail(session: SessionRecord, projectPath: string): string {
  if (isManagerPath(projectPath)) return '';
  return session.directory === projectPath ? 'project' : baseName(session.directory);
}

// What the Explorer lists of what git ignores and of dot files (drawer-decision-11).
export type ExplorerShows = Settings['explorer'];
export const SHOW_ALL: ExplorerShows = { showIgnored: true, showHidden: true };

// What the status bar says once an Explorer key has saved what it lists, so a key pressed by accident
// on a tree with nothing of that kind in view still says what changed.
export function showsNotice(setting: keyof ExplorerShows, shows: ExplorerShows): string {
  const kind = setting === 'showHidden' ? 'dot files' : 'ignored files';
  return shows[setting] ? `Explorer lists ${kind}` : `Explorer leaves out ${kind}`;
}

// A dot file or folder, or one inside a dot folder. On the manager's page a name's first part is one
// of its roots, ~/.claude among them: the page's whole point, never a hidden folder.
export function isDotted(name: string, onManager: boolean): boolean {
  return name.split('/').slice(onManager ? 1 : 0).some((part) => part.startsWith('.'));
}

// The entries the settings let the Explorer list. Leaving out an ignored folder's own entry leaves out
// its row too, as everything read inside it is ignored as well.
export function shownFiles(files: readonly FileEntry[], shows: ExplorerShows, onManager: boolean): readonly FileEntry[] {
  if (shows.showIgnored && shows.showHidden) return files;
  return files.filter((file) => (shows.showIgnored || file.ignored !== true) && (shows.showHidden || !isDotted(file.name, onManager)));
}

// How a row reads apart from an ordinary one: dimmed when git ignores it, slanted when its own name
// starts with a dot, so a file inside `.github` is not.
export function rowLook(row: DrawerRow, onManager: boolean): { ignored: boolean; dotted: boolean } {
  const name = rowName(row);
  if (name === undefined) return { ignored: false, dotted: false };
  const ignored = (row.kind === 'folder' ? row : rowEntry(row))?.ignored === true;
  return { ignored, dotted: baseName(name).startsWith('.') && isDotted(name, onManager) };
}

// The files as a tree: at each level its folders, an open one followed by what is in it, then its
// files, each group in treeOrder. A folder is one a file's path runs through or one listed as a folder,
// listed before what is in it is read; it is dimmed as its own entry is, when git ignores it.
export function fileTree(files: readonly FileEntry[], open: ReadonlySet<string>): DrawerRow[] {
  const ignored = new Set(files.filter((file) => file.ignored === true).map((file) => file.name));
  const rows: DrawerRow[] = [];
  function walk(prefix: string, depth: number): void {
    const inside = files.filter((file) => file.name.startsWith(prefix)).map((file) => ({ file, rest: file.name.slice(prefix.length) }));
    const folders = [...new Set(inside.filter(({ file, rest }) => rest.includes('/') || file.folder === true).map(({ rest }) => rest.split('/')[0]))];
    for (const name of folders.sort(treeOrder)) {
      const folder = prefix + name;
      rows.push({ kind: 'folder', path: folder, name, depth, open: open.has(folder), ...(ignored.has(folder) && { ignored: true as const }) });
      if (open.has(folder)) walk(`${folder}/`, depth + 1);
    }
    const here = inside.filter(({ file, rest }) => !rest.includes('/') && file.folder !== true);
    for (const { file } of here.sort((one, other) => treeOrder(one.rest, other.rest))) rows.push({ kind: 'file', file, depth });
  }
  walk('', 0);
  return rows;
}

// What the chosen tool lists, narrowed to what the filter matches.
//
// Explorer: the tree, or filtering, the best matches in quick open's order among `whole`, the project's
// every file quick open finds, never what git ignores (drawer-decision-9). Without it, on the manager's
// page, in a folder git cannot list (it answers none) or while it is on its way, among the files of the
// folders read so far that git does not ignore, closed ones included, so the search never walks ~/.claude.
// Either way, only what `shows` lets the tree list.
//
// Sessions, and Memory, the ones removed from it: the newest first, then Load more when older ones are
// left. Load more stays while filtering: the filter only searches the rows loaded so far, and the row
// is how to search further back. A Memory entry is found by its outcome too.
export function drawerRows(
  tool: DrawerToolId, files: readonly FileEntry[], open: ReadonlySet<string>, sessions: SessionList, query: string, projectPath: string,
  whole: readonly FileEntry[] | null = null, shows: ExplorerShows = SHOW_ALL,
): DrawerRow[] {
  if (tool === 'explorer') {
    const onManager = isManagerPath(projectPath);
    if (query === '') return fileTree(shownFiles(files, shows, onManager), open);
    const among = whole !== null && whole.length > 0 ? whole : files.filter((file) => file.folder !== true && file.ignored !== true);
    return rankFiles(shownFiles(among, shows, onManager), (file) => file.name, query, FILE_ROW_LIMIT)
      .map((match): DrawerRow => ({ kind: 'match', match }));
  }
  const sessionRows = ranked(sessions.rows, (session) => `${session.label} ${sessionDetail(session, projectPath)} ${session.report?.outcome ?? ''}`, query)
    .map((session): DrawerRow => ({ kind: 'session', session }));
  return [...sessionRows, ...(sessions.more ? [{ kind: 'more' } as const] : [])];
}

// Sessions and Memory both list sessions, from the one list the drawer reads for whichever shows.
export function listsSessions(tool: DrawerToolId): boolean {
  return tool !== 'explorer';
}

// What a Memory entry says of its session beside the label: the outcome its last report gave, and the
// pull request it named, or that it ended no turn on one.
export function memoryDetail(session: SessionRecord): { outcome: string; pullRequest: string } {
  return { outcome: session.report?.outcome ?? 'No report kept', pullRequest: session.report?.pullRequest ?? '' };
}

// Whether a session row shows the × that takes it into Memory: on Sessions, only a gone one, closed
// as its dot says. Delete asks of any row there, and a running one's refusal says where it runs.
export function showsRemove(tool: DrawerToolId, row: DrawerRow): boolean {
  return tool === 'sessions' && row.kind === 'session' && row.session.state === 'closed';
}

// The tools this page's drawer has, all but one whose feature is turned off there, and the one it shows:
// the tool asked for while it has it, else its first.
export const toolsOn = (project: string): DrawerToolId[] =>
  DRAWER_TOOLS.map(({ id }) => id).filter((id) => DRAWER_ACTIONS.some((entry) => entry.name === drawerToolAction(id) && isActionOn(entry, project)));
export function toolShown(tool: DrawerToolId, project: string): DrawerToolId {
  const tools = toolsOn(project);
  return tools.includes(tool) ? tool : tools[0];
}

// What a tool's key or a click on it in the rail does: shows that tool's panel, switches the shown
// panel to it, or hides the panel when that tool is the one showing, the rail left either way
// (drawer-decision-13). The drawer's own key, which names no tool, shows the tool last shown or hides it.
export function drawerToggle(isOpen: boolean, shown: DrawerToolId, pressed: DrawerToolId | null): 'open' | 'switch' | 'close' {
  if (!isOpen) return 'open';
  return pressed === null || pressed === shown ? 'close' : 'switch';
}

// The folders open once `folder` is opened or closed. Closing one closes every folder inside it too,
// so a closed folder's subfolders are not read again; a folder whose name only starts the same, `ab`
// beside `a`, is left as it was.
export function toggledFolders(open: ReadonlySet<string>, folder: string): Set<string> {
  if (!open.has(folder)) return new Set([...open, folder]);
  return new Set([...open].filter((inside) => inside !== folder && !inside.startsWith(`${folder}/`)));
}

// The folders open once a match is revealed in the tree: every folder its path runs through, added.
export function revealedFolders(open: ReadonlySet<string>, name: string): Set<string> {
  const parts = name.split('/').slice(0, -1);
  return new Set([...open, ...parts.map((_part, index) => parts.slice(0, index + 1).join('/'))]);
}

// The file or folder a file or match row stands for; a folder row, a session and Load more stand for none.
export function rowEntry(row: DrawerRow | undefined): FileEntry | undefined {
  if (row?.kind === 'file') return row.file;
  return row?.kind === 'match' ? row.match.item : undefined;
}

// The name a row is found by: a folder's path, a file's or match's name; a session and Load more have none.
export function rowName(row: DrawerRow | undefined): string | undefined {
  return row?.kind === 'folder' ? row.path : rowEntry(row)?.name;
}

// What the highlight keeps to as the rows are built again: a row's name, a session's or a comment's id,
// or a head row's kind, so a list read afresh keeps the row highlighted wherever a newer one moved it.
export function rowKey(row: DrawerRow | undefined): string | undefined {
  switch (row?.kind) {
    case 'session': return row.session.id;
    case 'comment': return row.comment.id;
    case 'place': case 'pull': case 'only': case 'send': case 'code': return `head:${row.kind}`;
    default: return rowName(row);
  }
}

// Where the row `key` names sits in the rows, or -1 while a file's folder is still being read.
export function rowIndexOf(rows: readonly DrawerRow[], key: string): number {
  return rows.findIndex((row) => rowKey(row) === key);
}

// Whether the sessions read again for their dots are drawn: only while Sessions still shows, no load
// asked for since has replaced them, and something in them changed, so a sweep with nothing new does
// not pull the list back to the highlight. A refresh takes no ticket of its own, so it never drops a
// load the person asked for, nor its error.
export function refreshDraws(showing: boolean, stale: boolean, next: SessionList, drawn: SessionList): boolean {
  return showing && !stale && JSON.stringify(next) !== JSON.stringify(drawn);
}

// Where the highlight lands once the rows are built again: on the row `sought` names when it is among
// them, a match revealed in the tree or the match highlighted when the whole project's list replaced
// the rows, else where it was, kept inside the rows. `found` says the sought row was there.
export function landedHighlight(rows: readonly DrawerRow[], sought: string | undefined, highlighted: number): { highlighted: number; found: boolean } {
  const found = sought === undefined ? -1 : rowIndexOf(rows, sought);
  return found === -1 ? { highlighted: clampIndex(highlighted, rows.length - 1), found: false } : { highlighted: found, found: true };
}

// The highlight as the filter's text changes. The first letter keeps the tree's row, `beforeFilter`, to
// come back to once the filter is emptied, by Backspace or Escape, and starts the search; any letter
// puts the highlight on the best match.
export function filterHighlight(
  filter: string, highlighted: number, beforeFilter: number | null,
): { highlighted: number; beforeFilter: number | null; starts: boolean } {
  if (filter === '') return { highlighted: beforeFilter ?? highlighted, beforeFilter: null, starts: false };
  return { highlighted: 0, beforeFilter: beforeFilter ?? highlighted, starts: beforeFilter === null };
}

// Left and Right in the tree, as a file manager's: Right opens a closed folder and steps into an open
// one, Left closes an open folder and steps out of anything else to the folder holding it. Returns the
// folder to open or close, if any, and the row to highlight.
export function treeStep(rows: readonly DrawerRow[], index: number, key: 'left' | 'right'): { toggle: string | null; highlight: number } {
  const row = rows[index];
  const stay = { toggle: null, highlight: index };
  if (row === undefined || (row.kind !== 'folder' && row.kind !== 'file')) return stay;
  if (key === 'right') {
    if (row.kind !== 'folder') return stay;
    if (!row.open) return { toggle: row.path, highlight: index };
    // An open folder of the manager's can be empty, or not read yet: then there is nothing to step into.
    const below = rows[index + 1];
    return below !== undefined && 'depth' in below && below.depth > row.depth ? { toggle: null, highlight: index + 1 } : stay;
  }
  if (row.kind === 'folder' && row.open) return { toggle: row.path, highlight: index };
  for (let above = index - 1; above >= 0; above -= 1) {
    const parent = rows[above];
    if (parent.kind === 'folder' && parent.depth === row.depth - 1) return { toggle: null, highlight: above };
  }
  return stay;
}

type DrawerKey =
  'close' | 'clear' | 'tool' | 'show' | 'resize' | 'next' | 'previous' | 'act' | 'rename' | 'remove' | 'left' | 'right' | 'swallow' | 'ignore';

// What a keystroke in the drawer does. The drawer's own key closes it and a tool's key does what
// drawerToggle says, both read before the modifier guard because they are modified keys (keys-rule-1);
// so are Explorer's own keys for what it lists, the drawer's wider and narrower keys, and Tab, which
// would drop focus into the pane behind.
// F2 renames only a session: a file's name is its path. Left and Right walk the tree only while the
// filter is empty: with text in it the files are a flat list and the arrows move the caret, and Escape
// empties it rather than closing the drawer. Delete takes a Sessions row into Memory while the filter
// is empty, since with text in it Delete edits the text; `removes` says Sessions is the tool shown. On a
// comment under a file it deletes the comment.
export type DrawerKeyFlags = {
  modified: boolean; isToggle: boolean; isTool: boolean; filtering: boolean; isShow: boolean; isResize: boolean; removes?: boolean;
};
export function drawerKey(
  key: string, row: DrawerRow | undefined, { modified, isToggle, isTool, filtering, isShow, isResize, removes = false }: DrawerKeyFlags,
): DrawerKey {
  if (isToggle) return 'close';
  if (isTool) return 'tool';
  if (isShow) return 'show';
  if (isResize) return 'resize';
  if (key === 'Tab') return 'swallow';
  if (modified) return 'ignore';
  switch (key) {
    case 'Escape': return filtering ? 'clear' : 'close';
    case 'ArrowDown': return 'next';
    case 'ArrowUp': return 'previous';
    case 'ArrowLeft': return filtering ? 'ignore' : 'left';
    case 'ArrowRight': return filtering ? 'ignore' : 'right';
    case 'Enter': return row === undefined ? 'swallow' : 'act';
    case 'F2': return row?.kind === 'session' ? 'rename' : 'ignore';
    case 'Delete': return !filtering && (row?.kind === 'comment' || (removes && row?.kind === 'session')) ? 'remove' : 'ignore';
    default: return 'ignore';
  }
}

// What the open drawer does when another page comes in front. Open or closed is one value for the
// whole app (drawer-decision-4), so a tab switch never closes it: it lists the new page instead, or,
// on a project whose folder has gone, is put out of sight until a page it can list is in front again.
// Closed, or with the same page still in front, nothing changes.
export function drawerFollows<T>(open: boolean, shown: T | null, front: T | null): 'keep' | 'show' | 'conceal' {
  if (!open || front === shown) return 'keep';
  return front === null ? 'conceal' : 'show';
}
