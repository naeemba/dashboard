import { anchoredPopup } from '../app/anchored-popup';
import { isNewLook } from '../app/appearance';
import { promptOverlay } from '../app/overlay';
import type { Board, Card } from '../../shared/board/board';
import type { Refused } from '../../shared/app/bridge';
import { drawGlyph } from '../parts/glyphs';
import { chooseOption } from '../parts/select';
import type { PickedField } from './card-fields';
import { cardPickRows, typedPick, type CardPick, type CardPickRow, type TypedField } from './card-picks';
import { valueFace } from './card-properties';

const TYPED: Record<TypedField, { question: string; placeholder: string }> = {
  milestone: { question: 'New milestone', placeholder: 'a name, or v3/beta under v3' },
  assignee: { question: 'Who is working it', placeholder: 'a name' },
};

const MENU_HEADINGS: Record<PickedField, string> = {
  column: 'Change column…', priority: 'Change priority…', milestone: 'Change milestone…', assignee: 'Assign to…',
};

// The same rows in the v3 look's menu.
async function chooseRow(rows: readonly CardPickRow[], field: PickedField, anchor: HTMLElement): Promise<CardPick | undefined> {
  const chosen = await chooseOption<CardPick>(anchor, {
    heading: MENU_HEADINGS[field],
    options: rows.map(({ name, pick }) => {
      const face = valueFace(field, name);
      return { name: face.name, glyph: drawGlyph(face.glyph), value: pick };
    }),
    current: rows.find((row) => row.current)?.pick,
  });
  return chosen?.value;
}

// The list beside a field of the card's window, and the box its last row opens for a new name. Null
// when either is put away without a choice.
export async function pickCardValue(
  board: Board, card: Card, field: PickedField, label: string, anchor: HTMLElement,
): Promise<{ value: string | undefined } | Refused | null> {
  const rows = cardPickRows(board, card, field);
  const pick = isNewLook() ? await chooseRow(rows, field, anchor) : await anchoredPopup<CardPick>({
    name: 'card-pick',
    anchor,
    side: 'below',
    heading: () => label,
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
  const { question, placeholder } = TYPED[pick.field];
  const typed = await promptOverlay(question, '', placeholder, 'Enter sets it. Escape leaves it as it was.');
  return typed === null ? null : typedPick(pick.field, typed);
}
