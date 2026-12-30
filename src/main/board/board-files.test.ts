import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { addCard, allCards, cardById, moveCardById, type Board, type Card, newColumn } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { BOARD_FILE_PATH, BOARD_FOLDER_PATH, BOARD_PATHSPECS, boardFolderPath, boardSnapshot, peekBoard, readBoard, writeBoard } from './board-store';
import { isCardSetAside, keepBoardFolders } from './board-files';
import { cardFromFile, cardToMarkdown, isCardPath, shortId, type StoredCard } from './card-file.mjs';
import { git, useGitTestEnvironment, writeLegacyBoard } from './create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';

// The board kept one file per card: the move off board.json, and the merges it exists for.

// The real modules, with their calls counted.
vi.mock('./card-file.mjs', { spy: true });
vi.mock('node:fs', { spy: true });

useGitTestEnvironment();

function project(): string {
  return temporaryFolder('board-files-');
}

function cardsFolder(projectPath: string): string {
  return join(projectPath, BOARD_FOLDER_PATH, 'cards');
}

// Every card file in the board folder, by path relative to it, in path order.
function cardFiles(projectPath: string): string[] {
  return readdirSync(join(projectPath, BOARD_FOLDER_PATH), { recursive: true, encoding: 'utf8' })
    .map((path) => path.replaceAll('\\', '/'))
    .filter(isCardPath)
    .sort();
}

// The card files `action` reads, each named once, by path relative to the board folder.
function cardFilesReadBy(projectPath: string, action: () => void): string[] {
  vi.mocked(readFileSync).mockClear();
  action();
  const read = vi.mocked(readFileSync).mock.calls.map(([file]) => String(file));
  return cardFiles(projectPath).filter((path) => read.includes(join(projectPath, BOARD_FOLDER_PATH, path)));
}

// The clock stopped this long after now, for the rest of the test.
function stopClock(millisecondsAhead: number): void {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + millisecondsAhead });
  onTestFinished(() => { vi.useRealTimers(); });
}

function titles(board: Board, column: string): string[] {
  return board.columns.find((candidate) => candidate.name === column)?.cards.map((card) => card.title) ?? [];
}

function withCard(board: Board, column: number, title: string): Board {
  return addCard(board, { column, card: 0 }, randomUUID(), title).board;
}

function columnIndex(board: Board, name: string): number {
  return board.columns.findIndex((column) => column.name === name);
}

function cardId(board: Board, title: string): string {
  const card = allCards(board).find((candidate) => candidate.title === title);
  if (!card) throw new Error(`no card ${title}`);
  return card.id;
}

// A card file in the board folder, at a path relative to it.
function put(path: string, relative: string, text: string): string {
  const file = join(path, BOARD_FOLDER_PATH, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
}

// The board the old writer left: columns.json and one `cards/<id>.json` per card.
function writeJsonBoard(path: string, board: Board): void {
  writeBoard(path, { columns: board.columns.map((column) => ({ ...column, cards: [] })) });
  mkdirSync(cardsFolder(path), { recursive: true });
  for (const column of board.columns) {
    column.cards.forEach((card, index) => writeFileSync(
      join(cardsFolder(path), `${card.id}.json`),
      `${JSON.stringify({ ...card, column: column.name, order: index + 1 }, null, 2)}\n`,
    ));
  }
}

// A project whose folder board has no cards yet, for a test that writes its own card files by hand:
// columns.json is the only file it flushes.
function emptyFolderBoard(): string {
  const path = project();
  writeBoard(path, formerBoard());
  mkdirSync(cardsFolder(path), { recursive: true });
  return path;
}

// The board a read gives once it has been saved: each column's type is then written down.
function withSavedTypes(board: Board): Board {
  return { columns: board.columns.map(({ name, type, cards }) => newColumn(name, cards, { type })) };
}

// A small board with cards in two columns, the starting point of every merge below.
function startingBoard(): Board {
  let board = formerBoard();
  for (const title of ['one', 'two', 'three']) board = withCard(board, columnIndex(board, 'Todo'), title);
  for (const title of ['four', 'five']) board = withCard(board, columnIndex(board, 'Doing'), title);
  return board;
}

describe('the move off board.json', () => {
  // This repository's own board, whichever way it is kept today, written out as the board.json every
  // project the app has opened still holds: about a hundred and seventy cards, with comments,
  // subtasks, pull requests and hand-written fields.
  it('moves this repository\'s real board into the folder with no card, field or place lost', () => {
    const real = peekBoard(process.cwd());
    if (real === null) throw new Error('this repository has no board to test the move with');
    const path = project();
    writeLegacyBoard(path, real);
    const before = readBoard(path).board;

    writeBoard(path, before);

    expect(existsSync(join(path, BOARD_FILE_PATH))).toBe(false);
    expect(cardFiles(path)).toHaveLength(allCards(before).length);
    expect(readBoard(path).board).toEqual(withSavedTypes(before));
    expect(allCards(before).length).toBeGreaterThan(100);
  });

  it('reads a board.json nothing has written since, and leaves it where it is', () => {
    const path = project();
    writeLegacyBoard(path, startingBoard());
    const text = readFileSync(join(path, BOARD_FILE_PATH), 'utf8');

    expect(titles(readBoard(path).board, 'Todo')).toEqual(['one', 'two', 'three']);
    expect(readFileSync(join(path, BOARD_FILE_PATH), 'utf8')).toBe(text);
    expect(existsSync(join(path, BOARD_FOLDER_PATH))).toBe(false);
  });

  // A write that stopped after the cards and before the old file went, or a branch still editing
  // board.json merged into one that has moved on.
  it('keeps a card only board.json has when both are there, and the folder\'s copy of the rest', () => {
    const path = project();
    const board = startingBoard();
    const moved = moveCardById(board, cardId(board, 'one'), columnIndex(board, 'Done'));
    if (!moved) throw new Error('no move');
    writeBoard(path, moved);
    writeLegacyBoard(path, withCard(board, columnIndex(board, 'Backlog'), 'only in the old file'));

    const read = readBoard(path).board;

    expect(titles(read, 'Backlog')).toEqual(['only in the old file']);
    expect(titles(read, 'Done')).toEqual(['one']);
    expect(titles(read, 'Todo')).toEqual(['two', 'three']);
  });
});

describe('the folder', () => {
  it('rewrites only the file of the card that moved', () => {
    const path = project();
    const board = startingBoard();
    writeBoard(path, board);
    const files = Object.fromEntries(readdirSync(cardsFolder(path)).map((name) => [name, readFileSync(join(cardsFolder(path), name), 'utf8')]));
    const moved = moveCardById(board, cardId(board, 'one'), columnIndex(board, 'Doing'));
    if (!moved) throw new Error('no move');

    writeBoard(path, moved);

    const changed = readdirSync(cardsFolder(path)).filter((name) => readFileSync(join(cardsFolder(path), name), 'utf8') !== files[name]);
    expect(changed).toEqual([`${shortId(cardId(board, 'one'))}-one.md`]);
    expect(titles(readBoard(path).board, 'Doing')).toEqual(['four', 'five', 'one']);
  });

  // The watcher tells the app's own write from somebody else's by this string; built from the bytes
  // written rather than read back, it has to come out the same as a read of the folder would.
  it('answers a write with the snapshot a read of the folder gives', () => {
    const path = project();
    writeLegacyBoard(path, startingBoard());
    const board = readBoard(path).board;
    expect(writeBoard(path, board)).toBe(boardSnapshot(path));
    const moved = moveCardById(board, cardId(board, 'two'), columnIndex(board, 'Done'));
    if (!moved) throw new Error('no move');
    expect(writeBoard(path, moved)).toBe(boardSnapshot(path));
  });

  it('parses no card again on a round over 16 boards when no file changed', () => {
    const paths = Array.from({ length: 16 }, project);
    onTestFinished(() => keepBoardFolders(() => []));
    keepBoardFolders(() => paths.map(boardFolderPath));
    for (const path of paths) writeBoard(path, startingBoard());
    const round = () => paths.map((path) => allCards(readBoard(path).board).length);
    round();
    vi.mocked(cardFromFile).mockClear();

    expect(round()).toStrictEqual(paths.map(() => 5));
    expect(cardFromFile).not.toHaveBeenCalled();
  });

  it.each([
    ['read of the board', readBoard],
    ['snapshot', boardSnapshot],
  ])('reads no card file on a second %s when none changed, and only the changed one after a change', (_name, look) => {
    const path = project();
    writeBoard(path, startingBoard());
    stopClock(60_000);
    const [changed] = cardFiles(path);
    const before = look(path);

    expect(cardFilesReadBy(path, () => expect(look(path)).toStrictEqual(before))).toEqual([]);

    const file = join(path, BOARD_FOLDER_PATH, changed);
    writeFileSync(file, `${readFileSync(file, 'utf8')}\nA line added by hand.\n`);
    expect(cardFilesReadBy(path, () => expect(JSON.stringify(look(path))).toContain('A line added by hand.'))).toEqual([changed]);
  });

  it('reads a card file changed less than 2 seconds ago again on the next look', () => {
    const path = project();
    writeBoard(path, withCard(formerBoard(), 0, 'one'));
    const [card] = cardFiles(path);
    stopClock(0);
    // From the file's own change time, so a slow write cannot use up the 2 seconds.
    vi.setSystemTime(statSync(join(path, BOARD_FOLDER_PATH, card)).ctimeMs + 1_900);
    readBoard(path);

    expect(cardFilesReadBy(path, () => readBoard(path))).toEqual([card]);
  });

  it('sees an edit that keeps the size of a card file and puts its modification time back', () => {
    const path = project();
    writeBoard(path, withCard(formerBoard(), 0, 'old title'));
    const file = join(path, BOARD_FOLDER_PATH, cardFiles(path)[0]);
    // A whole second, which utimesSync can put back exactly.
    const modifiedAt = new Date('2026-01-01T00:00:00Z');
    utimesSync(file, modifiedAt, modifiedAt);
    stopClock(60_000);
    readBoard(path);
    const before = statSync(file);

    writeFileSync(file, readFileSync(file, 'utf8').replace('old title', 'new title'));
    // Until the file system's clock ticks, the change time is still the one before the edit.
    do utimesSync(file, modifiedAt, modifiedAt); while (statSync(file).ctimeMs === before.ctimeMs);

    expect(statSync(file)).toMatchObject({ ino: before.ino, size: before.size, mtimeMs: before.mtimeMs });
    expect(allCards(readBoard(path).board).map((card) => card.title)).toEqual(['new title']);
  });

  it('parses the cards of a board no longer in use again, and not those of one still in use', () => {
    const [closed, open, another] = Array.from({ length: 3 }, project);
    for (const path of [closed, open, another]) writeBoard(path, startingBoard());
    onTestFinished(() => keepBoardFolders(() => []));
    keepBoardFolders(() => [closed, open].map(boardFolderPath));
    readBoard(closed);
    readBoard(open);

    keepBoardFolders(() => [boardFolderPath(open)]);
    readBoard(another);
    vi.mocked(cardFromFile).mockClear();

    readBoard(open);
    expect(cardFromFile).not.toHaveBeenCalled();
    readBoard(closed);
    expect(cardFromFile).toHaveBeenCalledTimes(5);
  });

  it('keeps the last 8 boards read that are not in use, beside the one in use', () => {
    const [open, ...others] = Array.from({ length: 10 }, project);
    for (const path of [open, ...others]) writeBoard(path, startingBoard());
    onTestFinished(() => keepBoardFolders(() => []));
    keepBoardFolders(() => [boardFolderPath(open)]);
    readBoard(open);
    for (const path of others) readBoard(path);
    vi.mocked(cardFromFile).mockClear();

    readBoard(others[8]);
    readBoard(open);
    expect(cardFromFile).not.toHaveBeenCalled();
    readBoard(others[0]);
    expect(cardFromFile).toHaveBeenCalledTimes(5);
  });

  it('reads a card file by its own text when another board has other text at the same path', () => {
    const [first, second] = [project(), emptyFolderBoard()];
    writeBoard(first, withCard(formerBoard(), 0, 'first title'));
    readBoard(first);
    const [path] = cardFiles(first);
    const text = readFileSync(join(first, BOARD_FOLDER_PATH, path), 'utf8');

    put(second, path, text.replace('first title', 'second title'));

    expect(allCards(readBoard(second).board).map((card) => card.title)).toEqual(['second title']);
  });

  it('keeps an empty column and the order of the columns', () => {
    const path = project();
    const board = startingBoard();
    board.columns.reverse();
    writeBoard(path, board);
    expect(readBoard(path).board.columns.map((column) => column.name)).toEqual(board.columns.map((column) => column.name));
  });

  it('removes the file of a deleted card', () => {
    const path = project();
    const board = startingBoard();
    writeBoard(path, board);
    const gone = cardId(board, 'two');
    writeBoard(path, { columns: board.columns.map((column) => ({ ...column, cards: column.cards.filter((card) => card.id !== gone) })) });
    expect(cardFiles(path)).not.toContain(`cards/${shortId(gone)}-two.md`);
    expect(cardFiles(path)).toHaveLength(4);
  });

  // Copying a card's file is the obvious way to make a similar card by hand, and the id comes with it.
  it('names a card file by an id that cannot leave the folder', () => {
    const path = project();
    writeBoard(path, { columns: [newColumn('Todo', [{ ...startingBoard().columns[1].cards[0], id: '../../escape' }])] });
    expect(readdirSync(cardsFolder(path))).toEqual(['..%2F..%2Fes-one.md']);
    expect(allCards(readBoard(path).board).map((card) => card.id)).toEqual(['../../escape']);
  });

  // Id `a` titled `b` and id `a-b` with no ASCII title both come out `a-b.md`, the fallback included.
  it('keeps both cards when one card\'s name, and its fallback, is the other\'s', () => {
    const path = project();
    const base = startingBoard().columns[1].cards[0];
    writeBoard(path, { columns: [newColumn('Todo', [{ ...base, id: 'a', title: 'b' }, { ...base, id: 'a-b', title: 'ض' }])] });
    expect(readdirSync(cardsFolder(path)).sort()).toEqual(['a-b.2.md', 'a-b.md']);
    expect(allCards(readBoard(path).board).map((card) => card.id)).toEqual(['a', 'a-b']);

    writeFileSync(join(cardsFolder(path), 'a-b.2.md'), '---\nid: [unclosed\n---\n');
    readBoard(path);
    expect(isCardSetAside(boardFolderPath(path), 'a-b')).toBe(true);
  });

  it('names a card whose id cuts through a surrogate pair at eight', () => {
    const path = project();
    writeBoard(path, { columns: [newColumn('Todo', [{ ...startingBoard().columns[1].cards[0], id: 'a😀😀😀😀' }])] });
    expect(allCards(readBoard(path).board).map((card) => card.id)).toEqual(['a😀😀😀😀']);
  });

  it('sets a card file that does not parse aside on a read, and leaves it alone on a look', () => {
    const path = project();
    writeBoard(path, startingBoard());
    writeFileSync(join(cardsFolder(path), 'broken.json'), '{');

    expect(allCards(peekBoard(path) ?? formerBoard())).toHaveLength(5);
    expect(existsSync(join(cardsFolder(path), 'broken.json'))).toBe(true);

    const read = readBoard(path);
    expect(read.brokenFiles).toEqual([join(cardsFolder(path), 'broken.json.broken')]);
    expect(allCards(read.board)).toHaveLength(5);
  });

  // A save from the screen is based on a look, which skipped the bad file: its absence there is not a deletion.
  it('keeps a card file that does not parse, or is not an object, through a save after a look', () => {
    const path = project();
    writeBoard(path, startingBoard());
    writeFileSync(join(cardsFolder(path), 'trailing-comma.json'), '{ "id": "trailing-comma", "title": "B", }');
    writeFileSync(join(cardsFolder(path), 'not-an-object.json'), '[]');

    const looked = peekBoard(path) ?? formerBoard();
    writeBoard(path, withCard(looked, 1, 'new'));
    expect(readFileSync(join(cardsFolder(path), 'trailing-comma.json'), 'utf8')).toBe('{ "id": "trailing-comma", "title": "B", }');
    expect(readFileSync(join(cardsFolder(path), 'not-an-object.json'), 'utf8')).toBe('[]');
  });

  // The read a committed write makes. A rename would leave the second read clean and the tracked file
  // gone, so `git add -A` after the next write would commit the card as deleted.
  it('leaves a board file that does not parse in place on a read without salvage, and names it on every one', () => {
    const path = project();
    writeBoard(path, startingBoard());
    writeFileSync(join(cardsFolder(path), 'broken.json'), '{ "id": "broken", }');
    for (let read = 0; read < 2; read += 1) {
      expect(readBoard(path, false).brokenFiles).toEqual([join(cardsFolder(path), 'broken.json')]);
    }
    expect(readdirSync(cardsFolder(path)).filter((name) => name.startsWith('broken'))).toEqual(['broken.json']);
  });

  it('names a board.json that does not parse on a read without salvage, and a look still finds no board', () => {
    // A good folder beside the broken board.json.
    const path = emptyFolderBoard();
    writeFileSync(join(path, BOARD_FILE_PATH), '{ not json');
    for (let read = 0; read < 2; read += 1) {
      expect(readBoard(path, false).brokenFiles).toEqual([join(path, BOARD_FILE_PATH)]);
    }
    expect(peekBoard(path)).toBeNull();
  });

  it('keeps every damaged copy of a card that breaks twice, and names every file it sets aside', () => {
    const path = emptyFolderBoard();
    writeFileSync(join(cardsFolder(path), 'twice.json'), '{ first');
    writeFileSync(join(cardsFolder(path), 'other.json'), 'null');
    expect(readBoard(path).brokenFiles).toEqual([join(cardsFolder(path), 'other.json.broken'), join(cardsFolder(path), 'twice.json.broken')]);
    expect(isCardSetAside(boardFolderPath(path), 'twice')).toBe(true);

    writeFileSync(join(cardsFolder(path), 'twice.json'), '{ second');
    expect(readBoard(path).brokenFiles).toEqual([join(cardsFolder(path), 'twice.json.2.broken')]);
    expect(readFileSync(join(cardsFolder(path), 'twice.json.broken'), 'utf8')).toBe('{ first');
    expect(readFileSync(join(cardsFolder(path), 'twice.json.2.broken'), 'utf8')).toBe('{ second');
  });

  it('puts a hand-written card that names no column in Backlog', () => {
    const path = emptyFolderBoard();
    writeFileSync(join(cardsFolder(path), 'by-hand.json'), '{ "title": "by hand" }');
    const read = readBoard(path).board;
    expect(titles(read, 'Backlog')).toEqual(['by hand']);
    expect(cardId(read, 'by hand')).toBe('by-hand');
  });
});

// Markdown cards beside JSON (board-decision-11): read in both folders, one card per id, a broken one
// set aside, and a write that keeps each card in the format it found it in.
describe('Markdown cards', () => {
  const DONE_AT = '2026-12-19T16:45:00.956Z';

  function markdownCard(fields: Partial<StoredCard> & { id: string; title: string }): StoredCard {
    return { notes: '', priority: 'medium', parent: null, column: 'Backlog', order: 1, ...fields };
  }

  function cardOf(board: Board, title: string) {
    return allCards(board).find((card) => card.title === title);
  }

  it('reads JSON in cards/, Markdown in cards/ and in every archive month, beside each other', () => {
    const path = project();
    writeBoard(path, startingBoard());
    put(path, 'cards/0a0a0a0a-open.md', cardToMarkdown(markdownCard({ id: '0a0a0a0a-1', title: 'open', column: 'Doing', order: 99, notes: 'Notes.' })));
    put(path, 'archive/2026-12/0b0b0b0b-finished.md', cardToMarkdown(markdownCard({
      id: '0b0b0b0b-1', title: 'finished', column: 'Done', comments: [{ at: DONE_AT, body: 'Merged.' }],
    })));
    put(path, 'archive/README.md', 'not a month');

    const read = readBoard(path).board;
    expect(titles(read, 'Todo')).toEqual(['one', 'two', 'three']);
    expect(titles(read, 'Doing')).toEqual(['four', 'five', 'open']);
    expect(titles(read, 'Done')).toEqual(['finished']);
    expect(cardOf(read, 'open')?.notes).toBe('Notes.');
    expect(cardOf(read, 'finished')?.comments).toEqual([{ at: DONE_AT, body: 'Merged.' }]);
  });

  // The newer copy wins, by updatedAt as card merging judges it; on a tie the Markdown one, which a
  // conversion writes before it removes the JSON. Either way one card, never two.
  it('reads one card from an id in both formats: the one changed last, and the Markdown one on a tie', () => {
    const path = project();
    const board = startingBoard();
    writeBoard(path, board);
    const one = cardOf(board, 'one');
    if (!one) throw new Error('no card one');
    const copy = (title: string, updatedAt: string | undefined) =>
      put(path, `cards/${one.id}.json`, JSON.stringify({ ...one, title, updatedAt, column: 'Done', order: 1 }));

    copy('newer', '9999-01-01T00:00:00.000Z');
    expect(titles(readBoard(path).board, 'Done')).toEqual(['newer']);
    expect(allCards(readBoard(path).board)).toHaveLength(5);
    copy('older', '0000-01-01T00:00:00.000Z');
    expect(titles(readBoard(path).board, 'Todo')).toEqual(['one', 'two', 'three']);
    copy('tied', one.updatedAt);
    expect(titles(readBoard(path).board, 'Todo')).toEqual(['one', 'two', 'three']);
    expect(titles(readBoard(path).board, 'Done')).toEqual([]);
  });

  it('sets a Markdown card that does not parse aside on a read, as a JSON one, and keeps it through a save after a look', () => {
    const path = project();
    writeBoard(path, startingBoard());
    const id = 'deadbeef-0000-4000-8000-000000000000';
    const file = put(path, 'archive/2026-12/deadbeef-broken.md', '---\nid: [unclosed\n---\n');

    const looked = peekBoard(path) ?? formerBoard();
    expect(allCards(looked)).toHaveLength(5);
    writeBoard(path, withCard(looked, 1, 'new'));
    expect(readFileSync(file, 'utf8')).toBe('---\nid: [unclosed\n---\n');
    expect(readBoard(path, false).brokenFiles).toEqual([file]);
    expect(isCardSetAside(boardFolderPath(path), id)).toBe(false);

    expect(readBoard(path).brokenFiles).toEqual([`${file}.broken`]);
    expect(isCardSetAside(boardFolderPath(path), id)).toBe(true);
    expect(isCardSetAside(boardFolderPath(path), 'deadbee0-0000-4000-8000-000000000000')).toBe(false);

    // A card whose title gave no slug is named by its short id alone.
    put(path, 'cards/feedbeef.md.broken', '');
    expect(isCardSetAside(boardFolderPath(path), 'feedbeef-0000-4000-8000-000000000000')).toBe(true);
    expect(isCardSetAside(boardFolderPath(path), 'dead')).toBe(false);
  });
});

// Where the writer puts each card (board-decision-11): `cards/<id8>-<slug>.md` while it is open, and
// `archive/<YYYY-MM>/<id8>-<slug>.md` from the month it finished, which its file keeps as finishedAt.
describe('where a card is written', () => {
  const NOVEMBER = '2026-11-03T10:00:00.000Z';

  function read(path: string, relative: string): string {
    return readFileSync(join(path, BOARD_FOLDER_PATH, relative), 'utf8');
  }

  function moved(board: Board, id: string, column: string): Board {
    const next = moveCardById(board, id, columnIndex(board, column));
    if (!next) throw new Error('no move');
    return next;
  }

  function edited(board: Board, id: string, fields: Partial<Card>): Board {
    return { columns: board.columns.map((column) => ({ ...column, cards: column.cards.map((card) => (card.id === id ? { ...card, ...fields } : card)) })) };
  }

  it('writes an open card in cards/ and a finished one in the month it finished, by its short id and title', () => {
    const path = project();
    const board = startingBoard();
    const two = cardId(board, 'two');
    const next = moved(board, two, 'Done');
    writeBoard(path, next);

    const month = cardById(next, two)?.updatedAt?.slice(0, 7);
    expect(cardFiles(path)).toContain(`archive/${month}/${shortId(two)}-two.md`);
    expect(cardFiles(path)).toContain(`cards/${shortId(cardId(board, 'one'))}-one.md`);
    expect(cardFiles(path).filter((file) => file.startsWith('archive/'))).toHaveLength(1);
    expect(read(path, `archive/${month}/${shortId(two)}-two.md`)).toMatch(/\nfinishedAt: \d{4}-\d{2}-/);
    expect(readBoard(path).board).toEqual(withSavedTypes(next));
  });

  it('keeps a finished card in its month through a later edit, and stamps a new one after it comes back', () => {
    const path = project();
    const id = 'c0ffee00-0000-4000-8000-000000000000';
    writeBoard(path, formerBoard());
    put(path, 'archive/2026-11/c0ffee00-shipped.md', cardToMarkdown({
      id, title: 'shipped', notes: '', priority: 'medium', parent: null, column: 'Done', order: 1, updatedAt: NOVEMBER, finishedAt: NOVEMBER,
    }));

    writeBoard(path, edited(readBoard(path).board, id, { notes: 'A late note.', updatedAt: '2027-01-02T00:00:00.000Z' }));
    expect(cardFiles(path)).toEqual(['archive/2026-11/c0ffee00-shipped.md']);
    expect(read(path, 'archive/2026-11/c0ffee00-shipped.md')).toContain(`finishedAt: ${NOVEMBER}`);

    const reopened = moved(readBoard(path).board, id, 'Doing');
    writeBoard(path, reopened);
    expect(cardFiles(path)).toEqual(['cards/c0ffee00-shipped.md']);
    expect(read(path, 'cards/c0ffee00-shipped.md')).not.toContain('finishedAt');

    const again = moved(readBoard(path).board, id, 'Cancelled');
    writeBoard(path, again);
    const month = allCards(again)[0].updatedAt?.slice(0, 7);
    expect(cardFiles(path)).toEqual([`archive/${month}/c0ffee00-shipped.md`]);
  });

  it('renames a retitled card\'s file, and never rewrites a card that did not change', () => {
    const path = project();
    const board = startingBoard();
    writeBoard(path, board);
    const one = cardId(board, 'one');
    const untouched = `cards/${shortId(cardId(board, 'two'))}-two.md`;
    const before = statSync(join(path, BOARD_FOLDER_PATH, untouched)).ino;

    writeBoard(path, edited(board, one, { title: 'One, renamed!' }));

    expect(cardFiles(path)).toContain(`cards/${shortId(one)}-one-renamed.md`);
    expect(cardFiles(path)).not.toContain(`cards/${shortId(one)}-one.md`);
    expect(cardFiles(path)).toHaveLength(5);
    expect(statSync(join(path, BOARD_FOLDER_PATH, untouched)).ino).toBe(before);
  });

  it('names both cards by their full id when their first eight characters are the same', () => {
    const path = project();
    const card = startingBoard().columns[1].cards[0];
    const first = 'abcdef12-1111-4000-8000-000000000000';
    const second = 'abcdef12-2222-4000-8000-000000000000';
    const board = { columns: [newColumn('Todo', [{ ...card, id: first, title: 'first' }, { ...card, id: second, title: 'second' }])] };
    writeBoard(path, board);
    expect(cardFiles(path)).toEqual([`cards/${first}-first.md`, `cards/${second}-second.md`]);
    expect(allCards(readBoard(path).board).map((entry) => entry.id)).toEqual([first, second]);
  });

  it('slugs a title to ASCII words, cut at a word, and leaves a title without any to the id', () => {
    const path = project();
    const card = startingBoard().columns[1].cards[0];
    const long = 'The board writes cards as Markdown named after their id and title, archived by month';
    writeBoard(path, { columns: [newColumn('Todo', [
      { ...card, id: '00000001-a', title: 'Café: "résumé" — 2 notes & a `code`' },
      { ...card, id: '00000002-a', title: long },
      { ...card, id: '00000003-a', title: 'کارت تازه' },
    ])] });
    expect(cardFiles(path)).toEqual([
      'cards/00000001-cafe-resume-2-notes-a-code.md',
      'cards/00000002-the-board-writes-cards-as-markdown-named-after-their-id-and.md',
      'cards/00000003.md',
    ]);
  });

  it('converts a board of JSON cards in one write, finished ones to the month of their last change', () => {
    const path = project();
    let board = startingBoard();
    const two = cardId(board, 'two');
    board = edited(moved(board, two, 'Done'), two, { updatedAt: NOVEMBER });
    writeJsonBoard(path, board);
    const before = readBoard(path).board;

    writeBoard(path, before);

    expect(cardFiles(path).filter((file) => file.endsWith('.json'))).toEqual([]);
    expect(cardFiles(path)).toHaveLength(5);
    expect(cardFiles(path)).toContain(`archive/2026-11/${shortId(two)}-two.md`);
    expect(read(path, `archive/2026-11/${shortId(two)}-two.md`)).toContain(`finishedAt: ${NOVEMBER}`);
    expect(readBoard(path).board).toEqual(withSavedTypes(before));
  });
});

// The reason for the folder: two branches each working their own card, merged, with nobody asked
// to settle a conflict. Real git, real merges.
describe('merging two branches', () => {
  function repository(board: Board): string {
    const path = project();
    git(path, 'init', '--quiet', '-b', 'main');
    mkdirSync(join(path, '.dashboard'), { recursive: true });
    writeBoard(path, board);
    git(path, 'add', '-A', '--', ...BOARD_PATHSPECS);
    git(path, 'commit', '--quiet', '-m', 'board');
    return path;
  }

  function onBranch(path: string, branch: string, edit: (board: Board) => Board): void {
    git(path, 'checkout', '--quiet', '-b', branch, 'main');
    writeBoard(path, edit(readBoard(path).board));
    git(path, 'add', '-A', '--', ...BOARD_PATHSPECS);
    git(path, 'commit', '--quiet', '-m', branch);
  }

  function mergeBoth(path: string): Board {
    git(path, 'checkout', '--quiet', 'main');
    git(path, 'merge', '--quiet', '--no-edit', 'first');
    git(path, 'merge', '--quiet', '--no-edit', 'second');
    return readBoard(path).board;
  }

  function moved(board: Board, title: string, column: string): Board {
    const next = moveCardById(board, cardId(board, title), columnIndex(board, column));
    if (!next) throw new Error('no move');
    return next;
  }

  it('merges two branches that each added a card to the same column', () => {
    const path = repository(startingBoard());
    onBranch(path, 'first', (board) => withCard(board, columnIndex(board, 'Todo'), 'added on first'));
    onBranch(path, 'second', (board) => withCard(board, columnIndex(board, 'Todo'), 'added on second'));

    const merged = mergeBoth(path);

    expect(titles(merged, 'Todo')).toEqual(expect.arrayContaining(['one', 'two', 'three', 'added on first', 'added on second']));
    expect(titles(merged, 'Todo')).toHaveLength(5);
  });

  it('merges two branches that each moved a different card, out of one column and into another', () => {
    const path = repository(startingBoard());
    onBranch(path, 'first', (board) => moved(board, 'one', 'Review'));
    onBranch(path, 'second', (board) => moved(board, 'three', 'Done'));

    const merged = mergeBoth(path);

    expect(titles(merged, 'Todo')).toEqual(['two']);
    expect(titles(merged, 'Review')).toEqual(['one']);
    expect(titles(merged, 'Done')).toEqual(['three']);
    expect(titles(merged, 'Doing')).toEqual(['four', 'five']);
  });

  it('merges two branches that each archived a different card', () => {
    const path = repository(startingBoard());
    onBranch(path, 'first', (board) => moved(board, 'one', 'Done'));
    onBranch(path, 'second', (board) => moved(board, 'four', 'Cancelled'));

    const merged = mergeBoth(path);

    expect(titles(merged, 'Done')).toEqual(['one']);
    expect(titles(merged, 'Cancelled')).toEqual(['four']);
    expect(cardFiles(path).filter((file) => file.startsWith('archive/'))).toHaveLength(2);
  });

  // The conversion lands on main while branches cut before it still hold the JSON cards, unchanged
  // from where they left main. Merging either way takes main's renames with nobody asked.
  it('merges a branch holding the old JSON cards with main\'s conversion, either way', () => {
    const path = project();
    git(path, 'init', '--quiet', '-b', 'main');
    writeJsonBoard(path, startingBoard());
    git(path, 'add', '-A', '--', ...BOARD_PATHSPECS);
    git(path, 'commit', '--quiet', '-m', 'JSON cards');
    git(path, 'checkout', '--quiet', '-b', 'in-flight');
    writeFileSync(join(path, 'work.txt'), 'work\n');
    git(path, 'add', 'work.txt');
    git(path, 'commit', '--quiet', '-m', 'work');
    git(path, 'checkout', '--quiet', 'main');
    const before = readBoard(path).board;
    writeBoard(path, before);
    git(path, 'add', '-A', '--', ...BOARD_PATHSPECS);
    git(path, 'commit', '--quiet', '-m', 'convert');

    git(path, 'checkout', '--quiet', '-b', 'main-into-branch', 'in-flight');
    git(path, 'merge', '--quiet', '--no-edit', 'main');
    expect(readBoard(path).board).toEqual(withSavedTypes(before));
    expect(cardFiles(path).filter((file) => file.endsWith('.json'))).toEqual([]);

    git(path, 'checkout', '--quiet', 'main');
    git(path, 'merge', '--quiet', '--no-edit', 'in-flight');
    expect(readBoard(path).board).toEqual(withSavedTypes(before));
    expect(cardFiles(path).filter((file) => file.endsWith('.json'))).toEqual([]);
  });

  // The first write of a board still kept in board.json happens on one branch; the other branch is
  // cut from after it, which is how the move reaches every branch once main has it.
  it('merges a branch that moved the board into its folder with a card added on main meanwhile', () => {
    const path = project();
    git(path, 'init', '--quiet', '-b', 'main');
    writeLegacyBoard(path, startingBoard());
    git(path, 'add', '-A', '--', ...BOARD_PATHSPECS);
    git(path, 'commit', '--quiet', '-m', 'board.json');
    onBranch(path, 'first', (board) => moved(board, 'one', 'Doing'));

    expect(git(path, 'show', '--name-status', '--format=', 'first')).toContain(`D\t${BOARD_FILE_PATH}`);
    git(path, 'checkout', '--quiet', 'main');
    git(path, 'merge', '--quiet', '--no-edit', 'first');
    onBranch(path, 'second', (board) => withCard(board, columnIndex(board, 'Todo'), 'after the move'));
    git(path, 'checkout', '--quiet', 'main');
    git(path, 'merge', '--quiet', '--no-edit', 'second');

    const merged = readBoard(path).board;
    expect(titles(merged, 'Doing')).toEqual(['four', 'five', 'one']);
    expect(titles(merged, 'Todo')).toEqual(['two', 'three', 'after the move']);
  });
});
