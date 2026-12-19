import {
  addChildCard,
  cardAt,
  cardById,
  childrenOf,
  flightParts,
  selectionOf,
  type Board,
  type Card,
  type Change,
  type Selection,
} from '../../shared/board/board';
import { relativeAge } from '../../shared/app/age';
import { clampIndex } from '../../shared/app/clamp-index';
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
};

// The line under the card's title: what it is, what it belongs to, what it is in flight as, and how
// old it is. Exported and pure so the rules in it are pinned by a test — the same reason help.ts
// hands out helpSections rather than only a dialog.
export function cardMeta(board: Board, card: Card, now?: number): string {
  const parent = card.parent === null ? null : cardById(board, card.parent);
  // A card written before timestamps existed has none, and a hand-written date the clock cannot read
  // says nothing rather than "Invalid Date". Both come back null and drop out of the line.
  const added = card.createdAt === undefined ? null : relativeAge(card.createdAt, now);
  const edited = card.updatedAt === undefined ? null : relativeAge(card.updatedAt, now);
  return [
    card.priority,
    parent ? `subtask of ${parent.title}` : null,
    ...flightParts(card),
    added === null ? null : `added ${added}`,
    // The words, not the stamps: a card is stamped when `n` makes it and again when you finish
    // typing its title, so no card ever carries two equal stamps to compare.
    edited === null || edited === added ? null : `edited ${edited}`,
  ].filter((part): part is string => part !== null).join(' · ');
}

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
    // A row in the children list, not a Selection — these are positions in this list, not on the
    // board. Clamped into range on every render, so it reads as 0 on a card with no children.
    let highlighted = 0;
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

    function render(): void {
      const board = options.board();
      const card = cardById(board, openedId);
      if (!card) return close(openedAt(board));
      const children = childrenOf(board, card.id);
      highlighted = clampIndex(highlighted, children.length - 1);

      const heading = document.createElement('h2');
      heading.textContent = card.title;

      const meta = document.createElement('p');
      meta.className = 'card-detail-meta';
      meta.textContent = cardMeta(board, card);

      const list = document.createElement('ul');
      list.className = 'card-detail-children';
      list.append(...children.map((child, index) => {
        const row = document.createElement('li');
        if (index === highlighted) row.className = 'highlighted';
        const title = document.createElement('span');
        title.className = 'card-detail-child-title';
        title.textContent = child.title;
        const where = document.createElement('span');
        where.className = 'card-detail-child-where';
        const at = selectionOf(board, child.id);
        where.textContent = at ? `${board.columns[at.column].name} · ${child.priority}` : child.priority;
        row.append(title, where);
        return row;
      }));

      const parts: HTMLElement[] = [heading, meta];
      // The box being typed into, if this render is putting one back on screen.
      let box: HTMLInputElement | null = null;
      if (card.notes !== '') {
        const notes = document.createElement('p');
        notes.className = 'card-detail-notes';
        notes.textContent = card.notes;
        parts.push(notes);
      }
      // The trail, oldest first — this is the only screen that shows it, since the board itself only
      // says how many there are. Appended and never rewritten, so reading down it is reading the card's
      // history in the order it happened.
      for (const comment of card.comments ?? []) {
        const entry = document.createElement('p');
        entry.className = 'card-detail-comment';
        const when = document.createElement('span');
        when.className = 'card-detail-comment-when';
        // A comment written by hand carries no date, and one the clock cannot read says nothing rather
        // than "Invalid Date" — the same ruling cardMeta makes about a card's own stamps.
        when.textContent = comment.at === undefined ? '' : relativeAge(comment.at) ?? '';
        const body = document.createElement('span');
        body.className = 'card-detail-comment-body';
        body.textContent = comment.body;
        entry.append(when, body);
        parts.push(entry);
      }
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
              const newRow = childrenOf(options.board(), openedId).findIndex((child) => child.id === id);
              highlighted = Math.max(0, newRow);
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

      const footer = document.createElement('p');
      footer.className = 'card-detail-footer';
      footer.textContent = 'Arrows walk the subtasks. Enter goes to one. n adds one. t renames. c comments. Escape closes.';
      parts.push(footer);

      // A write landing while you are naming a subtask redraws this dialog under you, and
      // replaceChildren throws the box away — so what is half-typed in it is taken out first and put
      // back into the one this render drew.
      const carried = takeEdit(dialog.querySelector<HTMLInputElement>('.card-detail-add'));

      dialog.replaceChildren(...parts);
      list.children[highlighted]?.scrollIntoView({ block: 'nearest' });
      // Once, on the first draw: a redraw from a write landing must not pull you back up the trail.
      if (scrollToComments) dialog.querySelector('.card-detail-comment')?.scrollIntoView({ block: 'start' });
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
      const card = cardById(board, openedId);
      const children = card ? childrenOf(board, card.id) : [];
      switch (caselessKey(event.key)) {
        case 'Escape':
          event.preventDefault();
          return close(openedAt(board));
        case 'ArrowDown':
          event.preventDefault();
          highlighted = clampIndex(highlighted + 1, children.length - 1);
          return render();
        case 'ArrowUp':
          event.preventDefault();
          highlighted = clampIndex(highlighted - 1, children.length - 1);
          return render();
        case 'Enter': {
          event.preventDefault();
          const child = children[highlighted];
          if (!child) return;
          return close(selectionOf(board, child.id) ?? openedAt(board));
        }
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
