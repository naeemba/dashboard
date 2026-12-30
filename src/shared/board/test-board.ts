import { DEFAULT_PRIORITY, FORMER_COLUMNS, newColumn, type Board, type Card } from './board';

const card = (id: string): Card => ({ id, title: id, notes: '', priority: DEFAULT_PRIORITY, parent: null });

// One array of titles per column. Each title is also its card's id.
export function board(...columns: string[][]): Board {
  return {
    columns: columns.map((titles, index) => newColumn(`Column ${index}`, titles.map(card))),
  };
}

// An empty board with the columns many boards have today, those that do something by their name among them.
export function formerBoard(): Board {
  return { columns: FORMER_COLUMNS.map((name) => newColumn(name, [])) };
}

// Such a board, with these cards in the column named. Each id is also its card's title.
export function boardWith(column: string, ...ids: string[]): Board {
  const board = formerBoard();
  if (!board.columns.some((each) => each.name === column)) throw new Error(`${column} is not one of its columns`);
  return {
    columns: board.columns.map((each) => (each.name === column
      ? { ...each, cards: ids.map(card) }
      : each)),
  };
}

export function titles(result: Board): string[][] {
  return result.columns.map((column) => column.cards.map((card) => card.title));
}
