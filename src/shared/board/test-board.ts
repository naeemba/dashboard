import { DEFAULT_PRIORITY, emptyBoard, type Board, type Card } from './board';

const card = (id: string): Card => ({ id, title: id, notes: '', priority: DEFAULT_PRIORITY, parent: null });

// One array of titles per column. Each title is also its card's id.
export function board(...columns: string[][]): Board {
  return {
    columns: columns.map((titles, index) => ({
      name: `Column ${index}`,
      cards: titles.map(card),
    })),
  };
}

// The default columns, with these cards in the one named. Each id is also its card's title.
export function boardWith(column: string, ...ids: string[]): Board {
  const board = emptyBoard();
  if (!board.columns.some((each) => each.name === column)) throw new Error(`${column} is not a default column`);
  return {
    columns: board.columns.map((each) => (each.name === column
      ? { ...each, cards: ids.map(card) }
      : each)),
  };
}

export function titles(result: Board): string[][] {
  return result.columns.map((column) => column.cards.map((card) => card.title));
}
