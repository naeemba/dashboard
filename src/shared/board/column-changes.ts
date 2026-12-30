import { isRecord } from '../app/is-record';
import { allCards, isColumnNamed, listedColumn, listedColumns, newColumn, writtenSettings, type Board, type Column } from './board';
import { COLUMN_TARGETS, type ColumnTarget } from './column-type';

// The board's columns added, renamed, moved and taken off (board-decision-34).

// What a column is until something is chosen for it.
export const NEW_COLUMN_TYPE = 'in progress';

const pointsAt = (column: Column, setting: ColumnTarget, name: string): boolean => column[setting] !== undefined && isColumnNamed(name, column[setting]);

// `after` is the column it stands right of, '' for the first place. Cards that wait in an unlisted column of that
// name are in the new one.
export function withColumnAdded(board: Board, name: string, after: string): Board {
  const waiting = board.columns.filter((column) => isColumnNamed(column.name, name));
  const added = newColumn(name, waiting.flatMap((column) => column.cards), { type: NEW_COLUMN_TYPE });
  return withColumnPlaced({ ...board, columns: [added, ...board.columns.filter((column) => !waiting.includes(column))] }, name, after);
}

// Its cards and every setting that names it go along. So do the cards that wait in a column of the new name.
export function withColumnRenamed(board: Board, from: string, to: string): Board {
  const renamed = board.columns[listedColumn(board, from)] as Column | undefined;
  if (renamed === undefined || renamed.name === to) return board;
  const waiting = board.columns.filter((column) => column !== renamed && isColumnNamed(column.name, to));
  const columns = board.columns.filter((column) => !waiting.includes(column)).map((column) => {
    const pointing = withTargets(column, from, to);
    // Its settings written out: without any, its type would now be the one the new name says.
    return column === renamed ? newColumn(to, [...column.cards, ...waiting.flatMap((each) => each.cards)], writtenSettings(pointing)) : pointing;
  });
  return { ...board, columns };
}

// The settings that name the column, by the column that has them.
export function settingsPointingAt(board: Board, name: string): { column: string; setting: ColumnTarget }[] {
  return board.columns.flatMap((column) => (isColumnNamed(column.name, name) ? [] : COLUMN_TARGETS
    .filter((setting) => pointsAt(column, setting, name)).map((setting) => ({ column: column.name, setting }))));
}

export function withoutColumn(board: Board, name: string): Board {
  const gone = board.columns[listedColumn(board, name)];
  return { ...board, columns: board.columns.filter((column) => column !== gone).map((column) => withTargets(column, name, undefined)) };
}

// The same board for a column that stands there already, or an `after` the board does not have.
export function withColumnPlaced(board: Board, name: string, after: string): Board {
  const column = board.columns[listedColumn(board, name)];
  const others = board.columns.filter((each) => each !== column);
  const left = after === '' ? -1 : listedColumn({ ...board, columns: others }, after);
  if (after !== '' && left === -1) return board;
  const columns = others.toSpliced(left + 1, 0, column);
  return columns.every((each, at) => each === board.columns[at]) ? board : { ...board, columns };
}

// The column with each setting that names `from` naming `to`, or gone without one.
function withTargets(column: Column, from: string, to: string | undefined): Column {
  const pointing = COLUMN_TARGETS.filter((setting) => pointsAt(column, setting, from));
  if (pointing.length === 0 || !isRecord(column.settings)) return column;
  const settings = Object.entries(column.settings).flatMap(([field, value]) => {
    if (!pointing.some((setting) => setting === field)) return [[field, value]];
    return to === undefined ? [] : [[field, to]];
  });
  return newColumn(column.name, column.cards, Object.fromEntries(settings));
}

export type ColumnRename = { from: string; to: string };

// A name that the rename does not touch comes back as it was.
export const renamedTo = (name: string, { from, to }: ColumnRename): string => (isColumnNamed(name, from) ? to : name);

// The columns of `before` that have another name in `after`. No file says a column was renamed, so it is told from
// the cards: a column that is gone, and of its cards now in new columns, most are in this one. Those that moved on
// to a column that was there already say nothing of its name. One without cards was renamed when it alone went and
// one alone came.
export function columnRenames(before: Board, after: Board): ColumnRename[] {
  const missingFrom = (board: Board) => ({ name }: Column): boolean => !listedColumns(board).some((each) => each.name === name);
  const gone = listedColumns(before).filter(missingFrom(after));
  const added = gone.length === 0 ? [] : listedColumns(after).filter(missingFrom(before));
  if (added.length === 0) return [];
  const left = allCards(after).map((card) => card.id);
  return gone.flatMap(({ name, cards }) => {
    const ids = new Set(cards.map((card) => card.id));
    const landedIn = (column: Column): number => column.cards.filter((card) => ids.has(card.id)).length;
    const landed = added.reduce((sum, column) => sum + landedIn(column), 0);
    const isAlone = gone.length === 1 && added.length === 1 && !left.some((id) => ids.has(id));
    const to = landed === 0 ? (isAlone ? added[0] : undefined) : added.find((column) => landedIn(column) * 2 > landed);
    return to === undefined ? [] : [{ from: name, to: to.name }];
  });
}

export const withRenames = (board: Board, renames: readonly ColumnRename[]): Board => (
  renames.reduce((named, { from, to }) => withColumnRenamed(named, from, to), board));
