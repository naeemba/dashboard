import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { BOARD_FOLDER, boardFolderSnapshot, boardFolderTexts, boardFolderStamp, readBoardFolder, readCardRecord, writeBoardFolder, type StoredBoard } from './board-files';
import { byPlace, storedOrder } from './card-order';
import { boardColumnNames, settingsFor } from './column-files';
import { DASHBOARD_FOLDER_NAME, dashboardPath } from '../app/dashboard-folder';
import { readText } from '../app/missing-file';
import { BROKEN_SUFFIX, setAsidePath } from '../app/set-aside';
import { TEMPORARY_SUFFIX } from '../app/replace-file';
import { rewritesStaleSeededDocsAt } from './seeded-docs-checkout';
import { worktreeCheckoutOf } from './linked-worktree';
import { isRecord } from '../../shared/app/is-record';
import {
  backlogColumnIndex,
  cardById,
  DEFAULT_PRIORITY,
  emptyBoard,
  isCommentBody,
  isPriority,
  isPullRequestNumber,
  isTitle,
  newColumn,
  spelledIn,
  unlistedColumn,
  withoutEmptyShipColumn,
  type Board,
  type Card,
  type CardComment,
  type Column,
} from '../../shared/board/board';
import { MANAGER_PROJECT, isManagerPath } from '../../shared/manager/manager';
import { storedMilestone } from '../../shared/board/milestones';
import type { BoardRead } from '../../shared/app/bridge';

// The board as it was kept until each card got a file of its own: the whole board in one file. Still
// read, forever — every project the app has ever opened has one until its board is next written, and
// that write is what moves it into the folder below (writeBoard says how). Never written again.
export const BOARD_FILE = 'board.json';
// Both, relative to the project — the shape git reports and git compares, as opposed to the absolute
// paths boardPath and boardFolderPath join. One spelling, so a second copy in another module cannot
// drift from this one the day .dashboard is renamed.
export const BOARD_FILE_PATH = `${DASHBOARD_FOLDER_NAME}/${BOARD_FILE}`;
export const BOARD_FOLDER_PATH = `${DASHBOARD_FOLDER_NAME}/${BOARD_FOLDER}`;
// What `git add -A --`, `git diff --cached --` and `git commit --` are handed to take in a board change
// and nothing else: the old file (its removal, the first time a board is written) and every file in the
// folder, but not a `.broken` file set aside or a write's temporary file. Naming the two paths outright
// does not work — git refuses a path that matches nothing, and after the first write board.json is gone.
// A git pathspec's `*` crosses `/`, so the one pattern covers both.
export const BOARD_PATHSPECS = [
  `${DASHBOARD_FOLDER_NAME}/board*`,
  `:(exclude)${DASHBOARD_FOLDER_NAME}/board*${BROKEN_SUFFIX}`,
  `:(exclude)${DASHBOARD_FOLDER_NAME}/board*${TEMPORARY_SUFFIX}`,
] as const;

// The first line of both seeded files. A file is rewritten only when its version is lower than this one
// or it has none, so a build older than the text on origin never pushes its own text back over it, and
// an edit to a file the app wrote is kept until a later version. Raise it with any change to either
// text, or the change never reaches a project that has the old one; a test pins the two together.
export const SEEDED_DOCS_VERSION = 3;
const VERSION_LINE = `<!-- .dashboard docs version ${SEEDED_DOCS_VERSION}, written by the Dashboard app -->`;

// The version a seeded file's text carries, 0 for none: every text seeded before there was a version.
function seededDocsVersion(text: string): number {
  const match = /^<!-- \.dashboard docs version (\d+),/.exec(text);
  return match === null ? 0 : Number(match[1]);
}

// Exported so a test can pin this repo's own checked-in `.dashboard` copies against it: a change to this
// text rewrites them at the next board read, and the pin makes that rewrite part of the same commit.
export const EXPLANATION_FOR_AGENTS = `${VERSION_LINE}
# .dashboard

This folder holds the project's kanban board, shown in the Dashboard app under Ctrl+B: \`board/\`, one
file per card, or \`board.json\` in a project the app has not written to since.

Change it with the board command, never by editing those files; an agent's edit of one is refused by
the \`board guard\` hook the app installs. Every pane the app opens carries \`DASHBOARD_BOARD\`, its path:

    node "$DASHBOARD_BOARD"          prints what it takes
    node "$DASHBOARD_BOARD" list     every card but Done and Cancelled, with the id the others want

No git pull, commit or push is needed before or after a board command: it syncs the board with
the project's remote itself.
`;

export const EXPLANATION_FOR_PEOPLE = `${VERSION_LINE}
# .dashboard

Project state for the Dashboard app. \`board/\` holds this project's kanban board, one file per card
(\`board.json\` in a project the app has not written to since), and
\`notes.md\` — if it is here — is the project's page of free text, for what is not a card.

Commit it if the board belongs to the team; add \`.dashboard/\` to \`.gitignore\` if it is yours alone.

\`CLAUDE.md\` beside this file tells an agent how to change the board.
`;

// Each explanation file the app seeds, by its path in the project, with the text it is to hold. The
// paths are git's, relative and with `/`, so the sync can hand them to git as they are.
export const SEEDED_FILES: Readonly<Record<string, string>> = {
  [`${DASHBOARD_FOLDER_NAME}/CLAUDE.md`]: EXPLANATION_FOR_AGENTS,
  [`${DASHBOARD_FOLDER_NAME}/README.md`]: EXPLANATION_FOR_PEOPLE,
};

// Which project a directory belongs to. The command line is pointed at a project by the directory you
// run it from, and an agent that has `cd src` first is still working the same project: without this,
// `board add` there seeds a second `.dashboard` under src/ and writes the card into it — a real id
// printed back, a card on no board anyone looks at, and an untracked folder in `git status`.
//
// The nearest board above you wins, and a project that has no board yet falls back to the repository,
// which is the same root the app itself opens a project at. Neither found, the answer is null and the
// command refuses: run from a plain terminal in ~/Downloads, a guessed board there would be a card on
// a board nobody looks at. Every project the app opens is seeded a board, so its panes always find one.
// The climb stops at the home directory and never looks inside it, so a `board` command run
// somewhere under $HOME that is neither a repository nor has a board of its own cannot climb past
// $HOME into the manager's own .dashboard (dashboard-folder.ts puts its board there) and
// write a stray card into it.
// Called directly on the home directory the loop body never runs and the answer is null;
// isManagerHomeDirectory below is still asked first, so that case is refused with its own line.
// A linked worktree with no board of its own is its checkout's: a project that does not commit
// .dashboard/ has none in its worktrees, and its workers' `board show <id>` read an empty board there
// and answered `no card with id`. A checkout that is not at the path the worktree records (moved
// without `git worktree repair`, or not mounted here) leaves the worktree its own, so no card is
// written into a folder nobody looks in. `checkoutOf` is recordedCheckoutOf where the answer decides what
// an agent may do.
export function projectRoot(directory: string, checkoutOf = worktreeCheckoutOf): string | null {
  const home = homedir();
  for (let at = resolve(directory); at !== dirname(at) && at !== home; at = dirname(at)) {
    if (existsSync(join(at, DASHBOARD_FOLDER_NAME))) return at;
    if (existsSync(join(at, '.git'))) {
      const checkout = checkoutOf(at);
      return checkout !== undefined && existsSync(join(checkout, '.git')) ? checkout : at;
    }
  }
  return null;
}

// Whether a directory is the home directory itself. projectRoot's climb never looks inside $HOME,
// but called directly on $HOME it still answers with it, so board-cli-entry checks this before
// opening a board at all — running the command from $HOME refuses instead of seeding the manager's
// .dashboard with a stray project.
export function isManagerHomeDirectory(directory: string): boolean {
  return resolve(directory) === homedir();
}

// Which folder is dashboard-folder.ts's to decide: the manager's board has no
// project to sit in and goes in the home directory.
export function boardPath(projectPath: string): string {
  return dashboardPath(projectPath, BOARD_FILE);
}

export function boardFolderPath(projectPath: string): string {
  return dashboardPath(projectPath, BOARD_FOLDER);
}

// Every board folder read in rounds, for keepBoardFolders: the manager's and the open projects'
// (board-decision-29). The manager's goes by its page's empty path: its folder, MANAGER_FOLDER, is
// ~/.dashboard already, and taken for a project's path names a board that is not there.
export function boardFoldersInUse(projectPaths: readonly string[]): string[] {
  return [MANAGER_PROJECT.path, ...projectPaths].map(boardFolderPath);
}

// Whether a project has a board of either kind on disk, read or not.
export function hasBoard(projectPath: string): boolean {
  return existsSync(boardPath(projectPath)) || existsSync(boardFolderPath(projectPath));
}

// The columns a board is read with. A project's are whatever parseBoard left; the manager's lose the
// empty Ship column, since there is no repository behind that page to make a worktree in.
function withManagerColumns(projectPath: string, board: Board): Board {
  return isManagerPath(projectPath) ? withoutEmptyShipColumn(board) : board;
}

// undefined rather than a default, for the four fields that mean "nobody knows". A blank string is
// the same as absent: a hand-written `"branch": ""` should not draw an empty badge on the card.
function optionalText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

// A card with a blank title is dropped, not kept: it would draw as a 4px strip you cannot read but
// can still select and delete.
function parseCard(value: unknown, makeId: () => string): Card | null {
  if (!isRecord(value) || !isTitle(value.title)) return null;
  return {
    id: typeof value.id === 'string' ? value.id : makeId(),
    title: value.title,
    notes: typeof value.notes === 'string' ? value.notes : '',
    // A card written without one, or with a word that is not a priority, gets DEFAULT_PRIORITY. Only the title is
    // worth dropping a card over.
    priority: isPriority(value.priority) ? value.priority : DEFAULT_PRIORITY,
    // Repaired after the whole board is read, not here: whether an id names a real card cannot be
    // known while the cards are still being parsed one at a time.
    parent: typeof value.parent === 'string' ? value.parent : null,
    // Kept as written, not checked against a date format. relativeAge says nothing about text it
    // cannot parse, so `"createdAt": "last tuesday"` costs the line on the card and nothing else.
    createdAt: optionalText(value.createdAt),
    updatedAt: optionalText(value.updatedAt),
    branch: optionalText(value.branch),
    pullRequest: isPullRequestNumber(value.pullRequest) ? value.pullRequest : undefined,
    assignee: optionalText(value.assignee),
    agent: optionalText(value.agent),
    milestone: storedMilestone(value.milestone),
    comments: parseComments(value.comments),
  };
}

// undefined rather than an empty list, so a card that has never been commented on is written back
// without the field — a board from before comments existed round-trips as the file it was.
//
// A comment with no body is dropped rather than kept: it would draw as a blank line in the trail with
// a date beside it.
function parseComments(value: unknown): CardComment[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const comments = value.flatMap((entry): CardComment[] => (isRecord(entry) && isCommentBody(entry.body)
    ? [{ at: optionalText(entry.at), body: entry.body.trim() }]
    : []));
  return comments.length === 0 ? undefined : comments;
}

function parseColumn(value: unknown, makeId: () => string): Column | null {
  if (!isRecord(value) || typeof value.name !== 'string') return null;
  const cards = Array.isArray(value.cards) ? value.cards : [];
  return newColumn(value.name, cards.map((card) => parseCard(card, makeId)).filter((card): card is Card => card !== null));
}

// A hand-edited file can say three things the rest of the code cannot survive: two cards sharing an
// id, a parent naming a card that is not there, and a ring where a card is its own ancestor. All are
// repaired rather than rejected — throwing would send readBoard down the salvage path and cost
// someone every card over one bad id.
//
// The duplicate goes first, because everything after it looks a card up by id. Copying the block
// above is how a similar card gets hand-written, and that copies the id with it: without this, `d` on
// either copy deletes both, and the confirmation names only one. The second copy is the one given a
// fresh id, so a `parent` naming the first keeps working.
//
// ponytail: walks up from each card, O(cards × depth). A board deep enough for that to show is a
// board nobody can read anyway.
function repairCards(columns: Column[], makeId: () => string): Column[] {
  const taken = new Set<string>();
  const unique = columns.map((column) => ({
    ...column,
    cards: column.cards.map((card) => {
      if (!taken.has(card.id)) {
        taken.add(card.id);
        return card;
      }
      // Into `taken` as well: a generated id can land on one a later card already carries, and
      // without this that later card keeps it and the pair this function exists to split is back.
      const fresh = makeId();
      taken.add(fresh);
      return { ...card, id: fresh };
    }),
  }));

  const cards = unique.flatMap((column) => column.cards);
  const byId = new Map(cards.map((card) => [card.id, card]));

  function isSafe(card: Card): boolean {
    const seen = new Set<string>([card.id]);
    let parentId = card.parent;
    while (parentId !== null) {
      if (seen.has(parentId)) return false;
      const parent = byId.get(parentId);
      if (parent === undefined) return false;
      seen.add(parentId);
      parentId = parent.parent;
    }
    return true;
  }

  const broken = new Set(cards.filter((card) => !isSafe(card)).map((card) => card.id));
  if (broken.size === 0) return unique;
  return unique.map((column) => ({
    ...column,
    cards: column.cards.map((card) => (broken.has(card.id) ? { ...card, parent: null } : card)),
  }));
}

// The ids a parse gives cards the file holds without one, or with one another card already has: the
// same for the same bytes. The screen's board and the read a save replays onto are two parses of one
// file, and with a random id each they would name the hand-written card differently, so a rename of
// it on the board is dropped as an edit to a card that is not there. The counter keeps two such cards
// apart, and repairCards splits a generated id that lands on one the file already uses.
function idsFor(text: string): () => string {
  let digest: string | undefined;
  let count = 0;
  return () => {
    digest ??= createHash('sha256').update(text).digest('hex').slice(0, 16);
    return `${digest}-${++count}`;
  };
}

// Throws rather than falling back, so readBoard can tell "nothing here made sense" apart from "no
// file at all" and only salvage the former.
export function parseBoard(text: string, makeId: () => string = idsFor(text)): Board {
  const stored: unknown = JSON.parse(text);
  if (!isRecord(stored) || !Array.isArray(stored.columns)) throw new Error('Not a board');
  const columns = stored.columns
    .map((column) => parseColumn(column, makeId))
    .filter((column): column is Column => column !== null);
  if (columns.length === 0) throw new Error('No columns');
  return { columns: repairCards(columns, makeId) };
}

// The board from its folder, and from board.json too when both are there. That happens when a write
// stopped between the cards and the old file's removal, and when a branch that still edits board.json
// merges into one that has moved on: either way the folder is the newer copy, and a card only the old
// file has is kept, at the bottom of its column, so no card is lost to the move.
//
// columns.json names the columns in order, and a board that names none has the former ones. A card
// naming a column the board does not have gets that column, unlisted, after the others: one taken off
// the board with the card still in it, or a hand-written card. A card naming no column waits in Backlog,
// or where a new card goes on a board without one. Inside a column the cards go by their `order`, then
// by id, so two cards two branches both put on top come out the same way on every machine.
function folderBoard(stored: StoredBoard, legacy: Board | null): Board {
  const makeId = idsFor(stored.text);
  const listed = boardColumnNames(stored.columns ?? legacy?.columns.map((column) => column.name) ?? [], stored.settings,
    new Set(stored.cards.map((card) => card.column)));
  const columns = listed.map((name) => newColumn(name, [], settingsFor(stored.settings, name)));
  const unplaced = columns[backlogColumnIndex({ columns })];
  function columnFor(written: string): Column {
    const name = spelledIn(columns.map((column) => column.name), written);
    const found = columns.find((column) => column.name === name);
    if (found !== undefined) return found;
    const unlisted = unlistedColumn(name, []);
    columns.push(unlisted);
    return unlisted;
  }
  const placed = stored.cards.flatMap((record) => {
    const card = parseCard(record, makeId);
    if (card === null) return [];
    const column = typeof record.column === 'string' ? columnFor(record.column) : unplaced;
    return [{ card, id: card.id, column, order: storedOrder(record.order) ?? Number.POSITIVE_INFINITY }];
  });
  placed.sort(byPlace);
  for (const { card, column } of placed) column.cards.push(card);
  const present = new Set(placed.map((entry) => entry.card.id));
  for (const column of legacy?.columns ?? []) {
    const missing = column.cards.filter((card) => !present.has(card.id));
    if (missing.length > 0) columnFor(column.name).cards.push(...missing);
  }
  const board = { columns: repairCards(columns, makeId) };
  return stored.problem === undefined ? board : { ...board, problem: stored.problem };
}

// A missing file is the ordinary "no board yet" case: nothing is salvaged. A file that exists but
// cannot be parsed is different — those bytes are the only copy of someone's cards, so they are moved
// aside rather than overwritten by the next save. Once moved, the next read takes the ordinary
// no-file path, so this only ever fires once per damaged file.
//
// Every other reason the read can fail is a failure and is thrown. Answer an EMFILE or an EIO with an
// empty board and the board draws with no cards and nothing in the status bar; the next card you add
// is saved over the forty that are still sitting on disk.
//
// Without `salvage`, nothing is moved: a damaged file is skipped, left under its own name, and named in
// brokenFiles on every read until it is fixed. That is the read for a write that gets committed — the
// `board` command and card.move — which refuses whenever brokenFiles is not empty. A rename there
// would take the tracked file away, so the second read would come back clean and the next `git add -A`
// would commit that card as deleted.
export function readBoard(projectPath: string, salvage = true): BoardRead {
  const read = readStoredBoard(projectPath, salvage);
  return { ...read, board: withManagerColumns(projectPath, read.board ?? emptyBoard()) };
}

// A look at a board without taking charge of it, for the manager's counts and activity. Nothing is
// written: no folder is made, no explanation files are seeded, and a damaged file stays exactly where
// it is. readBoard moves a damaged file aside and the board screen says so — let a background look do
// it first and nobody is told, and the board screen then opens empty with no message.
// Null when there is nothing to count: no file, a file that will not parse, or one that cannot be read.
//
// A card file that will not parse is skipped by a look, not counted, and left where it is. A board.json
// that will not parse is null even beside a folder: a save from the screen is based on this look, and
// one based on the folder alone would remove that file, the only copy of the cards it holds.
// `whole` makes any file that will not parse null too, for a reader that takes a card it cannot find
// as deleted: the pane queue's drain drops a queued start whose card is not on the board.
export function peekBoard(projectPath: string, whole = false): Board | null {
  try {
    const { board, brokenFiles } = readStoredBoard(projectPath, false);
    if (board === null || brokenFiles.includes(boardPath(projectPath)) || (whole && brokenFiles.length > 0)) return null;
    return withManagerColumns(projectPath, board);
  } catch {
    return null;
  }
}

// One card, for a reader with no use for the rest of the board. Like peekBoard it writes nothing, and
// null is a card that is not there or cannot be read.
export function peekCard(projectPath: string, id: string): Card | null {
  try {
    const record = readCardRecord(boardFolderPath(projectPath), id);
    if (record !== null) return parseCard(record, () => id);
    const legacy = readBoardFile(projectPath, false).board;
    return legacy === null ? null : cardById(legacy, id) ?? null;
  } catch {
    return null;
  }
}

// A project's board for a reader that asks again every few seconds: read again only when its folder
// changed. A board that could not be read is null and not kept, as that can pass with no change on disk.
// `forget` is for a caller that found a card file saved in place, which changes no folder: the next
// answer is read again.
export function boardsWhenChanged(): { boardOf: (projectPath: string) => Board | null; forget: (projectPath: string) => void } {
  const known = new Map<string, { stamp: string; board: Board }>();
  const boardOf = (projectPath: string): Board | null => {
    try {
      // Before the read, so a change between the two is read next time.
      const stamp = boardFolderStamp(boardFolderPath(projectPath), boardPath(projectPath));
      const last = known.get(projectPath);
      if (last !== undefined && last.stamp === stamp) return last.board;
      const { board } = readBoard(projectPath);
      if (stamp !== null) known.set(projectPath, { stamp, board });
      return board;
    } catch {
      return null;
    }
  };
  return { boardOf, forget: (projectPath) => { known.delete(projectPath); } };
}

// Null for the board when there is none at all. Without `salvage`, a board.json that will not parse
// is left where it is and named in brokenFiles instead of being moved aside.
function readStoredBoard(projectPath: string, salvage: boolean): { board: Board | null; brokenFiles: string[] } {
  const legacy = readBoardFile(projectPath, salvage);
  const stored = readBoardFolder(boardFolderPath(projectPath), salvage);
  if (stored === null) return legacy;
  return { board: folderBoard(stored, legacy.board), brokenFiles: [...legacy.brokenFiles, ...stored.brokenFiles] };
}

function readBoardFile(projectPath: string, salvage: boolean): { board: Board | null; brokenFiles: string[] } {
  const filePath = boardPath(projectPath);
  const text = readText(filePath);
  if (text === null) return { board: null, brokenFiles: [] };
  try {
    return { board: parseBoard(text), brokenFiles: [] };
  } catch {
    if (!salvage) return { board: null, brokenFiles: [filePath] };
    const brokenFile = setAsidePath(filePath);
    // A rename that fails leaves the damaged bytes where they are, so it is one of the read failures
    // the header is about and goes out the same door.
    renameSync(filePath, brokenFile);
    return { board: null, brokenFiles: [brokenFile] };
  }
}

// Every byte of the board as it is on disk, old file and folder both, as one string; null when there
// is no board at all. Only ever compared with another snapshot — it is how the watcher tells the app's
// own write from somebody else's.
export function boardSnapshot(projectPath: string): string | null {
  const legacy = readText(boardPath(projectPath));
  const folder = boardFolderSnapshot(boardFolderPath(projectPath));
  return legacy === null && folder === null ? null : `${legacy ?? ''}\0\0${folder ?? ''}`;
}

// Every file of the board by its path in the project, board.json included.
export function boardTexts(projectPath: string): Map<string, string> {
  const texts = new Map<string, string>();
  const legacy = readText(boardPath(projectPath));
  if (legacy !== null) texts.set(BOARD_FILE_PATH, legacy);
  for (const [path, text] of boardFolderTexts(boardFolderPath(projectPath))) texts.set(`${BOARD_FOLDER_PATH}/${path}`, text);
  return texts;
}

// Answers with the snapshot of what it wrote. Main keeps the last of them per project and compares them against
// what the folder watcher finds, which is how the app's own saves are told apart from the command
// line's — without it every keystroke on the board would come back as somebody else's change and
// redraw the board out from under the selection.
//
// Unlike reading, a failed write is reported. Swallowing it would show cards on screen that are not
// on disk, and the next launch would silently lose them.
//
// Every file goes through replaceFile, so each is replaced whole or not at all, and only the files whose
// bytes change are written — a move rewrites the card that moved. A project still on board.json moves
// to the folder here, in one step: every card is written to its own file first and only then is the
// old file removed, so a write that stops part way leaves both, which readStoredBoard reads as one.
//
// The snapshot comes from the bytes written, not a read back: the same string boardSnapshot reads,
// with board.json gone.
export function writeBoard(projectPath: string, board: Board): string {
  const folder = writeBoardFolder(boardFolderPath(projectPath), board.columns);
  rmSync(boardPath(projectPath), { force: true });
  return `\0\0${folder}`;
}

// The files `changed` names moved from `folder` into the project, and those `folder` does not have removed:
// in that order, so a card given a new path is never off the disk. False, with nothing moved, when one is no
// longer as `expected` has it: a save was made since. Renames, not writes, whose flush would hold main for
// each card; so `folder` is on the project's own disk.
export function moveBoardFiles(folder: string, projectPath: string, changed: readonly string[], expected: ReadonlyMap<string, string>): boolean {
  if (changed.some((file) => readText(join(projectPath, file)) !== (expected.get(file) ?? null))) return false;
  const [moved, removed] = [true, false].map((isThere) => changed.filter((file) => existsSync(join(folder, file)) === isThere));
  for (const file of moved) {
    mkdirSync(dirname(join(projectPath, file)), { recursive: true });
    renameSync(join(folder, file), join(projectPath, file));
  }
  for (const file of removed) rmSync(join(projectPath, file), { force: true });
  return true;
}

// Seed, then read. Both callers that open a board — the app's board:read and the command line — want
// exactly this, and seeding is a convenience: writing the two explanation files must never cost
// someone a board.json that is sitting right there and perfectly readable, so a read-only folder
// loses the docs and keeps the cards.
//
// The manager's board gets the folder and not the files. Both files describe a project's board and the
// `board` command that moves its cards, and that command refuses to run in the home directory — an
// agent reading them there would be told how to do something it cannot. The folder is still made, so
// the watch main starts after this read has something to watch.
//
// `reseeded` says an explanation file was rewritten, which a board git tracks has to sync.
export function openBoard(projectPath: string, salvage = true): BoardRead & { reseeded: boolean } {
  let reseeded = false;
  try {
    if (isManagerPath(projectPath)) mkdirSync(dirname(boardPath(projectPath)), { recursive: true });
    else reseeded = seedBoardDirectory(projectPath);
  } catch {
    // No explanation files this time.
  }
  return { ...readBoard(projectPath, salvage), reseeded };
}

// Each file is the app's, and is written whenever it is missing or older than SEEDED_DOCS_VERSION.
// Written once and never again, as it used to be, left 23 projects telling an agent to edit board.json
// by hand, an edit the board guard now refuses, so the agent lost a turn to the guard on every board.
// A file with no version line is rewritten, edited or not: the texts seeded before there was one carry
// none, so an edit of one cannot be told from one of them. What an agent should know about a project
// goes in that project's own CLAUDE.md. The folder existing is not enough
// to skip the walk: writeBoard makes it too, and a repo that keeps board.json in git often does not
// keep the docs beside it — clone one of those and the folder arrives with no CLAUDE.md in it, leaving
// an agent working in there nothing that names the command.
//
// Answers whether it wrote one. In a project that commits them the rewrite is a change on disk, and
// the board's sync commits it to origin's default branch beside the cards (board-sync-git.ts), so the
// caller that seeded asks for a sync even when no card changed.
//
// A doc that is there and stale is rewritten only when the folder is on origin's default branch
// (seeded-docs-checkout.ts says why), or when `force` says the caller knows it is; a missing one always is.
export function seedBoardDirectory(projectPath: string, force = false): boolean {
  mkdirSync(join(projectPath, DASHBOARD_FOLDER_NAME), { recursive: true });
  const stale = staleSeededFiles(projectPath, Object.keys(SEEDED_FILES));
  const missing = stale.filter((file) => !existsSync(join(projectPath, file)));
  const rewrites = missing.length < stale.length && (force || rewritesStaleSeededDocsAt(projectPath));
  const written = rewrites ? stale : missing;
  for (const file of written) writeFileSync(join(projectPath, file), SEEDED_FILES[file]);
  return written.length > 0;
}

// Which of `files` (keys of SEEDED_FILES) in `projectPath` are missing or older than this build's text.
// Never through a symbolic link, the file or the .dashboard folder: a repository that commits one there
// would have the write follow it and overwrite the file it points at, anywhere on the machine.
export function staleSeededFiles(projectPath: string, files: readonly string[]): string[] {
  const isLink = (path: string) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() === true;
  if (isLink(join(projectPath, DASHBOARD_FOLDER_NAME))) return [];
  return files.filter((file) => {
    const path = join(projectPath, file);
    if (isLink(path)) return false;
    const text = readText(path);
    return text === null || seededDocsVersion(text) < SEEDED_DOCS_VERSION;
  });
}

// The seeded docs as they stand, by path, null for one that is not there: taken before a read that may
// seed, so a write refused afterwards can put back what that read wrote (putBackSeededDocs).
export function seededDocsNow(projectPath: string): Record<string, string | null> {
  return Object.fromEntries(Object.keys(SEEDED_FILES).map((file) => [file, readText(join(projectPath, file))]));
}

// Each doc the read wrote back to what `before` held: removed when it was not there, its old text when
// it was. Only a file holding exactly the app's text that it did not hold before, so nothing a person
// wrote since, and no link the seeding skipped, is touched.
export function putBackSeededDocs(projectPath: string, before: Record<string, string | null>): void {
  for (const [file, text] of Object.entries(before)) {
    const path = join(projectPath, file);
    if (text === SEEDED_FILES[file] || readText(path) !== SEEDED_FILES[file]) continue;
    if (text === null) rmSync(path, { force: true });
    else writeFileSync(path, text);
  }
}
