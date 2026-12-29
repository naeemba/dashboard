import { isRecord } from '../app/is-record';

// What a column means (board-decision-21): the app asks a column's type, never its name. `not started`
// waits, `in progress` is under way, `finished` is done, and `cancelled` will not be done and counts in
// no milestone total.
export const COLUMN_TYPES = ['not started', 'in progress', 'finished', 'cancelled'] as const;
export type ColumnType = typeof COLUMN_TYPES[number];

// The file a column's settings are in, and its path as a person is told of it.
export const COLUMN_SETTINGS_FILE = 'column-settings.json';
const COLUMN_SETTINGS_PATH = `.dashboard/board/${COLUMN_SETTINGS_FILE}`;

// The one place a name still says a type: a column with nothing saved about it, as on every board from
// before there were types.
const TYPES_BY_NAME: ReadonlyMap<string, ColumnType> = new Map([
  ['backlog', 'not started'], ['todo', 'not started'], ['done', 'finished'], ['cancelled', 'cancelled'],
]);

export function typeFromName(name: string): ColumnType {
  return TYPES_BY_NAME.get(name.trim().toLowerCase()) ?? 'in progress';
}

function isColumnType(value: unknown): value is ColumnType {
  return COLUMN_TYPES.some((type) => type === value);
}

export type ColumnMeaning = {
  type: ColumnType;
  // The column's entry in the settings file as it was read, mistakes and all, so writing the board
  // puts back what the person wrote. Absent for a column with none.
  settings?: unknown;
  // What is wrong with that entry, naming the file and the field. Such a column starts nothing.
  problem?: string;
};

// A field this version does not know is a mistake too: a misspelt one would otherwise do nothing in
// silence, and one from a newer version asks for something this one cannot do.
function mistakesIn(settings: unknown): string[] {
  if (!isRecord(settings)) return [' must be an object, like { "type": "finished" }'];
  const unknown = Object.keys(settings).filter((field) => field !== 'type').map((field) => `.${field} is not a setting of a column`);
  if (isColumnType(settings.type)) return unknown;
  const found = settings.type === undefined ? 'and is missing' : `not ${JSON.stringify(settings.type)}`;
  return [`.type must be one of ${COLUMN_TYPES.map((type) => `"${type}"`).join(', ')}, ${found}`, ...unknown];
}

// A column whose type cannot be read has the one its name says until it is mended.
export function columnMeaning(name: string, settings?: unknown): ColumnMeaning {
  if (settings === undefined) return { type: typeFromName(name) };
  const type = isRecord(settings) && isColumnType(settings.type) ? settings.type : typeFromName(name);
  const mistakes = mistakesIn(settings);
  if (mistakes.length === 0) return { type, settings };
  return { type, settings, problem: `${COLUMN_SETTINGS_PATH}: ${mistakes.map((mistake) => `columns.${name}${mistake}`).join('; ')}` };
}
