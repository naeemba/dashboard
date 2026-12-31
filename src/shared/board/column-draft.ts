import type { Refused } from '../app/bridge';
import { isRecord } from '../app/is-record';
import { isFinishedType, listedColumn, listedColumns, newColumn, spelledIn, writtenSettings, type Board, type Column } from './board';
import { changedSettings } from './board-merge';
import { NEW_COLUMN_TYPE, withColumnAdded, withColumnPlaced, withColumnRenamed } from './column-changes';
import { COLUMN_TARGETS, PULL_REQUEST_SETTINGS, type ColumnMeaning, type ColumnTarget } from './column-type';

// A column's settings while they are changed, and what a save of them writes or refuses (board-decision-33).

const SETTING_FIELDS = ['type', 'instruction', 'agent', 'model', ...COLUMN_TARGETS, ...PULL_REQUEST_SETTINGS] as const;
type SettingField = (typeof SETTING_FIELDS)[number];
type SettingsDraft = Pick<ColumnMeaning, SettingField>;
// What the form holds until it is saved. `after` is the column it stands right of, '' for the first place.
export type ColumnDraft = SettingsDraft & { name: string; after: string };
export type FormField = keyof ColumnDraft;

const settingsOf = (column: Column): SettingsDraft =>
  Object.fromEntries(SETTING_FIELDS.flatMap((field) => (column[field] === undefined ? [] : [[field, column[field]]]))) as SettingsDraft;

export function draftOf(board: Board, index: number): ColumnDraft {
  const column = board.columns[index];
  return { name: column.name, after: index === 0 ? '' : board.columns[index - 1].name, ...settingsOf(column) };
}

// Beside the column at `index`, or beside the last one of the board's own when that one is not.
export function newColumnDraft(board: Board, index: number): ColumnDraft {
  const own = listedColumns(board);
  return { name: '', after: (own[index] ?? own.at(-1))?.name ?? '', type: NEW_COLUMN_TYPE };
}

export const isChanged = (opened: ColumnDraft, draft: ColumnDraft): boolean => changedSettings(opened, draft).length > 0;

// A text box writes every line ending as \n, so a text opened there and left alone comes back changed.
const asBoxed = (text: string | undefined): string => (text ?? '').replace(/\r\n?/g, '\n').trim();

// One field changed. A text is kept trimmed, as the column reads it: main compares what was read by saving with
// that. An empty text is no text, and a model goes with the agent it was one of. An instruction
// that was only opened stays as it was: one taken as rewritten would count as read (readBySaving).
export function withField<Field extends FormField>(draft: ColumnDraft, field: Field, value: ColumnDraft[Field]): ColumnDraft {
  if (field === 'name' || field === 'after') return { ...draft, [field]: String(value).trim() };
  if (field === 'instruction' && asBoxed(value as string | undefined) === asBoxed(draft.instruction)) return draft;
  const kept = typeof value === 'string' ? value.trim() || undefined : value;
  return { ...draft, [field]: kept, ...(field === 'agent' && kept !== draft.agent && { model: undefined }) };
}

// Why no column can be added, or null. A file that cannot be read is never written over, so nothing would be saved.
export function addRefusal(board: Board, isProjectBoard: boolean): string | null {
  return isProjectBoard ? board.problem ?? null : 'Only a project\'s own board has columns to set up';
}

// Why a column has no form, or null.
export function formRefusal(board: Board, index: number, isProjectBoard: boolean): string | null {
  const refusal = addRefusal(board, isProjectBoard);
  if (refusal !== null) return refusal;
  const column = board.columns[index] as Column | undefined;
  if (column === undefined) return 'There is no such column on the board any more';
  return column.unlisted === true ? `${column.name} is not a column of this board: only a card names it` : null;
}

export const NO_NAME = 'A column needs a name';

// Why the column cannot have that name, or null. One name is one column, whatever its case.
export function nameRefusal(board: Board, name: string | null, wanted: string): string | null {
  if (wanted === name) return null;
  if (wanted === '') return NO_NAME;
  const other = board.columns[listedColumn(board, wanted)] as Column | undefined;
  return other === undefined || other.name === name ? null : `There is a column named ${other.name} already`;
}

// Why it cannot go to its new place, or null.
function placeRefusal(board: Board, opened: ColumnDraft, { name, after }: ColumnDraft): string | null {
  const isAsked = opened.name === '' || after !== opened.after;
  return !isAsked || after === '' || listedColumn(board, after) !== -1 ? null : `${after} is not on the board any more: choose another place for ${name}`;
}

// The board with the form's changes in its column, or why they cannot be saved; `name` is null for a new one. Laid
// over the column as it is now, field by field, so what was written to the file while the form was open stays. A
// value the column could not read goes, and a field this version does not know stays.
export function withDraft(board: Board, name: string | null, opened: ColumnDraft, draft: ColumnDraft): Board | Refused {
  const refusal = (name === null ? addRefusal(board, true) : formRefusal(board, listedColumn(board, name), true))
    ?? nameRefusal(board, name, draft.name) ?? placeRefusal(board, opened, draft);
  if (refusal !== null) return { refused: refusal };
  const named = name === null ? withColumnAdded(board, draft.name, draft.after) : withColumnRenamed(board, name, draft.name);
  const placed = draft.after === opened.after ? named : withColumnPlaced(named, draft.name, draft.after);
  const column = placed.columns[listedColumn(placed, draft.name)];
  const changed = changedSettings(opened, draft).filter(isSettingField);
  const fields: SettingsDraft = { ...settingsOf(column), ...Object.fromEntries(changed.map((field) => [field, draft[field]])) };
  const columns = placed.columns.map((each) => (each === column ? withSettings(each, fields) : withoutTaken(each, fields)));
  return columns.every((each, at) => each === placed.columns[at]) ? placed : { ...placed, columns };
}

const isSettingField = (field: string): field is SettingField => SETTING_FIELDS.some((each) => each === field);

function withSettings(column: Column, fields: SettingsDraft): Column {
  // A column with nothing saved about it has the type its name says, and saving that is no change.
  const written = writtenSettings(column);
  const before = isRecord(written) ? written : {};
  const order = [...Object.keys(before), ...SETTING_FIELDS.filter((field) => !(field in before))];
  const settings = Object.fromEntries(order.map((field) => [field, isSettingField(field) ? fields[field] : before[field]]).filter(([, value]) => value !== undefined));
  return JSON.stringify(settings) === JSON.stringify(written) ? column : newColumn(column.name, column.cards, settings);
}

// Only one column can have each pull request setting, so the one it is on now loses it.
function withoutTaken(column: Column, taken: SettingsDraft): Column {
  const lost = PULL_REQUEST_SETTINGS.filter((setting) => taken[setting] && column[setting]);
  if (lost.length === 0 || !isRecord(column.settings)) return column;
  return newColumn(column.name, column.cards, Object.fromEntries(Object.entries(column.settings).filter(([field]) => !lost.some((setting) => setting === field))));
}

// Why the model cannot be changed, or null. One written by hand without its agent can still be taken away.
export const modelRefusal = ({ agent, model }: ColumnDraft): string | null =>
  (agent === undefined && model === undefined ? 'Choose the agent first: a model is one of that agent\'s.' : null);

// The column a target names, as the board spells it: a name is one column whatever its case. '' for none.
export const columnSpelled = (board: Board, target: string | undefined): string => spelledIn(board.columns.map((column) => column.name), target ?? '');

const otherColumns = (board: Board, name: string | null): Column[] => listedColumns(board).filter((column) => column.name !== name);

// The columns this one can stand right of.
export const placeColumns = (board: Board, name: string | null): string[] => otherColumns(board, name).map((column) => column.name);

// The columns a card can be sent to from this one. A card at work sits in no column that says it is done
// (ownProblem in board.ts).
export const targetColumns = (board: Board, name: string | null, field: ColumnTarget): string[] => otherColumns(board, name)
  .filter((column) => !(field === 'working' && isFinishedType(column.type))).map((column) => column.name);
