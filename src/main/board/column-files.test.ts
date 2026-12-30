import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyBoard, moveCardById, newColumn, type Board, type Card } from '../../shared/board/board';
import { formerBoard } from '../../shared/board/test-board';
import { COLUMN_SETTINGS_FILE, COLUMN_TYPES } from '../../shared/board/column-type';
import { ALL_CARDS, milestoneStatus, statusText } from '../../shared/board/milestones';
import { temporaryFolder } from '../testing/temporary-folder';
import { BOARD_FOLDER_PATH, boardSnapshot, peekBoard, readBoard, writeBoard } from './board-store';
import { runBoardCommand } from './board-cli';
import { cardToMarkdown } from './card-file.mjs';
import { COLUMN_SETTINGS_SCHEMA_URL, COLUMNS_FILE } from './column-files';

const NOVEMBER = '2026-11-03T10:00:00.000Z';
const ARCHIVED = 'archive/2026-11/c0ffee00-shipped.md';
const shipped: Card = { id: 'c0ffee00-0000-4000-8000-000000000000', title: 'shipped', notes: '', priority: 'medium', parent: null };

function file(path: string, name: string): string {
  return join(path, BOARD_FOLDER_PATH, name);
}

function put(path: string, name: string, content: unknown): string {
  const text = typeof content === 'string' ? content : JSON.stringify(content);
  mkdirSync(join(file(path, name), '..'), { recursive: true });
  writeFileSync(file(path, name), text);
  return text;
}

function read(path: string, name: string): string {
  return readFileSync(file(path, name), 'utf8');
}

function savedSettings(path: string): Record<string, unknown> {
  return (JSON.parse(read(path, COLUMN_SETTINGS_FILE)) as { columns: Record<string, unknown> }).columns;
}

const project = (): string => temporaryFolder('column-files-');
const names = (board: Board): string[] => board.columns.map((column) => column.name);
const column = (board: Board, name: string) => board.columns.find((each) => each.name === name);

const CUSTOM = { Ideas: 'not started', Backlog: 'not started', Ship: 'in progress', Building: 'in progress', Review: 'in progress', Shipped: 'finished', Dropped: 'cancelled' };
const CUSTOM_SETTINGS = Object.fromEntries(Object.entries(CUSTOM).map(([name, type]) => [name, { type }]));

function customProject(): string {
  const path = project();
  put(path, COLUMNS_FILE, { columns: Object.keys(CUSTOM) });
  put(path, COLUMN_SETTINGS_FILE, { columns: CUSTOM_SETTINGS });
  put(path, ARCHIVED, cardToMarkdown({ ...shipped, column: 'Shipped', order: 1, updatedAt: NOVEMBER, finishedAt: NOVEMBER }));
  return path;
}

describe('the types of a board\'s columns', () => {
  it('come from their names on a board with no settings file, and the next save writes them down', () => {
    const path = project();
    writeBoard(path, formerBoard());
    rmSync(file(path, COLUMN_SETTINGS_FILE));
    const { board } = readBoard(path);
    expect(board).toEqual(formerBoard());

    expect(writeBoard(path, board)).toBe(boardSnapshot(path));
    expect(JSON.parse(read(path, COLUMN_SETTINGS_FILE))).toEqual({
      $schema: COLUMN_SETTINGS_SCHEMA_URL,
      columns: {
        Backlog: { type: 'not started' }, Todo: { type: 'not started' }, Ship: { type: 'in progress' }, Doing: { type: 'in progress' },
        Review: { type: 'in progress' }, Done: { type: 'finished' }, Cancelled: { type: 'cancelled' },
      },
    });
  });

  it('come from the settings file, matching names whatever their case', () => {
    const path = customProject();
    put(path, COLUMN_SETTINGS_FILE, { columns: { ...CUSTOM_SETTINGS, Shipped: undefined, shipped: { type: 'finished' } } });
    const { board } = readBoard(path);
    expect(Object.fromEntries(board.columns.map(({ name, type }) => [name, type]))).toEqual(CUSTOM);
  });

  it('archive a card in a finished column of any name', () => {
    const path = project();
    writeBoard(path, { columns: [newColumn('Shipped', [{ ...shipped, updatedAt: NOVEMBER }], { type: 'finished' })] });
    expect(read(path, ARCHIVED)).toContain('finishedAt: ');
  });

  it('are the ones the schema offers', () => {
    const schema = JSON.parse(readFileSync('docs/board/column-settings.schema.json', 'utf8')) as {
      properties: { columns: { additionalProperties: { properties: { type: { enum: string[] } } } } };
    };
    expect(schema.properties.columns.additionalProperties.properties.type.enum).toEqual([...COLUMN_TYPES]);
  });
});

describe('a settings file written by hand', () => {
  it('adds a column it alone names, beside its neighbours there', () => {
    const path = customProject();
    const { Ideas, ...rest } = CUSTOM_SETTINGS;
    put(path, COLUMN_SETTINGS_FILE, { columns: { Ideas, Someday: { type: 'not started' }, ...rest } });
    const { board } = readBoard(path);
    expect(names(board)).toEqual(['Ideas', 'Someday', ...Object.keys(CUSTOM).slice(1)]);
    expect(column(board, 'Someday')?.type).toBe('not started');
  });

  it('is left as it was laid out by a save that changes no column', () => {
    const path = customProject();
    const text = read(path, COLUMN_SETTINGS_FILE);
    writeBoard(path, readBoard(path).board);
    expect(read(path, COLUMN_SETTINGS_FILE)).toBe(text);
  });

  it('loses the entry of a column taken off the board', () => {
    const path = customProject();
    const { board } = readBoard(path);
    writeBoard(path, { columns: [...board.columns.filter((each) => each.name !== 'Ship'), newColumn('Later', [])] });
    expect(savedSettings(path)).toEqual({ ...CUSTOM_SETTINGS, Ship: undefined, Later: { type: 'in progress' } });
  });

  it('shows a mistake on its own column alone, and keeps it as written through a save', () => {
    const path = customProject();
    const wrong = { ...CUSTOM_SETTINGS, Shipped: { type: 'finshed' } };
    put(path, COLUMN_SETTINGS_FILE, { columns: wrong });
    const { board, brokenFiles } = readBoard(path, false);
    expect(board.columns.filter((each) => each.problem !== undefined).map((each) => each.name)).toEqual(['Shipped']);
    expect(column(board, 'Shipped')?.problem).toContain('column-settings.json: columns.Shipped.type');
    expect([board.problem, brokenFiles]).toEqual([undefined, []]);

    writeBoard(path, { columns: [...board.columns, newColumn('Later', [])] });
    expect(savedSettings(path)).toMatchObject(wrong);
    // A typo is not a reopening: the card finished in November stays filed there.
    expect(read(path, ARCHIVED)).toContain(`finishedAt: ${NOVEMBER}`);
  });

  it('gets no second cancelled column from a save made while the type of its own is misspelt', () => {
    const path = customProject();
    put(path, COLUMN_SETTINGS_FILE, { columns: { ...CUSTOM_SETTINGS, Dropped: { type: 'canceled' } } });
    writeBoard(path, readBoard(path).board);
    put(path, COLUMN_SETTINGS_FILE, { columns: { ...savedSettings(path), Dropped: { type: 'cancelled' } } });
    expect(names(readBoard(path).board)).toEqual(Object.keys(CUSTOM));
  });

  it('keeps an entry of null, and its mistake, through a save', () => {
    const path = customProject();
    const wrong = { ...CUSTOM_SETTINGS, Shipped: null };
    put(path, COLUMN_SETTINGS_FILE, { columns: wrong });
    writeBoard(path, { columns: [...readBoard(path).board.columns, newColumn('Later', [])] });
    expect(savedSettings(path)).toEqual({ ...wrong, Later: { type: 'in progress' } });
    expect(column(readBoard(path).board, 'Shipped')?.problem).toContain('must be an object');
  });

  it('leaves an empty column it does not name where columns.json has it', () => {
    const path = project();
    const listed = ['Backlog', 'Todo', 'Ship', 'Doing', 'Review', 'QA', 'Shipped', 'Cancelled', 'Parked'];
    put(path, COLUMNS_FILE, { columns: listed });
    put(path, COLUMN_SETTINGS_FILE, { columns: { Shipped: { type: 'finished' } } });
    expect(names(readBoard(path).board)).toEqual(listed);
  });
});

const OWN = { Ideas: { type: 'not started' }, Building: { type: 'in progress' }, Shipped: { type: 'finished' } };

function ownProject(): string {
  const path = project();
  put(path, COLUMNS_FILE, { columns: Object.keys(OWN) });
  put(path, COLUMN_SETTINGS_FILE, { columns: OWN });
  return path;
}

describe('a board that leaves out columns of the default ones', () => {
  it('has exactly the columns it names, before and after a save', () => {
    const path = ownProject();
    const { board } = readBoard(path);
    expect(names(board)).toEqual(Object.keys(OWN));
    writeBoard(path, board);
    expect(names(readBoard(path).board)).toEqual(Object.keys(OWN));
  });

  it('shows a card naming another column in one of that name, in progress, until the card leaves it', () => {
    const path = ownProject();
    put(path, 'cards/stray000-stray.md', cardToMarkdown({ ...shipped, id: 'stray000', title: 'stray', column: 'Done', order: 1 }));
    const { board } = readBoard(path);
    expect(names(board)).toEqual([...Object.keys(OWN), 'Done']);
    expect(column(board, 'Done')).toMatchObject({ type: 'in progress', unlisted: true, cards: [{ title: 'stray' }] });

    writeBoard(path, board);
    expect(JSON.parse(read(path, COLUMNS_FILE))).toEqual({ columns: Object.keys(OWN) });
    expect(savedSettings(path)).toEqual(OWN);

    writeBoard(path, moveCardById(board, 'stray000', 0)!);
    expect(names(readBoard(path).board)).toEqual(Object.keys(OWN));
  });

  it('keeps the finish date of a card whose finished column was taken off', () => {
    const path = ownProject();
    put(path, ARCHIVED, cardToMarkdown({ ...shipped, column: 'Done', order: 1, updatedAt: NOVEMBER, finishedAt: NOVEMBER }));
    writeBoard(path, readBoard(path).board);
    expect(read(path, ARCHIVED)).toContain(`finishedAt: ${NOVEMBER}`);
  });

  it.each([
    [['Backlog', 'Ideas', 'Ship', 'Building', 'Review', 'Shipped', 'Cancelled'], { Building: OWN.Building, Shipped: OWN.Shipped }],
    [['Backlog', 'Todo', 'Ship', 'Doing', 'Review', 'Done', 'Cancelled'], { Todo: { type: 'not started' }, Done: { type: 'finished' } }],
  ])('keeps all of %j when a settings file begun by hand names two', (listed, columns) => {
    const path = project();
    put(path, COLUMNS_FILE, { columns: listed });
    put(path, COLUMN_SETTINGS_FILE, { columns });
    expect(names(readBoard(path).board)).toEqual(listed);
  });

  it('shows cards naming a column off the board in two spellings in one column', () => {
    const path = ownProject();
    for (const [id, column] of [['old00001', 'Old'], ['old00002', 'old']]) put(path, `cards/${id}-old.md`, cardToMarkdown({ ...shipped, id, column, order: 1 }));
    expect(readBoard(path).board.columns.slice(3).map((each) => each.cards.length)).toEqual([2]);
  });

  it('does not get Backlog, Ship, Review and Cancelled from an older app that saved it', () => {
    const path = ownProject();
    put(path, COLUMNS_FILE, { columns: ['Backlog', 'Ideas', 'Ship', 'Building', 'Review', 'Shipped', 'Cancelled'] });
    expect(names(readBoard(path).board)).toEqual(Object.keys(OWN));
  });
});

describe('a column file that cannot be read', () => {
  it.each([
    [COLUMNS_FILE, '{ "columns": ["Ideas",] }'],
    [COLUMNS_FILE, '{ "columns": [{ "name": "Ideas" }] }'],
    [COLUMN_SETTINGS_FILE, '{ "columns": { "Ideas": { "type": "not started" }, } }'],
    [COLUMN_SETTINGS_FILE, '{ "columns": ["Ideas"] }'],
  ])('%s is named on the board and never written over: %s', (name, text) => {
    const path = customProject();
    put(path, name, text);

    const { board, brokenFiles } = readBoard(path, false);
    expect(board.problem).toContain(`.dashboard/board/${name} cannot be read: `);
    expect(brokenFiles).toEqual([file(path, name)]);
    // Not moved aside, so the screen's read has nothing to name there.
    expect(readBoard(path)).toMatchObject({ brokenFiles: [], board: { problem: board.problem } });
    expect(peekBoard(path)?.problem).toBe(board.problem);
    expect(column(board, 'Shipped')?.cards.map((card) => card.title)).toEqual(['shipped']);

    writeBoard(path, board);
    expect(read(path, name)).toBe(text);
    expect(read(path, ARCHIVED)).toContain(`finishedAt: ${NOVEMBER}`);
  });
});

// Such an app knows columns.json alone: it writes the names anew at every save, with the empty columns
// it cannot do without put back.
describe('a board an app from before column types has saved', () => {
  it('keeps every column, its place and its settings, and does not show an empty one put back', () => {
    const path = customProject();
    const before = readBoard(path).board;
    put(path, COLUMNS_FILE, { columns: [...Object.keys(CUSTOM), 'Cancelled'] });
    expect(readBoard(path).board).toEqual(before);
  });

  it('keeps a new board at its four columns', () => {
    const path = project();
    writeBoard(path, emptyBoard());
    put(path, COLUMNS_FILE, { columns: ['Backlog', 'To do', 'Ship', 'Doing', 'Review', 'Done', 'Cancelled'] });
    expect(readBoard(path).board).toEqual(emptyBoard());
  });

  it('has the former columns when no file names any, also at the read that sets a damaged board.json aside', () => {
    const path = project();
    put(path, 'cards/waiting0-waiting.md', cardToMarkdown({ ...shipped, id: 'waiting0', title: 'waiting', column: 'Review', order: 1 }));
    writeFileSync(join(path, '.dashboard', 'board.json'), '{"columns": [');
    const { board } = readBoard(path);
    expect(names(board)).toEqual(names(formerBoard()));
    expect(column(board, 'Review')?.cards.map((card) => card.title)).toEqual(['waiting']);
  });

  it('shows one put back that holds a card by now, where that app put it', () => {
    const path = customProject();
    put(path, COLUMNS_FILE, { columns: ['Cancelled', ...Object.keys(CUSTOM)] });
    put(path, 'cards/dropped0-dropped.md', cardToMarkdown({ ...shipped, id: 'dropped0', title: 'dropped', column: 'cancelled', order: 1 }));
    expect(readBoard(path).board.columns[0]).toMatchObject({ name: 'Cancelled', type: 'cancelled', cards: [{ title: 'dropped' }] });
  });
});

// The board command's own words on files read back after each, as a person working such a board has it.
describe('a board with Ideas, Building and Shipped, worked by command', () => {
  function worked(): { path: string; run: (...words: string[]) => string } {
    const path = ownProject();
    const run = (...words: string[]): string => {
      const result = runBoardCommand(readBoard(path, false).board, words, () => words[1]);
      if (result.ok && result.board !== null) writeBoard(path, result.board);
      return result.ok ? result.output : result.message;
    };
    return { path, run };
  }

  it('adds, moves, lists and counts its cards, through a save by an older app', () => {
    const { path, run } = worked();
    expect(run('add', 'one')).toBe('one  Ideas  one');
    run('add', 'two', '--column', 'building');
    expect(run('move', 'one', 'Shipped')).toBe('one  →  Shipped');
    expect(run('move', 'one', 'Review')).toBe('no column called Review; this board has Ideas, Building, Shipped');
    put(path, COLUMNS_FILE, { columns: ['Backlog', 'Ideas', 'Ship', 'Building', 'Shipped', 'Review', 'Cancelled'] });
    run('add', 'three');

    expect(run('list')).toMatch(/^Ideas .* three\nBuilding .* two\n+1 card in Shipped not shown/);
    expect(JSON.parse(read(path, COLUMNS_FILE))).toEqual({ columns: Object.keys(OWN) });
    expect(savedSettings(path)).toEqual(OWN);
    const { board } = readBoard(path);
    const waiting = { reviewing: new Set<string>(), asking: new Set<string>(), failing: new Set<string>(), ended: new Set<string>() };
    expect(statusText(milestoneStatus(board, ALL_CARDS, waiting))).toBe('1/3 done · next: three');
  });

  it('shows the card left in a column taken off, until it is moved', () => {
    const { path, run } = worked();
    run('add', 'two', '--column', 'Building');
    const { Building, ...rest } = OWN;
    put(path, COLUMNS_FILE, { columns: Object.keys(rest) });
    put(path, COLUMN_SETTINGS_FILE, { columns: rest });
    run('add', 'three');
    expect(column(readBoard(path).board, 'Building')).toMatchObject({ ...Building, unlisted: true, cards: [{ title: 'two' }] });

    run('move', 'two', 'Ideas');
    expect(names(readBoard(path).board)).toEqual(['Ideas', 'Shipped']);
  });
});
