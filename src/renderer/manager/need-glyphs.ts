import { cardAt, selectionOf, type Board } from '../../shared/board/board';
import type { Need } from '../../shared/manager/needs-you';
import type { IconName } from '../app/icons';
import { columnGlyph, priorityGlyph, type Glyph } from '../parts/glyphs';

// What leads a Needs you row: a card's priority and column, or an icon for a pane, a job, or a card its
// board has not said yet.
export function needGlyphs({ target }: Pick<Need, 'target'>, board: Board | undefined): (Glyph | IconName)[] {
  if (target.kind === 'pane') return ['terminal'];
  if (target.kind === 'job') return ['queues'];
  const at = board ? selectionOf(board, target.cardId) : null;
  const card = board && at ? cardAt(board, at) : undefined;
  return board && at && card ? [priorityGlyph(card.priority), columnGlyph(board.columns[at.column])] : ['board'];
}
