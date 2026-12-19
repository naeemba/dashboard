import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { orMissing, readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import { BROKEN_SUFFIX, setAsidePath } from '../app/set-aside';
import { slug } from '../../shared/app/slug';
import { isFinishedColumnName, type Card, type Column } from '../../shared/board/board';
import { cardOrders, storedOrder } from './card-order';
import { ARCHIVE_FOLDER, CARDS_FOLDER, cardFromFile, cardToMarkdown, isCardPath, newestCards, type CardFile, type CardRecord, type StoredCard } from './card-file.mjs';

// The board as files on disk: `.dashboard/board/columns.json` for the columns and their order, and one
// file per card, holding the card, its column and its place in it. What a card means is board-store.ts's;
// this file only knows where the bytes go, and card-file.mjs what they say.
//
// A card is written as `cards/<id8>-<slug>.md`, or `archive/<YYYY-MM>/<id8>-<slug>.md` once it is Done
// or Cancelled, and read from those or an old `cards/<id>.json` (board-decision-11). Every write writes
// every card at its path, so the first write by this build converts a whole board of JSON at once.
//
// One file per card because one file for the whole board was in 82 of 115 conflicted merges: every
// card branch rewrote it. Now a branch that adds a card adds a file, and one that moves a card rewrites
// that card's file and nothing else (card-order.ts is how), so two branches touching different cards
// merge with no conflict. columns.json changes only when a column is added, renamed or moved.

export const BOARD_FOLDER = 'board';
const COLUMNS_FILE = 'columns.json';
const MARKDOWN_BROKEN_SUFFIX = `.md${BROKEN_SUFFIX}`;
// What the folder holds, before board-store.ts decides what any of it means. `text` is every byte that
// was read, for the ids a card written without one is given — the same for the same files. brokenFiles
// is every file that did not parse: where this read set it aside, or, without salvage, where it still is.
export type StoredBoard = {
  columns: unknown;
  cards: Record<string, unknown>[];
  text: string;
  brokenFiles: string[];
};

// A file name says which card it is to a person reading the folder; the reader goes by the id inside.
// The id's first eight characters, the short id the board command takes, then the title as a slug:
// ASCII only, so a name is the same on every file system, and cut at a word to SLUG_LENGTH. A
// title with no ASCII letter in it gives the id alone. Two cards sharing their first eight characters
// both use their full id instead (`clashing`), so neither name depends on which card came first. The
// id goes through encodeURIComponent, so a hand-written id with a `/` in it names a file in this
// folder and never one somewhere else.
const SHORT_ID_LENGTH = 8;
const SLUG_LENGTH = 60;

function slugOf(title: string): string {
  const words = slug(title.normalize('NFKD').replace(/\p{M}/gu, ''));
  if (words.length <= SLUG_LENGTH) return words;
  const lastBreak = words.lastIndexOf('-', SLUG_LENGTH);
  return words.slice(0, lastBreak > 0 ? lastBreak : SLUG_LENGTH);
}

export function shortId(id: string): string {
  return id.slice(0, SHORT_ID_LENGTH);
}

// An open card's file is in `cards`, a finished one's in the month it finished.
function cardFilePath(card: StoredCard, key: string, slug: string): string {
  const name = `${encodeURIComponent(key)}${slug === '' ? '' : `-${slug}`}.md`;
  return `${card.finishedAt === undefined ? CARDS_FOLDER : `${ARCHIVE_FOLDER}/${card.finishedAt.slice(0, 7)}`}/${name}`;
}

function clashingShortIds(columns: readonly Column[]): Set<string> {
  const seen = new Set<string>();
  const clashing = new Set<string>();
  for (const column of columns) {
    for (const card of column.cards) {
      const key = shortId(card.id);
      if (seen.has(key)) clashing.add(key);
      seen.add(key);
    }
  }
  return clashing;
}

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

// Whether this card's file has been set aside: the card is off the board because its file broke, not
// because anybody deleted it, and putting the file back brings it back.
//
// A Markdown card is found by its name's start, its id's first eight characters: the full id is inside
// the file, which broke. Two cards sharing those eight would both read as set aside, a chance of one in
// four billion for two random ids.
export function isCardSetAside(folder: string, id: string): boolean {
  if (existsSync(join(folder, CARDS_FOLDER, `${encodeURIComponent(id)}.json${BROKEN_SUFFIX}`))) return true;
  const start = encodeURIComponent(shortId(id));
  return cardFolders(folder).some((path) =>
    namesIn(folder, path).some((name) => name.startsWith(start) && name.endsWith(MARKDOWN_BROKEN_SUFFIX)));
}

// What a pass over a folder parsed and wrote, for the next pass to reuse. Parsing the YAML of every
// card is most of a read: about 60 ms on this repository's 635 cards, against 6 for the same cards as
// JSON, and writing it is about as much again; the app reads the board on every change it watches.
// `parsed` is a file's record by its path while its bytes stay the same, `written` a card's page by
// its id while its fields stay the same. Each pass keeps only what it used, so a renamed or deleted
// card's entry goes with it, and only the folders used last are kept: a sync's scratch checkout is
// one more folder. The records are shared between reads, so nothing changes one: board-store.ts
// builds each card anew from its record.
type ParsedFile = { text: string; card: CardRecord };
type WrittenCard = { fields: string; text: string };
type FolderMemo = { parsed: Map<string, ParsedFile>; written: Map<string, WrittenCard> };
const FOLDERS_KEPT = 8;
const memos = new Map<string, FolderMemo>();

// The folder's memo, moved to the end of the queue, the oldest dropped past FOLDERS_KEPT.
function memoOf(folder: string): FolderMemo {
  const memo = memos.get(folder) ?? { parsed: new Map(), written: new Map() };
  memos.delete(folder);
  memos.set(folder, memo);
  if (memos.size > FOLDERS_KEPT) memos.delete(memos.keys().next().value as string);
  return memo;
}

function parsedCard(known: Map<string, ParsedFile>, used: Map<string, ParsedFile>, path: string, text: string): CardRecord {
  const hit = known.get(path);
  const entry = hit?.text === text ? hit : { text, card: cardFromFile(path, text) };
  used.set(path, entry);
  return entry.card;
}

function writtenCard(known: Map<string, WrittenCard>, used: Map<string, WrittenCard>, card: StoredCard): string {
  const fields = JSON.stringify(card);
  const hit = known.get(card.id);
  const entry = hit?.fields === fields ? hit : { fields, text: cardToMarkdown(card) };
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
  if (columnsText === null && paths.length === 0) return null;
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

  let columns: unknown = null;
  if (columnsText !== null) {
    try {
      columns = JSON.parse(columnsText);
    } catch {
      setAside(join(folder, COLUMNS_FILE));
    }
  }
  const files: CardFile[] = [];
  const memo = memoOf(folder);
  const parsed = new Map<string, ParsedFile>();
  let text = columnsText ?? '';
  for (const path of paths) {
    const cardText = readText(join(folder, path));
    if (cardText === null) continue;
    text += `\0${path}\0${cardText}`;
    try {
      files.push({ path, card: parsedCard(memo.parsed, parsed, path, cardText) });
    } catch {
      setAside(join(folder, path));
    }
  }
  memo.parsed = parsed;
  return { columns, cards: newestCards(files).map((file) => file.card), text, brokenFiles };
}

// What the folder holds, as one string, for the watcher to compare against what the app last wrote.
// Not a format anybody parses: only ever compared with another snapshot, which is why writeBoardFolder
// builds its own from the bytes it wrote with this same function rather than reading them back.
function snapshotOf(columnsText: string | null, cards: readonly (readonly [string, string])[]): string | null {
  if (columnsText === null && cards.length === 0) return null;
  return [columnsText ?? '', ...cards.map(([name, text]) => `${name}\0${text}`)].join('\0');
}

export function boardFolderSnapshot(folder: string): string | null {
  const cards = cardFilePaths(folder).map((path) => [path, readText(join(folder, path)) ?? ''] as const);
  return snapshotOf(readText(join(folder, COLUMNS_FILE)), cards);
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
  const onDisk = new Map<string, string>();
  const stored: CardFile[] = [];
  const memo = memoOf(folder);
  const parsed = new Map<string, ParsedFile>();
  const written = new Map<string, WrittenCard>();
  for (const path of cardFilePaths(folder)) {
    const text = readText(join(folder, path));
    if (text === null) continue;
    onDisk.set(path, text);
    try {
      stored.push({ path, card: parsedCard(memo.parsed, parsed, path, text) });
    } catch {
      // A file that does not parse has no place to keep; the card it was is rewritten below if it is on the board.
    }
  }
  const previous = new Map(newestCards(stored).map((file) => [file.card.id, file]));
  const removable = new Set(stored.map((file) => file.path));

  const wanted = new Map<string, string>();
  const clashing = clashingShortIds(columns);
  const now = new Date().toISOString();
  for (const column of columns) {
    const orders = cardOrders(column.cards.map((card) => {
      const was = previous.get(card.id)?.card;
      return { id: card.id, previous: was?.column === column.name ? storedOrder(was.order) : undefined };
    }));
    const finished = isFinishedColumnName(column.name);
    column.cards.forEach((card, index) => {
      const stored: StoredCard = {
        ...card, column: column.name, order: orders[index], finishedAt: finished ? finishedAtOf(card, previous.get(card.id)?.card, now) : undefined,
      };
      const path = cardFilePath(stored, clashing.has(shortId(card.id)) ? card.id : shortId(card.id), slugOf(card.title));
      // Two names come out the same only for hand-written ids of other lengths; the full id alone,
      // unique on a board, keeps the second card from writing over the first.
      wanted.set(wanted.has(path) ? cardFilePath(stored, card.id, '') : path, writtenCard(memo.written, written, stored));
    });
  }

  for (const [path, text] of wanted) {
    if (onDisk.get(path) !== text) replaceFile(join(folder, path), text);
  }
  const columnsText = `${JSON.stringify({ columns: columns.map((column) => column.name) }, null, 2)}\n`;
  const columnsFile = join(folder, COLUMNS_FILE);
  if (readText(columnsFile) !== columnsText) replaceFile(columnsFile, columnsText);
  for (const path of removable) {
    if (!wanted.has(path)) rmSync(join(folder, path), { force: true });
  }
  memo.parsed = parsed;
  memo.written = written;
  return snapshotOf(columnsText, [...wanted].sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0))) ?? '';
}
