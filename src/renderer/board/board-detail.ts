import {
  addChildCard,
  cardAt,
  cardById,
  type Card,
  childrenOf,
  selectionOf,
  type Board,
  type Change,
  type Selection,
} from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { localTime, relativeAge } from '../../shared/app/age';
import { failureText } from '../../shared/errors/failure';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { renderMarkdown } from '../chat/chat-markdown';
import { cardFields, type CardField, type CardFieldAction, type PickedField } from './card-fields';
import { pickCardValue } from './card-pick-popup';
import { cardPickChange } from './card-picks';
import { windowEditChange, windowEditKey, type WindowField } from './card-window-edit';
import { keyboardMoveRefusal } from './done-lock';
import { openOverlay } from '../app/overlay';
import { putEditBack, takeEdit, type EditBox } from '../app/carried-edit';
import { isDrag, type Point } from '../app/is-drag';
import { caselessKey, isModified } from '../keys/shortcuts';

export type CardDetailOptions = {
  // The board as it is now, asked for again on every read. The dialog keeps no copy: something else
  // can write the file while it is up — the command line, or a hand edit — and a change built on the
  // board from before that write puts that whole board back when it is applied. An agent's card
  // would be printed with a real id and then quietly dropped when you added a subtask.
  board(): Board;
  // The row the card was on when the dialog opened. The card itself is followed by id from here on,
  // since a write that lands can shift it to another row or another column.
  selection: Selection;
  makeId(): string;
  // Adding a child changes the board, and the board is written to disk on every change everywhere
  // else — so the dialog hands each change straight out rather than batching them until it closes.
  // This must apply the change before it returns, or the next read sees the board from before it.
  onChange(change: Change): void;
  // The card sent to another column from the Column row's list: the move a drag makes, ship and review
  // included, so it goes the way the board's own moves do rather than through onChange.
  onMove(from: Selection, change: Change): void;
  // Opened from the card's comment count: the trail is what was asked for, so it is what shows first.
  atComments?: boolean;
  // The card's pull request as main last heard of it, asked for again on every render like the board.
  pullRequest(id: string): PullRequestShown | undefined;
  // A link, the pull request's included, opens in the browser, never in the window.
  openLink(url: string): void;
  onNotice(message: string): void;
};

// Where an arrow moves the highlight among the rows `keys` names: from none, `onScreen` (-1 for none),
// the row the caller found on screen in the arrow's direction, so the first arrow after a scroll
// neither jumps back to the top nor runs the other way; the next or previous one from the highlighted
// row, or from where it was when a write has removed it. Null when there is nowhere further to go,
// so the key scrolls the dialog instead.
export function walkStep(
  keys: readonly string[],
  highlighted: string | null,
  previous: number,
  step: 1 | -1,
  onScreen: number,
): number | null {
  if (keys.length === 0) return null;
  if (highlighted === null) return onScreen < 0 ? null : onScreen;
  const at = heldIndex(keys, highlighted, previous);
  const next = clampIndex(at + step, keys.length - 1);
  return next === at && keys[at] === highlighted ? null : next;
}

// Where the first arrow starts when nothing is lit: a row on screen, or the nearest one past it in
// the arrow's direction, never one behind you. -1 for none.
export function startOnScreen(
  rows: readonly { top: number; bottom: number }[],
  top: number,
  bottom: number,
  step: 1 | -1,
): number {
  return step === 1 ? rows.findIndex((row) => row.bottom > top) : rows.findLastIndex((row) => row.top < bottom);
}

// Whether a row is still past the edge the arrow points at. The arrow then scrolls toward it rather
// than lighting it, so what lies between, a comment trail or a long description, is read on the way.
export function pastEdge(row: { top: number; bottom: number }, top: number, bottom: number, step: 1 | -1): boolean {
  return step === 1 ? row.top >= bottom : row.bottom <= top;
}

// What the dialog leaves behind: the card to select, and the box the key that closed it asked for on
// the board. A comment, the branch and the pull request number have their one box there, so `c`, `b`
// and `r` in here are ways out to it.
export type CardDetailEdit = 'comment' | 'branch' | 'pullRequest';
export type CardDetailClose = { selection: Selection; edit: CardDetailEdit | null };

// `closed` resolves when the dialog goes; `redraw` is how the owner tells it the board underneath has
// changed, since the dialog reads the live board but has no way to hear a write.
export type CardDetail = {
  closed: Promise<CardDetailClose>;
  redraw(): void;
  // Says something on the window's last line, where the status bar is too dark to read; empty puts the
  // keys back.
  say(message: string): void;
};

const BOARD_BOXES = { c: 'comment', b: 'branch', r: 'pullRequest' } as const satisfies Record<string, CardDetailEdit>;

const WINDOW_KEYS = 'Arrows walk the rows and links; Enter, or a click, edits, picks, copies or opens one. Page keys scroll.'
  + ' n adds a subtask. t, e, a, b, r and c edit as on the board. Escape closes.';
const EDITING_KEYS: Record<WindowField, string> = {
  title: 'Enter, or a click outside, saves. Escape cancels.',
  notes: 'Ctrl+Enter, or a click outside, saves. Enter adds a line. Escape cancels.',
};

// Resolves with the card to select when the dialog closes: the one you opened, or the child you
// pressed Enter on.
export function openCardDetail(options: CardDetailOptions): CardDetail {
  // Assigned by the executor, which runs before the Promise constructor returns — so it is the real
  // render by the time anyone outside can call it.
  let redraw = (): void => {};
  let lastLine: (message: string) => void = () => {};
  const closed = new Promise<CardDetailClose>((resolve) => {
    // The card this dialog is about, followed by id rather than by row: a write landing while it is up
    // can move it to another row or another column. Empty for a dialog opened on no card, which is an
    // id no lookup below matches.
    const openedId = cardAt(options.board(), options.selection)?.id ?? '';
    // The row the arrows are on, by key rather than position, so a write landing while the dialog is
    // up keeps it on the same link or subtask. Null until the first arrow: Enter does nothing until
    // you have walked to something.
    let highlighted: string | null = null;
    // Where that row was, so a row a write removes leaves the arrows near it rather than at the top.
    let highlightedIndex = -1;
    // What the arrows walk, in the order they appear on screen. Rebuilt by every render.
    // `dragged` is a click that ended a drag, which selects text to copy.
    let stops: { key: string; element: HTMLElement; act(click?: MouseEvent, dragged?: boolean): void }[] = [];
    // The row the button went down on, by key like the highlight, where the pointer was, and what the
    // last line has said since.
    let pressed: { key: string; at: Point; said: string } | null = null;
    let adding = false;
    // The title or the description being typed over in place, with the text its box opened with and
    // where the caret starts, or null.
    let editing: { field: WindowField; opened: string; caret: number | 'all' } | null = null;
    // The box the last render drew, for the subtask, the title or the description.
    let openBox: EditBox | null = null;
    let scrollToComments = options.atComments === true;

    function close(selection: Selection, edit: CardDetailEdit | null = null): void {
      remove();
      resolve({ selection, edit });
    }

    // Where the highlight goes when this closes: the card it was opened on, wherever a write has
    // moved it to since. The row it was opened on is the fallback, for a card no longer there.
    function openedAt(board: Board): Selection {
      return selectionOf(board, openedId) ?? options.selection;
    }

    const { dialog, head, keys: keysLine, frame, remove } = openOverlay('card-detail', () => close(openedAt(options.board())), {
      // Large: a long title stays on one line, and a card's notes read as a page rather than a column.
      size: 'large',
      keys: WINDOW_KEYS,
    });

    // The next row lit, or the next render that is not a write landing, puts the keys back.
    lastLine = (message) => {
      if (pressed) pressed.said = message;
      keysLine.textContent = message || keysNow();
    };

    function keysNow(): string {
      return editing === null ? WINDOW_KEYS : EDITING_KEYS[editing.field];
    }

    function say(message: string): void {
      options.onNotice(message);
      lastLine(message);
    }

    // The list beside a field. The board is asked for again once it answers, since a write can land
    // while the list is up; so can one that takes the card away and closes this dialog.
    async function pick(field: PickedField, label: string, anchor: HTMLElement): Promise<void> {
      const before = options.board();
      const card = cardById(before, openedId);
      if (!card) return;
      const refusal = field === 'column' ? keyboardMoveRefusal(before, openedAt(before)) : null;
      if (refusal !== null) return say(refusal);
      // `a`, and Enter on a row scrolled away from, reach a field that is off the screen.
      anchor.scrollIntoView({ block: 'nearest' });
      const picked = await pickCardValue(before, card, field, label, anchor);
      if (!dialog.isConnected) return;
      const board = options.board();
      const at = selectionOf(board, openedId);
      let refused = picked && 'refused' in picked ? picked.refused : null;
      if (picked && 'value' in picked && at) {
        const change = cardPickChange(board, at, field, picked.value);
        // Asked again too: the card can have reached Done while the list was up.
        if (field === 'column') refused = keyboardMoveRefusal(board, at);
        // The column it is in already is no move, and onMove would look for one.
        if (refused === null && change.board !== board) {
          if (field === 'column') options.onMove(at, change);
          else options.onChange(change);
        }
      }
      render();
      if (refused !== null) say(refused);
    }

    function startEditing(field: WindowField, caret?: number | 'all'): void {
      const card = cardById(options.board(), openedId);
      if (!card) return;
      const opened = field === 'title' ? card.title : card.notes;
      editing = { field, opened, caret: caret ?? opened.length };
      highlighted = field;
      render();
    }

    // Null is Escape. Every other way out of the box, a click anywhere beside it included, saves.
    function endEditing(typed: string | null): void {
      if (editing === null) return;
      const { field, opened } = editing;
      editing = null;
      const change = typed === null ? null : windowEditChange(options.board(), openedId, field, opened, typed);
      if (change && 'board' in change) options.onChange(change);
      render();
      if (change && 'refused' in change) {
        // The click that closed the box would light its row on release, and put the keys over the reason.
        pressed = null;
        say(change.refused);
      }
    }

    function editBox(field: WindowField, opened: string): EditBox {
      const input = document.createElement(field === 'title' ? 'input' : 'textarea');
      input.className = `card-detail-edit card-detail-edit-${field}`;
      input.value = opened;
      input.dir = 'auto';
      input.onkeydown = (event) => {
        const end = windowEditKey(field, event);
        if (end === null) return;
        event.preventDefault();
        // The description's box is inside the dialog, whose own Escape closes the window.
        event.stopPropagation();
        endEditing(end === 'save' ? input.value : null);
      };
      // Still the active element means the app's window lost the focus, not the box: going to another
      // app to copy something leaves the box open.
      input.onblur = () => { if (document.activeElement !== input) endEditing(input.value); };
      stops.push({ key: field, element: input, act: () => {} });
      return input;
    }

    function goTo(id: string): void {
      close(selectionOf(options.board(), id) ?? openedAt(options.board()));
    }

    function act(action: CardFieldAction, label: string, anchor: HTMLElement): void {
      if (action.kind === 'open') return options.openLink(action.url);
      if (action.kind === 'pick') return void pick(action.field, label, anchor);
      if (action.kind === 'go') return goTo(action.id);
      navigator.clipboard.writeText(action.text).then(
        () => say(`Copied ${action.text}`),
        (error: unknown) => say(`Not copied: ${failureText(error)}`),
      );
    }

    // The one way the highlight moves, for the arrows and a click alike, so only one row is ever lit.
    // The class moves rather than the dialog redrawing: a redraw parses every comment's markdown again
    // on each press, and drops any text you had selected.
    function light(index: number): void {
      stops.find((each) => each.key === highlighted)?.element.classList.remove('highlighted');
      stops[index].element.classList.add('highlighted');
      highlighted = stops[index].key;
      highlightedIndex = index;
      lastLine('');
    }

    function stop(key: string, element: HTMLElement, act: (click?: MouseEvent, dragged?: boolean) => void): void {
      element.classList.add('card-detail-stop');
      stops.push({ key, element, act });
    }

    // The row under the pointer, the last of those holding it, so a link wins over the description
    // around it. An open box keeps its clicks to itself.
    function stopUnder({ target }: MouseEvent): string | undefined {
      if (!(target instanceof Node) || target === openBox) return undefined;
      return stops.findLast((each) => each.element.contains(target))?.key;
    }

    // A click on a row moves the highlight there, then does what Enter does (conventions-rule-1). Read
    // off the press and the release rather than `click`: a press that closes an open box redraws every
    // row, and the browser sends no click for an element that has gone. A release where the press was
    // counts wherever the row is by then, since closing a tall box moves the rows below it.
    frame.addEventListener('mousedown', (event) => {
      const key = event.button === 0 ? stopUnder(event) : undefined;
      pressed = key === undefined ? null : { key, at: { x: event.clientX, y: event.clientY }, said: '' };
    });
    // On the sheet, for a frame that shrank away from under the pointer.
    frame.parentElement?.addEventListener('mouseup', (event) => {
      if (event.button !== 0 || pressed === null) return;
      const { key, at, said } = pressed;
      pressed = null;
      const dragged = isDrag(at, { x: event.clientX, y: event.clientY });
      if (dragged && stopUnder(event) !== key) return;
      const index = stops.findIndex((each) => each.key === key);
      if (index < 0) return;
      event.preventDefault();
      light(index);
      stops[index].act(event, dragged);
      // The press closed a box whose save has failed since: the reason outlives the row's keys, though
      // not a word of the row's own.
      if (said !== '' && keysLine.textContent === keysNow()) lastLine(said);
    });

    // A row a click types over: the title or the description.
    function editable(field: WindowField, element: HTMLElement, caret?: (click: MouseEvent) => number | undefined): void {
      element.classList.add('card-detail-editable');
      stop(field, element, (click, dragged) => {
        if (!dragged) startEditing(field, click && caret?.(click));
      });
    }

    function titleRow(card: Card): HTMLElement {
      const heading = document.createElement('h2');
      heading.className = 'dialog-title';
      heading.textContent = card.title;
      heading.dir = 'auto';
      editable('title', heading, (click) => {
        const at = document.caretPositionFromPoint(click.clientX, click.clientY);
        return at?.offsetNode === heading.firstChild ? at?.offset : undefined;
      });
      return heading;
    }

    function notesRow(card: Card): HTMLElement {
      const opens = (body: HTMLElement) => editable('notes', body);
      if (card.notes !== '') return markdown(card.notes, 'notes', opens);
      const empty = document.createElement('p');
      empty.className = 'card-detail-empty';
      empty.textContent = 'No description yet. e writes one.';
      opens(empty);
      return empty;
    }

    function fieldRow(field: CardField): HTMLElement[] {
      const label = document.createElement('dt');
      label.textContent = field.label;
      const value = document.createElement('dd');
      const text = document.createElement('span');
      text.textContent = field.text;
      if (field.priority) text.className = `card-detail-chip priority-${field.priority}`;
      if (field.action?.kind === 'copy') text.classList.add('card-detail-branch');
      if (field.exact) text.title = localTime(field.exact);
      const { action } = field;
      if (action) stop(`field:${action.kind === 'pick' ? action.field : field.label}`, text, () => act(action, field.label, text));
      value.append(text);
      return [label, value];
    }

    // The class names the heading for a scroll to land on: the comments', from the board's count.
    function section(title: string, className = ''): HTMLElement {
      const heading = document.createElement('h3');
      heading.className = `card-detail-section ${className}`.trim();
      heading.textContent = title;
      return heading;
    }

    // Notes and comments are drawn by the chat's own renderer, so a list, a code block, a link or an
    // rtl box reads here the way it does in the chat, and what it lets through is decided in one place.
    // `asRow` makes the whole of it a row, ahead of the links in it.
    function markdown(text: string, key: string, asRow?: (body: HTMLElement) => void): HTMLElement {
      const body = document.createElement('div');
      body.className = 'chat-text card-detail-markdown';
      body.innerHTML = renderMarkdown(text);
      asRow?.(body);
      body.querySelectorAll('a').forEach((link, index) => {
        stop(`${key}:link:${index}`, link, () => options.openLink(link.href));
        // Its own click would load the page in place of the app.
        link.addEventListener('click', (event) => event.preventDefault());
      });
      return body;
    }

    // `reveal` brings the lit row into view. Not for a write landing: it would pull you off the comment
    // you had scrolled to, back to the row you left. Nor does a write touch the last line: a refused
    // ship is written back to its column just as the reason is said there.
    function render(reveal = true): void {
      const board = options.board();
      const card = cardById(board, openedId);
      if (!card) return close(openedAt(board));
      const children = childrenOf(board, card.id);
      stops = [];
      if (reveal) lastLine('');

      // The box being typed into, if this render is putting one back on screen.
      let box: EditBox | null = null;
      const editableRow = (field: WindowField, row: () => HTMLElement): HTMLElement => {
        if (editing?.field !== field) return row();
        box = editBox(field, editing.opened);
        return box;
      };
      const heading = editableRow('title', () => titleRow(card));

      const fields = document.createElement('dl');
      fields.className = 'card-detail-fields';
      fields.append(...cardFields(board, card, options.pullRequest(card.id)).flatMap(fieldRow));

      const parts: HTMLElement[] = [fields, section('Notes'), editableRow('notes', () => notesRow(card))];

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
      parts.push(section('Subtasks'));
      if (children.length === 0 && !adding) {
        const empty = document.createElement('p');
        empty.className = 'card-detail-empty';
        empty.textContent = 'No subtasks yet. n adds one.';
        parts.push(empty);
      } else {
        parts.push(list);
      }
      if (adding) {
        const input = document.createElement('input');
        input.className = 'card-detail-add';
        input.placeholder = 'Subtask title';
        // A subtask titled in Persian turns the box round as you type.
        input.dir = 'auto';
        // onkeydown rather than addEventListener, for the same reason board-view.ts uses it: the tag
        // declares it as taking a KeyboardEvent, which the listener overloads do not.
        input.onkeydown = (event) => {
          if (isModified(event)) return;
          if (event.key !== 'Enter' && event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          const title = input.value.trim();
          adding = false;
          // An empty title adds nothing, the same way a blank card is dropped on the board.
          if (event.key === 'Enter' && title !== '') {
            // Built on the board as it is at this keystroke, not on one taken when the dialog opened.
            const before = options.board();
            // The card this box belongs to, not the row it was opened on. openedAt falls back to that
            // row for a card that has gone, and the card sitting there now is somebody else's — the
            // subtask would hang off it, badge and progress bar and all, for work it never got. Write
            // nothing instead; render() below finds the card gone and closes.
            const at = selectionOf(before, openedId);
            if (at) {
              const id = options.makeId();
              options.onChange(addChildCard(before, at, id, title));
              // By key, not by row: childrenOf orders by column, so the new card is not the last one.
              highlighted = `child:${id}`;
            }
          }
          render();
          dialog.focus();
        };
        // Clicking away from the input leaves it blurred with the dialog focused. Without this the
        // dialog would still think a subtask was being named, and every key after that does nothing.
        input.onblur = () => {
          if (!adding) return;
          adding = false;
          render();
        };
        box = input;
        parts.push(input);
      }

      // The trail, oldest first, so reading down it is reading the card's history in the order it
      // happened. This is the only screen that shows it; the board only says how many there are.
      parts.push(section('Comments', 'card-detail-comments'));
      card.comments?.forEach((comment, index) => {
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
        parts.push(entry);
      });
      const comment = document.createElement('p');
      comment.className = 'card-detail-add-comment';
      comment.textContent = 'Add a comment';
      stop('add-comment', comment, () => close(openedAt(options.board()), 'comment'));
      parts.push(comment);

      // A write landing while you are typing in a box redraws this dialog under you, and
      // replaceChildren throws the box away — so what is half-typed in it is taken out first and put
      // back into the one this render drew.
      const carried = takeEdit(openBox);
      openBox = box;

      head.replaceChildren(heading);
      dialog.replaceChildren(...parts);
      const lit = stops.find((each) => each.key === highlighted)?.element;
      lit?.classList.add('highlighted');
      if (reveal) lit?.scrollIntoView({ block: 'nearest' });
      // Once, on the first draw: a redraw from a write landing must not pull you back up the trail.
      if (scrollToComments) dialog.querySelector('.card-detail-comments')?.scrollIntoView({ block: 'start' });
      scrollToComments = false;
      if (!openBox) return dialog.focus();
      if (carried) return void putEditBack(openBox, carried);
      // Nothing to carry means the box was asked for just now. preventScroll, so a click halfway down a
      // long description is not answered with a jump to its caret at the end.
      openBox.focus({ preventScroll: true });
      if (editing?.caret === 'all') openBox.select();
      else if (editing) openBox.setSelectionRange(editing.caret, editing.caret);
    }

    dialog.addEventListener('keydown', (event) => {
      // An open box owns every key; its own handler ends that.
      if (adding || editing) return;
      // Nothing else claims a modified key here: renderer.ts hands every key typed inside
      // .card-detail to this dialog, so without this Ctrl+N opens the subtask box instead of nvim.
      if (isModified(event)) return;
      const board = options.board();
      const key = caselessKey(event.key);
      switch (key) {
        case 'Escape':
          event.preventDefault();
          return close(openedAt(board));
        case 'ArrowDown':
        case 'ArrowUp': {
          const { top, bottom } = dialog.getBoundingClientRect();
          const step = key === 'ArrowDown' ? 1 : -1;
          const rows = stops.map((each) => each.element.getBoundingClientRect());
          const next = walkStep(stops.map((each) => each.key), highlighted, highlightedIndex, step, startOnScreen(rows, top, bottom, step));
          // Nothing further to walk to: the key falls through to the dialog, which scrolls, so the
          // end of a long note is still reachable past its last link.
          if (next === null) return;
          // The title is above what scrolls, so no scrolling brings it nearer.
          if (dialog.contains(stops[next].element) && pastEdge(rows[next], top, bottom, step)) return;
          event.preventDefault();
          light(next);
          stops[next].element.scrollIntoView({ block: 'nearest' });
          return;
        }
        case 'Enter':
          event.preventDefault();
          return stops.find((each) => each.key === highlighted)?.act();
        case 'n':
          event.preventDefault();
          adding = true;
          return render();
        case 'c':
        case 'b':
        case 'r':
          event.preventDefault();
          return close(openedAt(board), BOARD_BOXES[key]);
        // Selected, as `t` on the board opens it: this key asks to retype the title, a click does not.
        case 't':
          event.preventDefault();
          return startEditing('title', 'all');
        case 'e':
          event.preventDefault();
          return startEditing('notes');
        case 'a': {
          event.preventDefault();
          const row = stops.findIndex((each) => each.key === 'field:assignee');
          light(row);
          return stops[row].act();
        }
      }
    });

    redraw = () => render(false);
    render();
  });
  return { closed, redraw, say: lastLine };
}
