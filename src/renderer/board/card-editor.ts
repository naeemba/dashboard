import type { Action } from '../../shared/keys/actions';
import { textEditor } from '../parts/text-editor';

// Read off the action rather than spelled out again: a field the table can ask for and this file has
// never heard of would otherwise be a key that does nothing.
export type EditableField = Extract<Action, { kind: 'board-edit' }>['field'];

// Which fields are typed over more than one line. They get a textarea, Enter makes a newline in them
// and Escape is what commits — the other three are one line and end on Enter. Listed once, because a
// field added to the textarea half and forgotten in the commit half is a box you cannot get out of.
export const MULTILINE: readonly EditableField[] = ['notes', 'comment'];

// The box a card's field is typed into on the board. `isOpen` says whether this field is still the one
// being edited.
export function cardEditor(
  field: EditableField,
  value: string,
  commit: (value: string, goingTo: EventTarget | null) => void,
  isOpen: () => boolean,
): HTMLElement {
  return textEditor({
    className: 'board-edit',
    value,
    // The comment box is the one that opens empty, so it is the one that has to say what it is. The
    // others open holding the field they edit.
    placeholder: field === 'comment' ? 'Comment' : '',
    multiline: MULTILINE.includes(field),
    commit,
    isOpen,
  });
}
