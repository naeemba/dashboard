import { childColumns, isFinishedColumn } from '../../shared/board/board';
import { localTime } from '../../shared/app/age';
import type { DialogFrame } from '../app/overlay';
import { baseIconButton, fieldRow } from '../parts/button';
import { columnGlyph, drawGlyph, priorityGlyph } from '../parts/glyphs';
import { cardFields } from './card-fields';
import { propertyGroups, type CardProperty } from './card-properties';
import { COMMENTS_HEADING, commentEntries, fieldKey, type WindowContent, type WindowLook } from './card-window-look';
import type { WindowField } from './card-window-edit';

type KeyHint = [key: string, does: string];

const WINDOW_KEYS: KeyHint[] = [
  ['↑↓', 'walk'], ['Enter', 'edit or open'], ['t', 'title'], ['e', 'description'], ['a', 'person'], ['b', 'branch'], ['r', 'pull request'],
  ['n', 'subtask'], ['c', 'comment'], ['Page keys', 'scroll'], ['Esc', 'close'],
];
const EDITING_KEYS: Record<WindowField, KeyHint[]> = {
  title: [['Enter', 'save'], ['Esc', 'cancel']],
  notes: [['Ctrl+Enter', 'save'], ['Enter', 'new line'], ['Esc', 'cancel']],
};

function element(tag: 'div' | 'li' | 'section' | 'span' | 'b' | 'h3', className: string, ...content: (Node | string)[]): HTMLElement {
  const made = document.createElement(tag);
  made.className = className;
  made.append(...content);
  return made;
}

// A button of the window's own is a row like any other, so the window hears its press and not the
// button: a press that closes an open box redraws every row, and the browser then sends the button no
// click. Tab passes it by, as the arrows are what walk the window.
function asRow(row: HTMLElement): HTMLElement {
  if (row instanceof HTMLButtonElement) row.tabIndex = -1;
  return row;
}
const heardByWindow = (): void => undefined;

function propertyRow({ label, value, unset, glyph, action, under }: CardProperty, { stop, act }: WindowContent): HTMLElement {
  const row = asRow(fieldRow({ label, value, unset, glyph: drawGlyph(glyph), ...(action ? { onPress: heardByWindow } : {}) }));
  row.classList.toggle('under', under === true);
  if (action) stop(fieldKey(label, action), row, () => act(action, label, row));
  return row;
}

function subtasks({ board, card, children, stop, goTo, addSubtask, subtaskBox }: WindowContent): HTMLElement[] {
  const add = asRow(baseIconButton({ text: 'Add a subtask', glyph: 'add', kind: 'bare', onPress: heardByWindow }));
  stop('add-subtask', add, addSubtask);
  // In the children's own order: both walk the columns, then the cards in each.
  const columns = childColumns(board, card.id);
  const finished = columns.filter((column) => isFinishedColumn(board, column)).length;
  const list = document.createElement('ul');
  list.className = 'card-detail-children';
  list.append(...children.map((child, index) => {
    const column = board.columns[columns[index]].name;
    const title = element('span', 'base-name', child.title);
    title.dir = 'auto';
    const row = element('li', '', drawGlyph(columnGlyph(column)), title, drawGlyph(priorityGlyph(child.priority)));
    row.title = `${column} · ${child.priority}`;
    stop(`child:${child.id}`, row, () => goTo(child.id));
    return row;
  }));
  return [
    element('div', 'card-window-subtasks', element('h3', '', 'Subtasks'), ...(columns.length > 0 ? [`${finished}/${columns.length}`] : []), add),
    list,
    ...(subtaskBox === null ? [] : [subtaskBox]),
  ];
}

function activity(content: WindowContent): HTMLElement[] {
  const stamps = cardFields(content.board, content.card, content.pullRequest).filter(({ exact }) => exact !== undefined)
    .map(({ label, text, exact }) => {
      const stamp = element('span', '', `${label} ${text}`);
      stamp.title = localTime(exact ?? '');
      return stamp;
    });
  const comment = element('div', 'card-detail-comment card-window-add-comment', 'Leave a comment…');
  const entries = commentEntries(content);
  content.stop('add-comment', comment, content.addComment);
  return [element('h3', `card-window-activity ${COMMENTS_HEADING}`, 'Activity'), element('div', 'card-window-stamps', ...stamps), ...entries, comment];
}

// The card's window in the v3 look (board-decision-19): the card reads down the left, and what is set
// on it stands in a column on the right that stays in sight.
export function newLook({ dialog, head, frame }: DialogFrame, project: string, close: () => void): WindowLook {
  frame.classList.add('card-window');
  const place = element('div', 'card-window-place');
  // Kept through every redraw, so the press that closes an open box still closes the window.
  head.append(place, asRow(baseIconButton({ text: 'Close', glyph: 'reset', kind: 'bare', onPress: close })));
  const side = document.createElement('aside');
  side.className = 'card-window-side';
  frame.append(side);
  return {
    keys: (editing) => (editing === null ? WINDOW_KEYS : EDITING_KEYS[editing])
      .map(([key, does]) => element('span', '', element('b', '', key), ` ${does}`)),
    draw(content) {
      const { board, card, pullRequest } = content;
      const title = content.title();
      const groups = propertyGroups(board, card, pullRequest).map((group) => element(
        'section', '', element('h3', '', group.title), ...group.properties.map((property) => propertyRow(property, content)),
      ));
      const parts = [content.notes('Add a description…'), ...subtasks(content), ...activity(content)];
      place.replaceChildren(project, ...(card.milestone === undefined ? [] : [' › ', element('b', '', card.milestone)]));
      side.replaceChildren(...groups);
      dialog.replaceChildren(title, ...parts);
    },
  };
}
