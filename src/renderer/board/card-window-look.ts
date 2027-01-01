import { childColumns, isFinishedColumn, type Board, type Card } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { localTime, relativeAge } from '../../shared/app/age';
import type { DialogFrame } from '../app/overlay';
import { baseIconButton, fieldRow } from '../parts/button';
import { columnGlyph, drawGlyph, priorityGlyph } from '../parts/glyphs';
import { cardFields, type CardFieldAction } from './card-fields';
import { propertyGroups, type CardProperty } from './card-properties';
import type { WindowField } from './card-window-edit';

// How the card's window is drawn, apart from what it does: board-detail.ts keeps the arrows, the
// clicks, the boxes and the writes, and hands this what to draw.

type WindowContent = {
  board: Board;
  card: Card;
  children: readonly Card[];
  pullRequest: PullRequestShown | undefined;
  // The title and the description, or the box one is being typed into. `empty` stands in for a
  // description nobody has written.
  title(): HTMLElement;
  notes(): HTMLElement;
  markdown(text: string, key: string): HTMLElement;
  // Puts an element on the arrows' walk, in the order these are called, title and notes included.
  stop(key: string, element: HTMLElement, act: () => void): void;
  // What Enter does on a field, and the list or message it opens is beside `anchor`.
  act(action: CardFieldAction, anchor: HTMLElement): void;
  goTo(id: string): void;
  addSubtask(): void;
  // The box a new subtask is being named in, or null.
  subtaskBox: HTMLElement | null;
  addComment(): void;
};

type WindowLook = {
  draw(content: WindowContent): void;
  // The keys on the last line, for the field being typed into or for none.
  keys(editing: WindowField | null): (Node | string)[];
};

// `a` finds Worked by through it.
function fieldKey(label: string, action: CardFieldAction): string {
  return `field:${action.kind === 'pick' ? action.field : label}`;
}

// The class of the comments' heading, which a scroll from the board's count lands on.
export const COMMENTS_HEADING = 'card-detail-comments';

// The trail, oldest first, so reading down it is reading the card's history in the order it
// happened. This is the only screen that shows it; the board only says how many there are.
function commentEntries({ card, markdown }: WindowContent): HTMLElement[] {
  return (card.comments ?? []).map((comment, index) => {
    const entry = document.createElement('div');
    entry.className = 'card-detail-comment';
    const when = document.createElement('span');
    when.className = 'card-detail-comment-when';
    // A comment written by hand carries no date, and one the clock cannot read says nothing
    // rather than "Invalid Date" — the same ruling cardFields makes about a card's own stamps.
    const age = comment.at === undefined ? null : relativeAge(comment.at);
    when.textContent = age ?? '';
    if (age !== null) when.title = localTime(comment.at ?? '');
    entry.append(when, markdown(comment.body, `comment:${index}`));
    return entry;
  });
}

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
  if (action) stop(fieldKey(label, action), row, () => act(action, row));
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
    const column = board.columns[columns[index]];
    const title = element('span', 'base-name', child.title);
    title.dir = 'auto';
    const row = element('li', '', drawGlyph(columnGlyph(column)), title, drawGlyph(priorityGlyph(child.priority)));
    row.title = `${column.name} · ${child.priority}`;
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

// The card reads down the left, and what is set on it stands in a column on the right that stays in
// sight (board-decision-19).
export function cardWindowLook({ dialog, head, frame }: DialogFrame, project: string, close: () => void): WindowLook {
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
      const parts = [content.notes(), ...subtasks(content), ...activity(content)];
      place.replaceChildren(project, ...(card.milestone === undefined ? [] : [' › ', element('b', '', card.milestone)]));
      side.replaceChildren(...groups);
      dialog.replaceChildren(title, ...parts);
    },
  };
}
