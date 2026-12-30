import { isRecord } from '../../shared/app/is-record';
import { BACKLOG_COLUMN, CANCELLED_COLUMN, DEFAULT_COLUMNS, isColumnNamed, neighbourRow, REVIEW_COLUMN, SHIP_COLUMN, writtenSettings, type Column } from '../../shared/board/board';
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

// What an app from before column types puts back, empty, at every save of a board that leaves it out.
const OLDER_APP_COLUMNS = [BACKLOG_COLUMN, SHIP_COLUMN, REVIEW_COLUMN, CANCELLED_COLUMN];

// The board's columns in order: columns.json's, then one only the settings file names, beside its
// neighbours there, so a column can be added by hand in that file alone; the default ones when neither
// names any.
//
// An older app's four are left out while empty and without settings, once that app looks to have listed
// them: all four are there, as after each of its saves, and every other column has settings, as after any
// save of this app's. In a settings file somebody began by hand one column without an entry is enough for
// the four to stay.
export function boardColumnNames(stored: readonly string[], settings: ColumnSettings | null, holdsCards: ReadonlySet<unknown>): string[] {
  const listed = [...new Set(stored)];
  const isOlderApps = (name: string): boolean => OLDER_APP_COLUMNS.some((each) => isColumnNamed(name, each));
  const isSet = (name: string): boolean => settingsFor(settings, name) !== undefined;
  const others = listed.filter((name) => !isOlderApps(name));
  const olderAppSaved = OLDER_APP_COLUMNS.every((each) => listed.some((name) => isColumnNamed(name, each)))
    && others.length > 0 && others.every(isSet);
  const isHeld = (name: string): boolean => [...holdsCards].some((column) => typeof column === 'string' && isColumnNamed(name, column));
  const names = listed.filter((name) => !olderAppSaved || !isOlderApps(name) || isSet(name) || isHeld(name));
  const order = Object.keys(settings ?? {});
  for (const name of order) {
    if (!names.some((each) => isColumnNamed(each, name))) names.splice(neighbourRow(names, order, name) ?? names.length, 0, name);
  }
  return names.length === 0 ? DEFAULT_COLUMNS : names;
}

function settingsFile(text: string): { file: Record<string, unknown>; columns: ColumnSettings } {
  const file = parsedText(text);
  if (!isRecord(file) || !isRecord(file.columns)) throw new Error('columns must be an object, each column\'s settings under its name');
  return { file, columns: file.columns };
}

export function columnNamesText(columns: readonly Column[], onDisk: string | null): string {
  if (onDisk !== null && parsedOrNull(parseColumnNames, onDisk) === null) return onDisk;
  return `${JSON.stringify({ columns: listedOnly(columns).map((column) => column.name) }, null, 2)}\n`;
}

// An unlisted column is in neither file: written there, it would be one of the board's from then on.
function listedOnly(columns: readonly Column[]): Column[] {
  return columns.filter((column) => column.unlisted !== true);
}

// Every column with its settings, in the board's order; one with none gets the type its name says. The
// entry of a column the board does not hold goes, or a column taken off the board would be back at the
// next read. The text already there is kept when it says the same, so a file laid out by hand stays so.
export function columnSettingsText(columns: readonly Column[], onDisk: string | null): string {
  const read = onDisk === null ? null : parsedOrNull(settingsFile, onDisk);
  if (onDisk !== null && read === null) return onDisk;
  const { file, columns: stored } = read ?? { file: {}, columns: {} };
  // Asked of undefined, never `??`: an entry of null is a mistake somebody has yet to mend.
  const entryOf = (column: Column): unknown => {
    const written = column.settings === undefined ? settingsFor(stored, column.name) : column.settings;
    return written === undefined ? writtenSettings(column) : written;
  };
  const wanted = Object.fromEntries(listedOnly(columns).map((column) => [column.name, entryOf(column)]));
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
