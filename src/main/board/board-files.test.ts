import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addCard, allCards, emptyBoard, moveCardById, type Board } from '../../shared/board/board';
import { BOARD_FILE_PATH, BOARD_FOLDER_PATH, BOARD_PATHSPECS, boardFolderPath, boardSnapshot, peekBoard, readBoard, writeBoard } from './board-store';
import { isCardSetAside } from './board-files';
import { cardToMarkdown, type StoredCard } from './card-file.mjs';
import { git, useGitTestEnvironment, writeLegacyBoard } from './create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';

// The board kept one file per card: the move off board.json, and the merges it exists for.

useGitTestEnvironment();

function project(): string {
  return temporaryFolder('board-files-');
}

function cardsFolder(projectPath: string): string {
  return join(projectPath, BOARD_FOLDER_PATH, 'cards');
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

// A project whose folder board has no cards yet, for a test that writes its own card files by hand:
// columns.json is the only file it flushes.
function emptyFolderBoard(): string {
  const path = project();
  writeBoard(path, emptyBoard());
  mkdirSync(cardsFolder(path), { recursive: true });
  return path;
}

// A small board with cards in two columns, the starting point of every merge below.
function startingBoard(): Board {
  let board = emptyBoard();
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
    expect(readdirSync(cardsFolder(path))).toHaveLength(allCards(before).length);
    expect(readBoard(path).board).toEqual(before);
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
    expect(changed).toEqual([`${cardId(board, 'one')}.json`]);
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
    expect(readdirSync(cardsFolder(path))).not.toContain(`${gone}.json`);
  });

  // Copying a card's file is the obvious way to make a similar card by hand, and the id comes with it.
  it('names a card file by an id that cannot leave the folder', () => {
    const path = project();
    writeBoard(path, { columns: [{ name: 'Todo', cards: [{ ...startingBoard().columns[1].cards[0], id: '../../escape' }] }] });
    expect(readdirSync(cardsFolder(path))).toEqual(['..%2F..%2Fescape.json']);
    expect(allCards(readBoard(path).board).map((card) => card.id)).toEqual(['../../escape']);
  });

  it('sets a card file that does not parse aside on a read, and leaves it alone on a look', () => {
    const path = project();
    writeBoard(path, startingBoard());
    writeFileSync(join(cardsFolder(path), 'broken.json'), '{');

    expect(allCards(peekBoard(path) ?? emptyBoard())).toHaveLength(5);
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

    const looked = peekBoard(path) ?? emptyBoard();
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

  // A card file in the board folder, at a path relative to it.
  function put(path: string, relative: string, text: string): string {
    const file = join(path, BOARD_FOLDER_PATH, relative);
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, text);
    return file;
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
      put(path, `cards/${one.id.slice(0, 8)}-one.md`, cardToMarkdown({ ...one, title, updatedAt, column: 'Done', order: 1 }));

    copy('newer', '9999-01-01T00:00:00.000Z');
    expect(titles(readBoard(path).board, 'Done')).toEqual(['newer']);
    expect(allCards(readBoard(path).board)).toHaveLength(5);
    copy('older', '0000-01-01T00:00:00.000Z');
    expect(titles(readBoard(path).board, 'Todo')).toEqual(['one', 'two', 'three']);
    copy('tied', one.updatedAt);
    expect(titles(readBoard(path).board, 'Done')).toEqual(['tied']);
  });

  it('writes a Markdown card back as Markdown where it is, a new card as JSON, and removes the copy that lost', () => {
    const path = project();
    const board = startingBoard();
    writeBoard(path, board);
    const one = cardOf(board, 'one');
    if (!one) throw new Error('no card one');
    const archived = `archive/2026-12/${one.id.slice(0, 8)}-one.md`;
    const file = put(path, archived, cardToMarkdown({ ...one, column: 'Done', order: 1 }));

    const read = readBoard(path).board;
    const moved = moveCardById(read, one.id, columnIndex(read, 'Todo'));
    if (!moved) throw new Error('no move');
    const next = withCard(moved, columnIndex(moved, 'Backlog'), 'new');
    const snapshot = writeBoard(path, next);

    expect(snapshot).toBe(boardSnapshot(path));
    const written = readFileSync(file, 'utf8');
    expect(written).toMatch(/\ncolumn: Todo\n/);
    expect(readdirSync(cardsFolder(path))).not.toContain(`${one.id}.json`);
    expect(readdirSync(cardsFolder(path))).toContain(`${cardId(next, 'new')}.json`);
    expect(readdirSync(cardsFolder(path)).filter((name) => name.endsWith('.md'))).toEqual([]);
    expect(readBoard(path).board).toEqual(next);

    writeBoard(path, next);
    expect(readFileSync(file, 'utf8')).toBe(written);
  });

  it('sets a Markdown card that does not parse aside on a read, as a JSON one, and keeps it through a save after a look', () => {
    const path = project();
    writeBoard(path, startingBoard());
    const id = 'deadbeef-0000-4000-8000-000000000000';
    const file = put(path, 'archive/2026-12/deadbeef-broken.md', '---\nid: [unclosed\n---\n');

    const looked = peekBoard(path) ?? emptyBoard();
    expect(allCards(looked)).toHaveLength(5);
    writeBoard(path, withCard(looked, 1, 'new'));
    expect(readFileSync(file, 'utf8')).toBe('---\nid: [unclosed\n---\n');
    expect(readBoard(path, false).brokenFiles).toEqual([file]);
    expect(isCardSetAside(boardFolderPath(path), id)).toBe(false);

    expect(readBoard(path).brokenFiles).toEqual([`${file}.broken`]);
    expect(isCardSetAside(boardFolderPath(path), id)).toBe(true);
    expect(isCardSetAside(boardFolderPath(path), 'deadbee0-0000-4000-8000-000000000000')).toBe(false);
    expect(isCardSetAside(boardFolderPath(path), 'dead')).toBe(false);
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
