import { heldIndex } from '../../shared/app/clamp-index';
import { caselessKey, isModified } from '../keys/shortcuts';
import { answerKeys, openOverlay, type DialogSize } from './overlay';
import { placePopup, roomierSide, type PopupSide } from './popup-placement';

// A small list opened from something on screen and drawn just above or below it rather than in the
// middle of a dark sheet: the Claude screen's context popup, opened from its meter. Built on openOverlay's sheet,
// made clear, so it owns the keyboard as every dialog does and a click beside it closes it.
//
// The arrows walk every row of every section; Enter takes the highlighted row's choice and a click on
// a row moves the highlight there, then does what Enter does. A row with no choice is only read, so
// Enter leaves the popup open on it; one with a `toggle` is ticked by Enter, Space or a click, and the
// popup stays open for the next. Escape closes, answering `escape` when given, the way a popup
// with levels goes back one; a click beside it always closes. Undefined is the popup being closed.

export type PopupRow<Choice> = {
  // What the highlight follows when the rows are read again, so a refresh that reorders them keeps it
  // on the same row.
  key: string;
  cells: HTMLElement[];
  choice?: Choice;
  // For a list of ticks: run in place of taking a choice, and the rows are read again after it.
  toggle?: () => void;
  // A key that takes the row from anywhere in the list, as a digit printed at its end; a letter in lower case.
  shortcut?: string;
};

export type PopupSection<Choice> = { title: string | null; rows: PopupRow<Choice>[] };

export function anchoredPopup<Choice>(options: {
  // The popup's own class, which its parts are named with too.
  name: string;
  // Small unless its rows need more room.
  size?: DialogSize;
  anchor: HTMLElement;
  // Whichever side of the anchor has more room, unless given.
  side?: PopupSide;
  heading: () => string;
  sections: () => PopupSection<Choice>[];
  // For rows that change while it is open: called once with the way to read them again, and answers
  // with the way to stop, which closing calls.
  watch?: (changed: () => void) => () => void;
  escape?: Choice;
  // The key of the row it opens on; the first row when it is not there.
  start?: string;
  // A key of the popup's own beyond the arrows, Enter and Escape, asked of the highlighted row's key
  // first: true for one it took, which the popup then keeps from going any further.
  rowKey?: (event: KeyboardEvent, row: string | undefined) => boolean;
}): Promise<Choice | undefined> {
  let sections: PopupSection<Choice>[] = [];
  let highlighted = 0;
  let unwatch: (() => void) | undefined;
  const rows = (): PopupRow<Choice>[] => sections.flatMap((section) => section.rows);

  return new Promise<Choice | undefined>((resolve) => {
    function finish(choice: Choice | undefined): void {
      unwatch?.();
      remove();
      resolve(choice);
    }

    const { dialog, head, frame, remove } = openOverlay(options.name, () => finish(undefined), { size: options.size ?? 'small' });
    frame.parentElement?.classList.add('anchored-sheet');
    frame.classList.add('anchored-dialog');
    // Placed once, when it opens: the anchor is part of a row that is rebuilt as it changes, but it
    // stays where it was.
    const anchor = options.anchor.getBoundingClientRect();
    const place = placePopup(anchor, { width: window.innerWidth, height: window.innerHeight }, frame.offsetWidth, options.side ?? roomierSide(anchor, window.innerHeight));
    if (place.top !== null) frame.style.top = `${place.top}px`;
    if (place.bottom !== null) frame.style.bottom = `${place.bottom}px`;
    frame.style.maxHeight = `${place.maxHeight}px`;
    if (place.left !== null) frame.style.left = `${place.left}px`;
    if (place.right !== null) frame.style.right = `${place.right}px`;
    const heading = document.createElement('p');
    heading.className = 'anchored-heading';
    head.append(heading);

    function take(): void {
      const row = rows()[highlighted];
      if (row?.toggle) {
        row.toggle();
        return read();
      }
      if (row?.choice !== undefined) finish(row.choice);
    }

    function draw(): void {
      heading.textContent = options.heading();
      let index = 0;
      dialog.replaceChildren(...sections.flatMap((section) => {
        const list = document.createElement('ul');
        list.className = 'anchored-list';
        list.append(...section.rows.map((row) => {
          const at = index++;
          const item = document.createElement('li');
          item.classList.toggle('highlighted', at === highlighted);
          item.append(...row.cells);
          item.addEventListener('click', () => {
            highlighted = at;
            draw();
            take();
          });
          return item;
        }));
        if (section.title === null) return [list];
        const title = document.createElement('p');
        title.className = 'anchored-section';
        title.textContent = section.title;
        return [title, list];
      }));
      dialog.querySelectorAll('li')[highlighted]?.scrollIntoView({ block: 'nearest' });
    }

    function read(): void {
      const was = rows()[highlighted]?.key ?? options.start;
      sections = options.sections();
      highlighted = heldIndex(rows().map((row) => row.key), was, highlighted);
      draw();
    }

    function move(step: number): void {
      const count = rows().length;
      if (count === 0) return;
      highlighted = (highlighted + step + count) % count;
      draw();
    }

    answerKeys(dialog, (key) => (key === 'Enter' ? take() : finish(options.escape)));
    dialog.addEventListener('keydown', (event) => {
      if (options.rowKey?.(event, rows()[highlighted]?.key)) return event.preventDefault();
      if (isModified(event)) return;
      const pressed = rows().findIndex((row) => row.shortcut === caselessKey(event.key));
      if (pressed !== -1) {
        event.preventDefault();
        highlighted = pressed;
        return take();
      }
      switch (event.key) {
        case 'ArrowDown': event.preventDefault(); return move(1);
        case 'ArrowUp': event.preventDefault(); return move(-1);
        case ' ':
          if (!rows()[highlighted]?.toggle) return;
          event.preventDefault();
          return take();
        // Nothing in it takes focus but the box itself, so Tab would leave for the pane behind.
        case 'Tab': return event.preventDefault();
      }
    });
    read();
    unwatch = options.watch?.(read);
    dialog.focus();
  });
}
