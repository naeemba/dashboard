import { anchoredPopup } from '../app/anchored-popup';
import { promptOverlay } from '../app/overlay';
import type { Board, Card } from '../../shared/board/board';
import type { Refused } from '../../shared/app/bridge';
import type { PickedField } from './card-fields';
import { cardPickRows, typedPick, type CardPick } from './card-picks';

const HEADINGS: Record<PickedField, string> = { column: 'Column', priority: 'Priority', milestone: 'Milestone', assignee: 'Worked by' };

const TYPED: Record<'milestone' | 'assignee', { question: string; placeholder: string }> = {
  milestone: { question: 'New milestone', placeholder: 'a name, or v3/beta under v3' },
  assignee: { question: 'Who is working it', placeholder: 'a name' },
};

// The list beside a field of the card's window, and the box its last row opens for a new name. Null
// when either is put away without a choice.
export async function pickCardValue(
  board: Board, card: Card, field: PickedField, anchor: HTMLElement,
): Promise<{ value: string | undefined } | Refused | null> {
  const rows = cardPickRows(board, card, field);
  const pick = await anchoredPopup<CardPick>({
    name: 'card-pick',
    anchor,
    side: 'below',
    heading: () => HEADINGS[field],
    sections: () => [{
      title: null,
      rows: rows.map(({ name, current, pick: choice }) => {
        const cell = document.createElement('span');
        cell.textContent = `${current ? '● ' : ''}${name}`;
        cell.dir = 'auto';
        return { key: name, cells: [cell], choice };
      }),
    }],
    start: rows.find((row) => row.current)?.name,
  });
  if (pick === undefined) return null;
  if (pick.kind === 'value') return { value: pick.value };
  const { question, placeholder } = TYPED[field === 'milestone' ? 'milestone' : 'assignee'];
  const typed = await promptOverlay(question, '', placeholder, 'Enter sets it. Escape leaves it as it was.');
  return typed === null ? null : typedPick(field, typed);
}
