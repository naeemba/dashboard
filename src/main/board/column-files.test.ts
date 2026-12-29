import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyBoard, newColumn, type Board, type Card } from '../../shared/board/board';
import { COLUMN_SETTINGS_FILE, COLUMN_TYPES } from '../../shared/board/column-type';
import { temporaryFolder } from '../testing/temporary-folder';
import { BOARD_FOLDER_PATH, boardSnapshot, peekBoard, readBoard, writeBoard } from './board-store';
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

// Every column the app would otherwise add is there, so what a test reads is what it wrote.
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
    writeBoard(path, emptyBoard());
    rmSync(file(path, COLUMN_SETTINGS_FILE));
    const { board } = readBoard(path);
    expect(board).toEqual(emptyBoard());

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

  it('keeps the entry of a column the saved board does not hold', () => {
    const path = customProject();
    const { board } = readBoard(path);
    writeBoard(path, { columns: [...board.columns.filter((each) => each.name !== 'Ship'), newColumn('Later', [])] });
    expect(savedSettings(path)).toEqual({ ...CUSTOM_SETTINGS, Later: { type: 'in progress' } });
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
    expect(savedSettings(path)).toEqual(wrong);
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

  it('shows one put back that holds a card by now, where that app put it', () => {
    const path = customProject();
    put(path, COLUMNS_FILE, { columns: ['Cancelled', ...Object.keys(CUSTOM)] });
    put(path, 'cards/dropped0-dropped.md', cardToMarkdown({ ...shipped, id: 'dropped0', title: 'dropped', column: 'Cancelled', order: 1 }));
    expect(readBoard(path).board.columns[0]).toMatchObject({ name: 'Cancelled', type: 'cancelled', cards: [{ title: 'dropped' }] });
  });
});
