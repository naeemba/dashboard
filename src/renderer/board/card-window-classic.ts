import { selectionOf } from '../../shared/board/board';
import { localTime } from '../../shared/app/age';
import type { DialogFrame } from '../app/overlay';
import { cardFields, type CardField } from './card-fields';
import { COMMENTS_HEADING, commentEntries, fieldKey, type WindowContent, type WindowLook } from './card-window-look';
import type { WindowField } from './card-window-edit';

const WINDOW_KEYS = 'Arrows walk the rows and links; Enter, or a click, edits, picks, copies or opens one. Page keys scroll.'
  + ' n adds a subtask. t, e, a, b, r and c edit as on the board. Escape closes.';
const EDITING_KEYS: Record<WindowField, string> = {
  title: 'Enter, or a click outside, saves. Escape cancels.',
  notes: 'Ctrl+Enter, or a click outside, saves. Enter adds a line. Escape cancels.',
};

function paragraph(className: string, text: string): HTMLElement {
  const element = document.createElement('p');
  element.className = className;
  element.textContent = text;
  return element;
}

function section(title: string, className = ''): HTMLElement {
  const heading = document.createElement('h3');
  heading.className = `card-detail-section ${className}`.trim();
  heading.textContent = title;
  return heading;
}

function fieldRow(field: CardField, { stop, act }: WindowContent): HTMLElement[] {
  const label = document.createElement('dt');
  label.textContent = field.label;
  const value = document.createElement('dd');
  const text = document.createElement('span');
  text.textContent = field.text;
  if (field.priority) text.className = `card-detail-chip priority-${field.priority}`;
  if (field.action?.kind === 'copy') text.classList.add('card-detail-branch');
  if (field.exact) text.title = localTime(field.exact);
  const { action } = field;
  if (action) stop(fieldKey(field.label, action), text, () => act(action, field.label, text));
  value.append(text);
  return [label, value];
}

function subtasks({ board, children, subtaskBox, stop, goTo }: WindowContent): HTMLElement[] {
  if (children.length === 0 && subtaskBox === null) return [paragraph('card-detail-empty', 'No subtasks yet. n adds one.')];
  const list = document.createElement('ul');
  list.className = 'card-detail-children';
  list.append(...children.map((child) => {
    const row = document.createElement('li');
    const title = document.createElement('span');
    title.className = 'card-detail-child-title';
    title.textContent = child.title;
    const where = document.createElement('span');
    where.className = 'card-detail-child-where';
    const at = selectionOf(board, child.id);
    where.textContent = at ? `${board.columns[at.column].name} · ${child.priority}` : child.priority;
    row.append(title, where);
    stop(`child:${child.id}`, row, () => goTo(child.id));
    return row;
  }));
  return subtaskBox === null ? [list] : [list, subtaskBox];
}

// The card's window as it is drawn with the new look off: one column, the fields above the notes.
export function classicLook({ dialog, head }: DialogFrame): WindowLook {
  return {
    keys: (editing) => [editing === null ? WINDOW_KEYS : EDITING_KEYS[editing]],
    draw(content) {
      const title = content.title();
      const fields = document.createElement('dl');
      fields.className = 'card-detail-fields';
      fields.append(...cardFields(content.board, content.card, content.pullRequest).flatMap((field) => fieldRow(field, content)));
      const parts = [
        fields, section('Notes'), content.notes('No description yet. e writes one.'),
        section('Subtasks'), ...subtasks(content),
        section('Comments', COMMENTS_HEADING), ...commentEntries(content),
      ];
      const comment = paragraph('card-detail-add-comment', 'Add a comment');
      content.stop('add-comment', comment, content.addComment);
      head.replaceChildren(title);
      dialog.replaceChildren(...parts, comment);
    },
  };
}
