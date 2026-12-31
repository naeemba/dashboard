import { existsSync, readdirSync, renameSync, rmSync, statSync, type Stats } from 'node:fs';
import { join } from 'node:path';
import { orMissing, readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import { BROKEN_SUFFIX, setAsidePath } from '../app/set-aside';
import { failureText } from '../../shared/errors/failure';
import { COLUMN_SETTINGS_FILE } from '../../shared/board/column-type';
import { DASHBOARD_FOLDER_NAME } from '../app/dashboard-folder';
import { isFinishedType, type Card, type Column } from '../../shared/board/board';
import { cardOrders, storedOrder } from './card-order';
import { COLUMNS_FILE, columnNamesText, columnSettingsText, parseColumnNames, parseColumnSettings, parsedOrNull, type ColumnSettings } from './column-files';
import { ARCHIVE_FOLDER, CARDS_FOLDER, MARKDOWN_SUFFIX, cardFileName, cardFromFile, cardToMarkdown, isCardPath, markdownCardPath, newestCards, shortIdClashes, shortId, type CardFile, type CardRecord, type StoredCard } from './card-file.mjs';

// The board as files on disk: `.dashboard/board/columns.json` for the columns and their order,
// `column-settings.json` for what each one is (column-files.ts), and one file per card, holding the
// card, its column and its place in it. What a card means is board-store.ts's; this file only knows
// where the bytes go, and card-file.mjs what they say.
//
// A card is written as `cards/<id8>-<slug>.md`, or `archive/<YYYY-MM>/<id8>-<slug>.md` once it is
// finished or cancelled, and read from those or an old `cards/<id>.json` (board-decision-11). Every
// write writes every card at its path, so the first write by this build converts a whole board of JSON
// at once.
//
// One file per card because one file for the whole board was in 82 of 115 conflicted merges: every
// card branch rewrote it. Now a branch that adds a card adds a file, and one that moves a card rewrites
// that card's file and nothing else (card-order.ts is how), so two branches touching different cards
// merge with no conflict. The column files change only when a column does.

export const BOARD_FOLDER = 'board';
const MARKDOWN_BROKEN_SUFFIX = `${MARKDOWN_SUFFIX}${BROKEN_SUFFIX}`;
// What the folder holds, before board-store.ts decides what any of it means. `text` is the bytes of
// columns.json and the cards, for the ids a card written without one is given — the same for the same
// files. brokenFiles is every file that did not parse: where this read set it aside, or, without
// salvage, where it still is.
export type StoredBoard = {
  // The names in order, and each column's settings; null for a file that is not there or cannot be read.
  columns: string[] | null;
  settings: ColumnSettings | null;
  // Why a column file cannot be read. It is left where it is, on every kind of read, and every write
  // leaves it as it stands.
  problem?: string;
  cards: Record<string, unknown>[];
  text: string;
  brokenFiles: string[];
};

// When a finished card finished, kept in its file so its archive month never moves: a later edit ages
// updatedAt, not this. The file's own finishedAt when it has one; else the card's updatedAt, which the
// move into Done stamped, or for a card finished before this field existed its last change; else when
// it was made; else now, for a hand-written card with no date. Only a value that starts with a month
// counts, so the folder is always one. The board in memory never holds it (parseCard drops it), so a
// card taken out of Done is written without it and cannot carry the old one back in.
const MONTH_START = /^\d{4}-\d{2}-/;

function finishedAtOf(card: Card, previous: CardRecord | undefined, now: string): string {
  return [previous?.finishedAt, card.updatedAt, card.createdAt].find((at): at is string => typeof at === 'string' && MONTH_START.test(at)) ?? now;
}

// The card files, by path relative to the folder and in path order, so a snapshot of the same files is
// the same string.
function cardFilePaths(folder: string): string[] {
  return cardFolders(folder)
    .flatMap((path) => namesIn(folder, path).map((name) => `${path}/${name}`))
    .filter(isCardPath)
    .sort();
}

function namesIn(folder: string, path: string): string[] {
  return orMissing(() => readdirSync(join(folder, path))) ?? [];
}

// `cards` and every month under `archive`: only folders, so a stray file in `archive` is not read as one.
function cardFolders(folder: string): string[] {
  const months = orMissing(() => readdirSync(join(folder, ARCHIVE_FOLDER), { withFileTypes: true })) ?? [];
  return [CARDS_FOLDER, ...months.filter((entry) => entry.isDirectory()).map((entry) => `${ARCHIVE_FOLDER}/${entry.name}`)];
}

// Tests whether a card file's name can be this card's. A Markdown name starts with the id's first eight
// characters and the `-` before the slug, so another card sharing those eight fits too. A name
// writeBoardFolder fell back to starts with the whole id and then `-` or `.` (`a-b.2.md`,
// `handwritten.md`), as an old `<id>.json` does.
function nameTest(id: string): (name: string) => boolean {
  const start = encodeURIComponent(shortId(id));
  const whole = encodeURIComponent(id);
  return (name) => name.startsWith(`${start}-`) || name === `${start}${MARKDOWN_SUFFIX}` || name.startsWith(`${whole}-`) || name.startsWith(`${whole}.`);
}

// Whether this card's file has been set aside: the card is off the board because its file broke, not
// because anybody deleted it, and putting the file back brings it back.
//
// A Markdown card is found by its name alone: the full id is inside the file, which broke. Two cards
// sharing the first eight characters would both read as set aside, a chance of one in four billion for
// two random ids.
export function isCardSetAside(folder: string, id: string): boolean {
  if (existsSync(join(folder, CARDS_FOLDER, `${cardFileName(id)}${BROKEN_SUFFIX}`))) return true;
  const isNameOfCard = nameTest(id);
  return cardFolders(folder).some((path) => namesIn(folder, path).some((name) =>
    name.endsWith(MARKDOWN_BROKEN_SUFFIX) && isNameOfCard(name.slice(0, -BROKEN_SUFFIX.length))));
}

// One card's record without reading the others' files; null when no file named for it holds it.
export function readCardRecord(folder: string, id: string): CardRecord | null {
  const isNameOfCard = nameTest(id);
  const files = cardFolders(folder)
    .flatMap((path) => namesIn(folder, path).filter(isNameOfCard).map((name) => `${path}/${name}`))
    .filter(isCardPath)
    .sort()
    .flatMap((path): CardFile[] => {
      const text = readText(join(folder, path));
      const card = text === null ? null : parsedOrNull((written) => cardFromFile(path, written), text);
      return card === null ? [] : [{ path, card }];
    });
  return newestCards(files).find((file) => file.card.id === id)?.card ?? null;
}

// What a pass over a folder read, parsed and wrote, for the next pass to reuse. Parsing the YAML of
// every card is most of a read: about 65 ms on this repository's 635 cards, against 6 for the same
// cards as JSON, and writing it is about as much again; the app reads the board on every change it
// watches. `files` is a card file by its path, not read again while its stamp stays the same and not
// parsed again while its bytes do (board-decision-30), `written` a card's page by its id while its
// fields stay the same. Each pass keeps only what it used, so a renamed or deleted card's entry goes
// with it. The records are shared between reads, so nothing changes one: board-store.ts builds each
// card anew from its record.
type KnownFile = { stamp: string | null; text: string; card?: CardRecord };
type WrittenCard = { fields: string; text: string };
type FolderMemo = { files: Map<string, KnownFile>; written: Map<string, WrittenCard> };
// A file changed this short a time before it was read has no stamp, and is read again: a second change
// in the same tick of the file system's clock can leave its size and times as they were. Two seconds is
// the coarsest such clock (FAT).
const SETTLED_MS = 2000;
// How many folders nobody names as in use are kept: a sync's scratch checkout, and every folder of a
// `board` command. Never the ones in use, which are read in rounds: past any number, each read would
// drop the folder the round needs next, and every board be parsed again (board-decision-29).
const OTHER_FOLDERS_KEPT = 8;
const memos = new Map<string, FolderMemo>();
let foldersInUse: () => readonly string[] = () => [];
let lastInUse: ReadonlySet<string> = new Set();

// `folders` is asked on every read and write. A folder it stops naming is let go on the next one.
export function keepBoardFolders(folders: () => readonly string[]): void {
  foldersInUse = folders;
}

function memoOf(folder: string): FolderMemo {
  const inUse = new Set(foldersInUse());
  for (const known of lastInUse) if (!inUse.has(known)) memos.delete(known);
  lastInUse = inUse;
  const memo = memos.get(folder) ?? { files: new Map(), written: new Map() };
  // To the end of the queue, so the first of the others is the one used longest ago.
  memos.delete(folder);
  memos.set(folder, memo);
  const others = [...memos.keys()].filter((known) => !inUse.has(known));
  if (others.length > OTHER_FOLDERS_KEPT) memos.delete(others[0]);
  return memo;
}

// The card files at these paths; one gone since they were listed is left out.
function readCardFiles(folder: string, paths: readonly string[]): ReadonlyMap<string, KnownFile> {
  const memo = memoOf(folder);
  const files = new Map<string, KnownFile>();
  for (const path of paths) {
    const file = readCardFile(join(folder, path), memo.files.get(path));
    if (file !== null) files.set(path, file);
  }
  memo.files = files;
  return files;
}

function stampOf(stats: Stats): string {
  return `${stats.ino} ${stats.size} ${stats.mtimeMs} ${stats.ctimeMs}`;
}

// The same while the board's files are the same, without asking about each card: every write here, by
// the `board` command and by git replaces a card's file, which changes the folder it is in. The files
// whose bytes are not a card's are asked themselves. `legacyFile` is the project's board.json. Null when
// something changed too short a time ago to tell the next change from it (SETTLED_MS).
// ponytail: a card file an editor saves in place changes no folder; stamp each card if that matters.
export function boardFolderStamp(folder: string, legacyFile: string): string | null {
  const now = Date.now();
  const paths = [legacyFile, folder, join(folder, COLUMNS_FILE), join(folder, COLUMN_SETTINGS_FILE), ...cardFolders(folder).map((path) => join(folder, path))];
  const stats = paths.map((path) => orMissing(() => statSync(path)));
  if (stats.some((each) => each !== null && now - each.ctimeMs <= SETTLED_MS)) return null;
  return stats.map((each) => (each === null ? '' : stampOf(each))).join('\0');
}

// The stamp is taken before the bytes, so a change between the two is read again on the next pass. It
// has the inode and the change time because a checkout or a copy can set the modification time back.
function readCardFile(file: string, known: KnownFile | undefined): KnownFile | null {
  const now = Date.now();
  const stats = orMissing(() => statSync(file));
  if (stats === null) return null;
  const stamp = stampOf(stats);
  if (known?.stamp === stamp) return known;
  const text = readText(file);
  if (text === null) return null;
  return { stamp: now - stats.ctimeMs > SETTLED_MS ? stamp : null, text, card: known?.text === text ? known.card : undefined };
}

// Known from any folder, here and in writtenCard, because a sync reads and writes the board in a new
// scratch folder each time (board-decision-37). Only on the whole text or fields: a card wrongly taken
// as known would be pushed.
function parsedCard(path: string, file: KnownFile): CardRecord {
  if (file.card === undefined) {
    const known = [...memos.values()].map((memo) => memo.files.get(path)).find((other) => other?.card !== undefined && other.text === file.text);
    file.card = known?.card ?? cardFromFile(path, file.text);
  }
  return file.card;
}

function writtenCard(used: Map<string, WrittenCard>, card: StoredCard): string {
  const fields = JSON.stringify(card);
  const known = [...memos.values()].map((memo) => memo.written.get(card.id)).find((other) => other?.fields === fields);
  const entry = known ?? { fields, text: cardToMarkdown(card) };
  used.set(card.id, entry);
  return entry.text;
}

// Null when the folder holds no board: a project still on board.json, or with no board at all.
//
// A file that will not parse is the same as a board.json that will not parse, one card's worth: with
// `salvage` it is moved aside under `.broken` so the next write cannot replace it, and brokenFiles says
// where. Without, it is skipped and left where it is, for a look that must not change anything and for
// a write that gets committed, and brokenFiles names it there. Every read without salvage names it
// again, which is what a writer refusing on it needs: a rename would leave the next read clean and the
// tracked file gone, and `git add -A` would commit the card as deleted.
//
// Two files with one id are one card, and newestCards picks which (card-file.mjs says why).
export function readBoardFolder(folder: string, salvage: boolean): StoredBoard | null {
  const paths = cardFilePaths(folder);
  const columnsText = readText(join(folder, COLUMNS_FILE));
  const settingsText = readText(join(folder, COLUMN_SETTINGS_FILE));
  if (columnsText === null && settingsText === null && paths.length === 0) return null;
  const brokenFiles: string[] = [];
  function setAside(file: string): void {
    if (!salvage) {
      brokenFiles.push(file);
      return;
    }
    const target = setAsidePath(file);
    renameSync(file, target);
    brokenFiles.push(target);
  }

  const problems: string[] = [];
  function columnFile<T>(name: string, fileText: string | null, parse: (text: string) => T): T | null {
    if (fileText === null) return null;
    try {
      return parse(fileText);
    } catch (error: unknown) {
      // Named for a write to refuse on. With `salvage`, brokenFiles says what was moved, and `problem`
      // tells the screen.
      if (!salvage) brokenFiles.push(join(folder, name));
      problems.push(`${DASHBOARD_FOLDER_NAME}/${BOARD_FOLDER}/${name} cannot be read: ${failureText(error)}`);
      return null;
    }
  }
  const columns = columnFile(COLUMNS_FILE, columnsText, parseColumnNames);
  const settings = columnFile(COLUMN_SETTINGS_FILE, settingsText, parseColumnSettings);
  const files: CardFile[] = [];
  let text = columnsText ?? '';
  for (const [path, file] of readCardFiles(folder, paths)) {
    text += `\0${path}\0${file.text}`;
    try {
      files.push({ path, card: parsedCard(path, file) });
    } catch {
      setAside(join(folder, path));
    }
  }
  const problem = problems.length === 0 ? {} : { problem: `${problems.join('; ')}. No column starts anything until it is mended.` };
  return { columns, settings, ...problem, cards: newestCards(files).map((file) => file.card), text, brokenFiles };
}

// What the folder holds, as one string, for the watcher to compare against what the app last wrote.
// Not a format anybody parses: only ever compared with another snapshot, which is why writeBoardFolder
// builds its own from the bytes it wrote with this same function rather than reading them back.
function snapshotOf(columnsText: string | null, settingsText: string | null, cards: readonly (readonly [string, string])[]): string | null {
  if (columnsText === null && settingsText === null && cards.length === 0) return null;
  return [columnsText ?? '', settingsText ?? '', ...cards.map(([name, text]) => `${name}\0${text}`)].join('\0');
}

export function boardFolderSnapshot(folder: string): string | null {
  const texts = boardFolderTexts(folder);
  const cards = [...texts].filter(([path]) => isCardPath(path));
  return snapshotOf(texts.get(COLUMNS_FILE) ?? null, texts.get(COLUMN_SETTINGS_FILE) ?? null, cards);
}

// Every file of the board by its path in the folder.
export function boardFolderTexts(folder: string): Map<string, string> {
  const texts = new Map<string, string>();
  for (const name of [COLUMNS_FILE, COLUMN_SETTINGS_FILE]) {
    const text = readText(join(folder, name));
    if (text !== null) texts.set(name, text);
  }
  for (const [path, file] of readCardFiles(folder, cardFilePaths(folder))) texts.set(path, file.text);
  return texts;
}

// Writes only the files whose bytes change, then removes every card file the board no longer wants
// where it is: a deleted card's, the old path of a card retitled or archived or back from the archive,
// and an old JSON card's once its Markdown is written. In that order, so a write that stops part way
// leaves every card on disk at least once — twice at worst, never not at all. Answers with the
// snapshot of what the folder now holds.
//
// Only a file that read back as a card is removed. One that does not parse is not on the board this
// write was handed, because peekBoard skipped it, and that absence is not a deletion: removing it would
// take the card and its bytes both, with nothing set aside and nothing said.
export function writeBoardFolder(folder: string, columns: readonly Column[]): string {
  const stored: CardFile[] = [];
  const memo = memoOf(folder);
  const written = new Map<string, WrittenCard>();
  const onDisk = readCardFiles(folder, cardFilePaths(folder));
  for (const [path, file] of onDisk) {
    try {
      stored.push({ path, card: parsedCard(path, file) });
    } catch {
      // A file that does not parse has no place to keep; the card it was is rewritten below if it is on the board.
    }
  }
  const previous = new Map(newestCards(stored).map((file) => [file.card.id, file]));
  const removable = new Set(stored.map((file) => file.path));

  const wanted = new Map<string, string>();
  const clashing = shortIdClashes(columns.flatMap((column) => column.cards.map((card) => card.id)));
  const now = new Date().toISOString();
  const settingsOnDisk = readText(join(folder, COLUMN_SETTINGS_FILE));
  const settingsRead = settingsOnDisk === null || parsedOrNull(parseColumnSettings, settingsOnDisk) !== null;
  for (const column of columns) {
    const orders = cardOrders(column.cards.map((card) => {
      const was = previous.get(card.id)?.card;
      return { id: card.id, previous: was?.column === column.name ? storedOrder(was.order) : undefined };
    }));
    // With the column's type unreadable, a card already filed as finished there stays so: a typo in the
    // settings would otherwise move every finished card's file out of the archive and lose its date. So
    // would taking Done off the board, whose cards are then in an unlisted column.
    const typeKnown = settingsRead && column.problem === undefined && column.unlisted !== true;
    column.cards.forEach((card, index) => {
      const was = previous.get(card.id)?.card;
      const finished = isFinishedType(column.type) || (!typeKnown && was?.column === column.name && was.finishedAt !== undefined);
      const storedCard: StoredCard = {
        ...card, column: column.name, order: orders[index], finishedAt: finished ? finishedAtOf(card, was, now) : undefined,
      };
      // Two names come out the same only for hand-written ids of other lengths. The full id alone can
      // still be a name another card took (id `a` titled `b` and id `a-b` titled in Persian), so the
      // copy counts up until the name is free and no card writes over another.
      let path = markdownCardPath(storedCard, clashing.has(card.id));
      for (let copy = 1; wanted.has(path); copy += 1) path = markdownCardPath(storedCard, true, copy);
      wanted.set(path, writtenCard(written, storedCard));
    });
  }

  for (const [path, text] of wanted) {
    if (onDisk.get(path)?.text !== text) replaceFile(join(folder, path), text);
  }
  const columnsOnDisk = readText(join(folder, COLUMNS_FILE));
  const columnsText = columnNamesText(columns, columnsOnDisk);
  if (columnsOnDisk !== columnsText) replaceFile(join(folder, COLUMNS_FILE), columnsText);
  const settingsText = columnSettingsText(columns, settingsOnDisk);
  if (settingsOnDisk !== settingsText) replaceFile(join(folder, COLUMN_SETTINGS_FILE), settingsText);
  for (const path of removable) {
    if (!wanted.has(path)) rmSync(join(folder, path), { force: true });
  }
  memo.written = written;
  return snapshotOf(columnsText, settingsText, [...wanted].sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0))) ?? '';
}
