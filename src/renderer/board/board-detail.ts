import {
  addChildCard,
  cardAt,
  cardById,
  childrenOf,
  selectionOf,
  type Board,
  type Change,
  type Selection,
} from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { relativeAge } from '../../shared/app/age';
import { clampIndex } from '../../shared/app/clamp-index';
import { renderMarkdown } from '../chat/chat-markdown';
import { cardFields, type CardField, type CardFieldAction } from './card-fields';
import { openOverlay } from '../app/overlay';
import { putEditBack, takeEdit } from '../app/carried-edit';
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
  // Opened from the card's comment count: the trail is what was asked for, so it is what shows first.
  atComments?: boolean;
  // The card's pull request as main last heard of it, asked for again on every render like the board.
  pullRequest(id: string): PullRequestShown | undefined;
  // A link, the pull request's included, opens in the browser, never in the window.
  openLink(url: string): void;
  onNotice(message: string): void;
};

// What the dialog leaves behind: the card to select, and the box the key that closed it asked for on
// the board. The trail and the title are read here and written on the board, so `c` and `t` in here
// are ways out rather than boxes of their own — two boxes committing on different keys is the thing
// this avoids.
export type CardDetailEdit = 'comment' | 'title';
export type CardDetailClose = { selection: Selection; edit: CardDetailEdit | null };

// `closed` resolves when the dialog goes; `redraw` is how the owner tells it the board underneath has
// changed, since the dialog reads the live board but has no way to hear a write.
export type CardDetail = {
  closed: Promise<CardDetailClose>;
  redraw(): void;
};

// Resolves with the card to select when the dialog closes: the one you opened, or the child you
// pressed Enter on.
export function openCardDetail(options: CardDetailOptions): CardDetail {
  // Assigned by the executor, which runs before the Promise constructor returns — so it is the real
  // render by the time anyone outside can call it.
  let redraw = (): void => {};
  const closed = new Promise<CardDetailClose>((resolve) => {
    // The card this dialog is about, followed by id rather than by row: a write landing while it is up
    // can move it to another row or another column. Empty for a dialog opened on no card, which is an
    // id no lookup below matches.
    const openedId = cardAt(options.board(), options.selection)?.id ?? '';
    // The row the arrows are on, by key rather than position, so a write landing while the dialog is
    // up keeps it on the same link or subtask. Null until the first arrow: Enter does nothing until
    // you have walked to something.
    let highlighted: string | null = null;
    // What the arrows walk, in the order they appear: the fields with an action, every link in the
    // notes and comments, then the subtasks. Rebuilt by every render.
    let stops: { key: string; element: HTMLElement; act(): void }[] = [];
    let adding = false;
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

    const { dialog, remove } = openOverlay('card-detail', () => close(openedAt(options.board())));

    function act(action: CardFieldAction): void {
      if (action.kind === 'open') return options.openLink(action.url);
      if (action.kind === 'go') return close(selectionOf(options.board(), action.id) ?? openedAt(options.board()));
      navigator.clipboard.writeText(action.text).then(
        () => options.onNotice(`Copied ${action.text}`),
        () => options.onNotice('The clipboard refused the copy'),
      );
    }

    // A click on a row moves the highlight there, then does what Enter does (conventions-rule-1). The
    // default is stopped for a link, which would otherwise load its page in place of the app.
    function stop(key: string, element: HTMLElement, onEnter: () => void): void {
      element.classList.add('card-detail-stop');
      stops.push({ key, element, act: onEnter });
      element.addEventListener('click', (event) => {
        event.preventDefault();
        highlighted = key;
        onEnter();
      });
    }

    function fieldRow(field: CardField): HTMLElement[] {
      const label = document.createElement('dt');
      label.textContent = field.label;
      const value = document.createElement('dd');
      const text = document.createElement('span');
      text.textContent = field.text;
      if (field.priority) text.className = `card-detail-chip card-detail-priority-${field.priority}`;
      if (field.action?.kind === 'copy') text.classList.add('card-detail-branch');
      if (field.exact) text.title = new Date(field.exact).toLocaleString();
      const { action } = field;
      if (action) stop(`field:${field.label}`, text, () => act(action));
      value.append(text);
      return [label, value];
    }

    function section(title: string, className: string): HTMLElement {
      const heading = document.createElement('h3');
      heading.className = `card-detail-section ${className}`;
      heading.textContent = title;
      return heading;
    }

    // Notes and comments are drawn by the chat's own renderer, so a list, a code block, a link or an
    // rtl box reads here the way it does in the chat, and what it lets through is decided in one place.
    function markdown(text: string, key: string): HTMLElement {
      const body = document.createElement('div');
      body.className = 'chat-text card-detail-markdown';
      body.innerHTML = renderMarkdown(text);
      body.querySelectorAll('a').forEach((link, index) => stop(`${key}:link:${index}`, link, () => options.openLink(link.href)));
      return body;
    }

    function render(): void {
      const board = options.board();
      const card = cardById(board, openedId);
      if (!card) return close(openedAt(board));
      const children = childrenOf(board, card.id);
      stops = [];

      const heading = document.createElement('h2');
      heading.textContent = card.title;
      heading.dir = 'auto';

      const fields = document.createElement('dl');
      fields.className = 'card-detail-fields';
      fields.append(...cardFields(board, card, options.pullRequest(card.id)).flatMap(fieldRow));

      const parts: HTMLElement[] = [heading, fields];
      // The box being typed into, if this render is putting one back on screen.
      let box: HTMLInputElement | null = null;
      if (card.notes !== '') parts.push(section('Notes', 'card-detail-notes'), markdown(card.notes, 'notes'));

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
        stop(`child:${child.id}`, row, () => close(selectionOf(options.board(), child.id) ?? openedAt(options.board())));
        return row;
      }));
      parts.push(section('Subtasks', 'card-detail-subtasks'));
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
              // childrenOf orders by column, not by when a card was added, and addChildCard puts the
              // new card in the parent's column rather than at the end of this list — so the new card's
              // row has to be found by id, the same as any other lookup here, clamped rather than
              // trusted.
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
      if (card.comments !== undefined) {
        parts.push(section('Comments', 'card-detail-comments'));
        card.comments.forEach((comment, index) => {
          const entry = document.createElement('div');
          entry.className = 'card-detail-comment';
          const when = document.createElement('span');
          when.className = 'card-detail-comment-when';
          // A comment written by hand carries no date, and one the clock cannot read says nothing
          // rather than "Invalid Date" — the same ruling cardFields makes about a card's own stamps.
          when.textContent = comment.at === undefined ? '' : relativeAge(comment.at) ?? '';
          if (when.textContent !== '' && comment.at !== undefined) when.title = new Date(comment.at).toLocaleString();
          entry.append(when, markdown(comment.body, `comment:${index}`));
          parts.push(entry);
        });
      }

      const footer = document.createElement('p');
      footer.className = 'card-detail-footer';
      footer.textContent = 'Arrows walk the links, the branch, the pull request and the subtasks; Enter opens,'
        + ' copies or goes to one. Page keys scroll. n adds a subtask. t renames. c comments. Escape closes.';
      parts.push(footer);

      // A write landing while you are naming a subtask redraws this dialog under you, and
      // replaceChildren throws the box away — so what is half-typed in it is taken out first and put
      // back into the one this render drew.
      const carried = takeEdit(dialog.querySelector<HTMLInputElement>('.card-detail-add'));

      dialog.replaceChildren(...parts);
      const lit = stops.find((each) => each.key === highlighted)?.element;
      lit?.classList.add('highlighted');
      lit?.scrollIntoView({ block: 'nearest' });
      // Once, on the first draw: a redraw from a write landing must not pull you back up the trail.
      if (scrollToComments) dialog.querySelector('.card-detail-comments')?.scrollIntoView({ block: 'start' });
      scrollToComments = false;
      if (!box) return dialog.focus();
      // Nothing to carry means this is the box `n` just asked for, which comes up empty.
      if (carried) putEditBack(box, carried);
      else box.focus();
    }

    dialog.addEventListener('keydown', (event) => {
      // The input owns every key while a subtask is being named; its own handler ends that.
      if (adding) return;
      // Nothing else claims a modified key here: renderer.ts hands every key typed inside
      // .card-detail to this dialog, so without this Ctrl+N opens the subtask box instead of nvim.
      if (isModified(event)) return;
      const board = options.board();
      switch (caselessKey(event.key)) {
        case 'Escape':
          event.preventDefault();
          return close(openedAt(board));
        case 'ArrowDown':
        case 'ArrowUp': {
          const at = stops.findIndex((each) => each.key === highlighted);
          const next = at === -1 ? 0 : clampIndex(at + (event.key === 'ArrowDown' ? 1 : -1), stops.length - 1);
          // Nothing further to walk to: the key falls through to the dialog, which scrolls, so the
          // end of a long note is still reachable past its last link.
          if (stops.length === 0 || next === at) return;
          event.preventDefault();
          highlighted = stops[next].key;
          return render();
        }
        case 'Enter':
          event.preventDefault();
          return stops.find((each) => each.key === highlighted)?.act();
        case 'n':
          event.preventDefault();
          adding = true;
          return render();
        case 'c':
          event.preventDefault();
          return close(openedAt(board), 'comment');
        case 't':
          event.preventDefault();
          return close(openedAt(board), 'title');
      }
    });

    redraw = render;
    render();
  });
  return { closed, redraw };
}
