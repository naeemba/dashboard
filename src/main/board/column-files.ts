import { isRecord } from '../../shared/app/is-record';
import { CANCELLED_COLUMN, isColumnNamed, type Column } from '../../shared/board/board';
import { COLUMN_SETTINGS_FILE } from '../../shared/board/column-type';
import { jsonMistake } from '../settings/json-mistake';

// The board's two files about its columns: columns.json, their names in order, and
// column-settings.json, what each one is (board-decision-21). Two, because an app from before column
// types writes columns.json anew from the names alone at every save, and would take the settings with it.
//
// Both parsers throw on a file that cannot be read whole, and the writers then hand the file's own text
// back: what a person wrote is never replaced because of a comma.

export const COLUMNS_FILE = 'columns.json';
// Checked in beside the board's docs; an editor marks a mistake by it, and the app never reads it.
export const COLUMN_SETTINGS_SCHEMA_URL = 'https://raw.githubusercontent.com/naeemba/dashboard/main/docs/board/column-settings.schema.json';

// Its own words for a mistake: JSON.parse's name no line, and none at all for a list ending in a comma.
function parsedText(text: string): unknown {
  if (text.trim() === '') throw new Error('the file is empty');
  const mistake = jsonMistake(text);
  if (mistake !== null) throw new Error(mistake);
  return JSON.parse(text);
}

export function parseColumnNames(text: string): string[] {
  const stored = parsedText(text);
  const names = isRecord(stored) ? stored.columns : undefined;
  if (!Array.isArray(names) || !names.every((name) => typeof name === 'string')) {
    throw new Error(`columns must be a list of names; what a column is goes in ${COLUMN_SETTINGS_FILE}`);
  }
  return names;
}

// Each column's settings by its name, as written: a mistake in one is that column's (column-type.ts).
export type ColumnSettings = Record<string, unknown>;

export function parseColumnSettings(text: string): ColumnSettings {
  return settingsFile(text).columns;
}

// Names are matched as columnNamed matches them, whatever their case.
export function settingsFor(settings: ColumnSettings | null, name: string): unknown {
  return Object.entries(settings ?? {}).find(([each]) => isColumnNamed(each, name))?.[1];
}

function settingsFile(text: string): { file: Record<string, unknown>; columns: ColumnSettings } {
  const file = parsedText(text);
  if (!isRecord(file) || !isRecord(file.columns)) throw new Error('columns must be an object, each column\'s settings under its name');
  return { file, columns: file.columns };
}

export function columnNamesText(columns: readonly Column[], onDisk: string | null): string {
  if (onDisk !== null && parsedOrNull(parseColumnNames, onDisk) === null) return onDisk;
  return `${JSON.stringify({ columns: columns.map((column) => column.name) }, null, 2)}\n`;
}

// Every column with its settings, in the board's order; one with none gets the type its name says. A
// column the board does not hold (the manager's empty Ship) keeps its entry. The text already there is
// kept when it says the same, so a file laid out by hand stays so.
//
// While any column has a mistake no type is filled in: with the cancelled column's type misspelt the
// board gets a Cancelled of its own, and an entry for it would keep both once the word is mended. Nor
// for an empty Cancelled beside another cancelled column: a merge with a board read before the mend
// brings that one along, and with no entry the next read leaves it out.
export function columnSettingsText(columns: readonly Column[], onDisk: string | null): string {
  const read = onDisk === null ? null : parsedOrNull(settingsFile, onDisk);
  if (onDisk !== null && read === null) return onDisk;
  const { file, columns: stored } = read ?? { file: {}, columns: {} };
  const unclear = columns.some((column) => column.problem !== undefined);
  const isSpareCancelled = (column: Column): boolean => isColumnNamed(column.name, CANCELLED_COLUMN)
    && column.cards.length === 0 && columns.some((other) => other !== column && other.type === 'cancelled');
  // Asked of undefined, never `??`: an entry of null is a mistake somebody has yet to mend.
  const entryOf = (column: Column): unknown => {
    const written = column.settings === undefined ? settingsFor(stored, column.name) : column.settings;
    return written === undefined && !unclear && !isSpareCancelled(column) ? { type: column.type } : written;
  };
  const wanted = Object.fromEntries([
    ...columns.map((column) => [column.name, entryOf(column)] as const).filter(([, entry]) => entry !== undefined),
    ...Object.entries(stored).filter(([name]) => !columns.some((column) => isColumnNamed(column.name, name))),
  ]);
  if (onDisk !== null && JSON.stringify(wanted) === JSON.stringify(stored)) return onDisk;
  return `${JSON.stringify({ $schema: COLUMN_SETTINGS_SCHEMA_URL, ...file, columns: wanted }, null, 2)}\n`;
}

export function parsedOrNull<T>(parse: (text: string) => T, text: string): T | null {
  try {
    return parse(text);
  } catch {
    return null;
  }
}
