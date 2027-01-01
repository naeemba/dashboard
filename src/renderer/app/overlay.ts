import { icon, labelled, type IconName } from './icons';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { isModified } from '../keys/shortcuts';
import { markedRuns, type SearchRow } from '../../shared/app/fuzzy';
import type { ClosedBy } from '../../shared/app/closed-by';
export type { ClosedBy };

// The class every sheet built here carries, so that one name means "a dialog owns the keyboard" and
// nobody has to keep a list of the dialogs in step by hand. The box inside it carries the same name
// with `-dialog`, so the shape every dialog shares is one CSS rule and not a list to keep in step either.
const OVERLAY_CLASS = 'overlay';

// The widths a dialog comes in (app-decision-3): a question or a short form, a list, a page to read,
// and a thing shown on its own as large as the window.
export type DialogSize = 'small' | 'medium' | 'large' | 'full';

export type DialogFrame = {
  // The body: what the dialog shows goes in here, and it is what scrolls and what holds the keyboard,
  // so the arrows and the Page keys scroll it.
  dialog: HTMLDivElement;
  // The title row over the body, and the key hints under it; each is hidden while empty.
  head: HTMLDivElement;
  keys: HTMLParagraphElement;
  // The box the three sit in, for a popup that places it itself.
  frame: HTMLDivElement;
  remove: () => void;
};

// Every dialog in this app is the same thing on screen: a dark sheet over the pages with one frame in
// it, a title row, a body that scrolls and a line of key hints, at one of the DialogSize widths. Only
// what goes in it, and what it answers with, differ — so the frame is here and each dialog keeps its
// own contents, never its own size or padding. `name` is the dialog's own class, on top of the shared
// one; `title` fills the title row with an icon and a name.
export function openOverlay(
  name: string, dismiss: () => void,
  { size, title, keys: keysLine = '' }: { size: DialogSize; title?: [IconName, string]; keys?: string },
): DialogFrame {
  const overlay = document.createElement('div');
  overlay.className = `${OVERLAY_CLASS} ${name}`;
  const frame = document.createElement('div');
  frame.className = `${OVERLAY_CLASS}-dialog dialog-${size} ${name}-dialog`;
  const head = document.createElement('div');
  head.className = 'dialog-head';
  if (title) head.append(labelled('h2', 'dialog-title', ...title));
  const dialog = document.createElement('div');
  dialog.className = 'dialog-body';
  const keys = document.createElement('p');
  keys.className = 'dialog-keys';
  keys.textContent = keysLine;
  // Not reachable by Tab, but focusable, so the dialog can take the keyboard while it is up. The frame
  // is too, so a click on its title or keys lands on it and is handed to the body (holdFocus) rather
  // than dropping the keyboard to the page behind.
  dialog.tabIndex = -1;
  frame.tabIndex = -1;
  frame.append(head, dialog, keys);
  overlay.append(frame);
  document.body.append(overlay);

  // Only the dark margin around the dialog dismisses it. Without the check a click meant to select a name
  // or a key closes the dialog under the pointer. The press must have started there too: selecting text by
  // dragging and letting go past the frame's edge is also a click on the sheet, the two ends' parent.
  let pressedBeside = false;
  overlay.addEventListener('mousedown', (event) => { pressedBeside = event.target === overlay; });
  overlay.addEventListener('click', (event) => {
    if (pressedBeside && event.target === overlay) dismiss();
  });

  // Every sheet holds the focus, so no dialog can forget to. Two things move it out to the pane
  // behind while the sheet stays up, and the Escape meant to cancel the dialog then reaches that
  // pane: the keyboard, as Shift+Tab, a modified key no dialog reads; and code, as a --remote join or
  // a notification click that focuses a pane. A Tab trap on the dialog would stop only the first.
  const release = holdFocus(overlay, frame, dialog);
  return {
    dialog,
    head,
    keys,
    frame,
    remove: () => {
      release();
      overlay.remove();
    },
  };
}

// Enter and Escape answer every small dialog here, and a modified one answers none: Cmd+Enter is not
// an answer to a question about deleting a card and its whole family, and a capital typed with Shift
// still reaches a box to type in. Nor does a key held down: the keyboard repeats it, and the press that
// opened a dialog would answer it too. One copy, so a dialog that answers through it cannot forget the guard.
export function answerKeys(dialog: HTMLElement, answer: (key: 'Enter' | 'Escape') => void): void {
  dialog.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault();
    if (event.repeat) return;
    answer(event.key);
  });
}

// Built on the same sheet as the picker and the help dialog. Enter confirms, Escape cancels, and
// clicking the dark margin cancels — a dialog that appears under your hand must not treat a stray
// click as yes. The keys line is the caller's to write: this file knows nothing about what is being
// confirmed, and a default here would put the board's delete wording over someone else's question.
export function confirmOverlay(message: string, keysLine: string): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    function close(answer: boolean): void {
      remove();
      resolve(answer);
    }

    const { dialog, remove } = openOverlay('confirm', () => close(false), { size: 'small', keys: keysLine });

    const question = document.createElement('p');
    question.className = 'confirm-question';
    question.textContent = message;
    dialog.append(question);
    dialog.focus();

    answerKeys(dialog, (key) => close(key === 'Enter'));
  });
}

// An image at its full size, or as much of it as the window holds, on the same sheet. Escape, Enter
// or a click anywhere puts it away; the focus goes back to whatever had it.
export function imageOverlay(source: string): void {
  const image = document.createElement('img');
  image.src = source;
  pictureOverlay('image-viewer', image);
}

export function pictureOverlay(name: string, picture: HTMLElement): void {
  const close = viewerOverlay(name, picture);
  // On the body, not the picture: a narrow one leaves strips of the full frame beside it.
  picture.parentElement?.addEventListener('click', () => close());
}

// A PDF in Chromium's own viewer, on the same sheet and with the same keys; the window turns plugins
// on for it. A click inside the viewer is the viewer's: it never reaches this page, so only the dark
// margin puts the PDF away once the viewer has the pointer, and Escape once it has the keyboard. The
// blob's URL lives as long as what shows it: the sheet, or the tab's read. `data` is the file in
// base64, as main hands one over; `show` is where it is drawn, the sheet or a Files tab
// (open-in-viewer.ts). A blob URL rather than a data URL: window-navigation.ts lets a frame load a
// blob and nothing else.
export function pdfOverlay(data: string, show: typeof viewerOverlay = viewerOverlay): void {
  const frame = document.createElement('iframe');
  show('pdf-viewer', frame, { closed: () => URL.revokeObjectURL(frame.src) });
  // Decoded by the browser rather than a character at a time. Put away first, the frame is off the page.
  void fetch(`data:application/pdf;base64,${data}`).then((answer) => answer.blob()).then((pdf) => {
    if (frame.isConnected) frame.src = URL.createObjectURL(pdf);
  });
}

// Focus that leaves the dialog comes back to whatever in it had the focus last, so a box you were
// typing in, such as the prompt's, gets what you type next; the dialog itself when that is gone. A
// box that ends itself on blur (card detail's subtask box, a settings edit box) is gone by then, so
// the focus lands on the dialog.
// Unless it went to a sheet opened over this one, such as an image opened from an agent's
// conversation: only the topmost sheet holds, or the two would pull the focus back and forth.
// Returns the way to stop, which closing calls.
// The frame itself is never kept: a click on its title row hands the keyboard back the same way.
function holdFocus(sheet: HTMLElement, frame: HTMLElement, dialog: HTMLElement): () => void {
  let lastFocused: HTMLElement = dialog;
  function focusBack(event: FocusEvent): void {
    // Stopped in the capture phase, so whatever the focus walked to never runs its own focus
    // listeners: a pane would mark itself focused and a box would move the selection to its row.
    // That stops only the focus event's listeners. The focusin ones (a screen pane's container,
    // main) stay quiet because Chromium skips focusin once a focus handler has moved the focus,
    // so the focus() below must stay synchronous: no microtask, timeout or animation frame.
    event.stopImmediatePropagation();
    (lastFocused.isConnected && frame.contains(lastFocused) ? lastFocused : dialog).focus();
  }
  function hold(event: FocusEvent): void {
    if (!(event.target instanceof HTMLElement)) return focusBack(event);
    if (event.target !== frame && frame.contains(event.target)) {
      lastFocused = event.target;
      return;
    }
    const over = event.target.closest(`.${OVERLAY_CLASS}`);
    if (over && sheet.compareDocumentPosition(over) & Node.DOCUMENT_POSITION_FOLLOWING) return;
    focusBack(event);
  }
  document.addEventListener('focus', hold, true);
  return () => document.removeEventListener('focus', hold, true);
}

// The viewer on screen, if any, for the Escape main hands over from the PDF's frame.
let closeViewer: (() => void) | null = null;

// Something shown on the sheet: Escape or Enter puts it away, and so does the dark margin. A click
// inside is the shown thing's own, so a long read such as /diff's can be selected and copied; the
// image, which has nothing to select, closes on its own click. A viewer with a row of its own, the doc
// viewer's Edit, passes `enter` and Enter does that instead. One with keys of its own beyond those,
// the YAML viewer's folds, passes `keys`, which sees every other key the dialog gets. `head` goes in
// the title row, which stays in sight while the shown thing scrolls. As large as the window, unless
// `size` says otherwise. Returns the close.
export function viewerOverlay(
  name: string, shown: HTMLElement,
  { closed, enter, keys, head, size = 'full' }: {
    closed?: (by: ClosedBy) => void; enter?: () => void; keys?: (event: KeyboardEvent) => void;
    head?: HTMLElement; size?: DialogSize;
  } = {},
): () => void {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  function close(by: ClosedBy = 'key'): void {
    closeViewer = null;
    remove();
    // Focus goes back first, so a `closed` that opens another sheet keeps the keyboard in it.
    previous?.focus();
    closed?.(by);
  }
  const frame = openOverlay(name, () => close('beside'), { size });
  const { dialog, remove } = frame;
  if (head !== undefined) frame.head.append(head);
  dialog.append(shown);
  answerKeys(dialog, (key) => (key === 'Enter' && enter !== undefined ? enter() : close()));
  if (keys !== undefined) dialog.addEventListener('keydown', keys);
  closeViewer = close;
  dialog.focus();
  return close;
}

// An Escape pressed while the PDF viewer has the keyboard. Its keys stay in its own frame and never
// reach this page, so main, which sees every key first, sends each Escape here; it counts only while
// a frame has the keyboard, since every other Escape reached a listener of its own. A PDF in a Files
// tab has no sheet to put away: Escape hands the keyboard back to its tab, where the page's keys work.
export function dismissViewerFromFrame(): void {
  const frame = document.activeElement;
  if (!(frame instanceof HTMLIFrameElement)) return;
  if (frame.closest(OVERLAY_SELECTOR)) closeViewer?.();
  else frame.parentElement?.focus();
}

// Whether a PDF in a Files tab has the keyboard, for the tab keys main hands over from its frame. One
// on the sheet over the page is the sheet's, which owns the keyboard, and they go nowhere.
export function tabFrameHasKeyboard(): boolean {
  const frame = document.activeElement;
  return frame instanceof HTMLIFrameElement && !frame.closest(OVERLAY_SELECTOR);
}

// The same sheet with a box to type in instead of a question to answer. Enter takes what you typed,
// Escape and a click on the dark margin leave it alone, through the same answerKeys as confirmOverlay.
//
// Empty and cancelled are different answers. Empty is a thing you typed — for the caller to read as
// "none of mine" — where null is you never meant to open this.
//
// The keys line is the caller's to write, like confirmOverlay's and for the same reason: only the
// caller knows what an empty box means to it, and that is the one thing about this dialog nothing on
// screen would otherwise say.
export function promptOverlay(
  question: string,
  current: string,
  placeholder: string,
  keysLine: string,
): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    function close(answer: string | null): void {
      remove();
      resolve(answer);
    }

    const { dialog, remove } = openOverlay('prompt', () => close(null), { size: 'small', keys: keysLine });

    const label = document.createElement('p');
    label.className = 'prompt-question';
    label.textContent = question;

    const input = document.createElement('input');
    input.className = 'prompt-input';
    input.value = current;
    input.placeholder = placeholder;
    // Every box you type into carries this: without it a Persian name runs away from the caret, and
    // Home and End go to the opposite ends of what you see.
    input.dir = 'auto';
    dialog.append(label, input);
    input.focus();
    input.select();

    answerKeys(dialog, (key) => close(key === 'Enter' ? input.value : null));
  });
}

export function markedText(text: string, places: number[]): (string | HTMLElement)[] {
  return markedRuns(text, places).map((run) => {
    if (!run.marked) return run.text;
    const mark = document.createElement('mark');
    mark.textContent = run.text;
    return mark;
  });
}

// One row of a list on a sheet: its icon, its name, its chips and a dimmer detail after them. The
// search dialogs' rows and what's new's are this; each caller adds its own highlight and click.
export function searchRowElement(
  glyph: IconName, nameText: string, detailText: string, marks?: SearchRow<unknown>['marks'], tags: SearchRow<unknown>['tags'] = [],
): HTMLLIElement {
  const item = document.createElement('li');
  const name = document.createElement('span');
  name.className = 'search-name';
  name.append(...markedText(nameText, marks?.name ?? []));
  const detail = document.createElement('span');
  detail.className = 'search-detail';
  detail.append(...markedText(detailText, marks?.detail ?? []));
  const chips = tags.map(({ text, className }) => {
    const chip = document.createElement('span');
    chip.className = `search-tag ${className ?? ''}`;
    chip.textContent = text;
    return chip;
  });
  item.append(icon(glyph), name, ...chips, detail);
  return item;
}

// Not a row: the arrows pass it and a click does nothing.
function groupHeading(name: string): HTMLLIElement {
  const heading = document.createElement('li');
  heading.className = 'search-group';
  heading.textContent = name;
  return heading;
}

// The third sheet: a box to type in with a list under it that the arrows walk, Enter takes the
// highlighted row and Escape leaves. Three dialogs are this — the project picker, the board's card
// search and the Claude screen's /resume conversation picker — and they differ only in what a row
// is and where the rows come from, so the dialog is here and each caller keeps its own rows.
//
// `rows` is asked again each time what has been typed changes rather than given a list once, because
// the list is a function of what has been typed — and because the board can be written under an open
// search, so the caller reads the live board each time it is asked. An arrow key is not a change to
// what has been typed and does not ask again; the list it walks is the one the last keystroke left.
//
// Undefined is the dialog being dismissed, which is not any row's choice. A caller whose rows carry
// undefined as a choice of their own cannot tell the two apart; none does, and a row that means
// "none of these" is better written as a row with a choice that says so.
export function searchOverlay<Choice>(options: {
  // The dialog's own class, which is also the prefix its parts are named with.
  name: string;
  placeholder: string;
  rows: (query: string) => SearchRow<Choice>[];
  // What the list says when nothing matched. A dialog whose list always has a row in it leaves it
  // out, rather than carrying a sentence nothing can show. Asked at each draw when the sentence
  // depends on more than the rows, a list still coming in.
  empty?: string | (() => string);
  // The icon each row leads with, by what the row is.
  glyph: (row: SearchRow<Choice>) => IconName;
  // For a list that changes while it is open: called once with the way to ask for the rows again,
  // and answers with the way to stop, which closing the dialog calls.
  watch?: (changed: () => void) => () => void;
  // The choice the highlight starts on, the one a setting is on now; the top row when it is not listed. In a
  // list still coming in it goes there once that row comes, unless the person has moved or typed by then.
  opensOn?: Choice;
  // A pane beside the list showing the highlighted row's preview, in a wider dialog to make the room.
  preview?: boolean;
  // Told the highlighted row's choice each time the list is drawn, undefined when nothing matched:
  // for a list that tries each row on as you walk it, the theme and font lists.
  highlights?: (choice: Choice | undefined) => void;
}): Promise<Choice | undefined> {
  let rows: SearchRow<Choice>[] = [];
  let highlighted = 0;
  let wanted = options.opensOn;
  let unwatch: (() => void) | undefined;

  return new Promise<Choice | undefined>((resolve) => {
    function finish(choice: Choice | undefined): void {
      unwatch?.();
      remove();
      resolve(choice);
    }

    const { dialog, head, frame, remove } = openOverlay(options.name, () => finish(undefined), { size: options.preview ? 'large' : 'medium' });
    const box = document.createElement('input');
    box.className = 'search-input';
    // A folder or a card with a Persian name is typed right to left, and the box turns round to match.
    box.dir = 'auto';
    box.placeholder = options.placeholder;
    const list = document.createElement('ul');
    list.className = 'search-list';
    // In the title row, so it stays in sight while the list under it scrolls.
    head.append(box);
    dialog.append(list);
    const preview = options.preview ? document.createElement('div') : null;
    if (preview) {
      preview.className = 'search-preview';
      preview.dir = 'auto';
      dialog.classList.add('search-split');
      dialog.append(preview);
    }
    box.focus();

    function renderRow(row: SearchRow<Choice>, index: number): HTMLElement {
      const item = searchRowElement(options.glyph(row), row.name, row.detail, row.marks, row.tags);
      if (index === highlighted) item.classList.add('highlighted');
      if (row.className) item.classList.add(row.className);
      item.addEventListener('click', () => finish(row.choice));
      return item;
    }

    // The list as it stands. Separate from asking for the rows, because an arrow key moves the
    // highlight and nothing else: the board's search reads every card's description and trail to
    // answer a query, and doing that again to move one row down is a whole search per keystroke.
    function draw(): void {
      highlighted = clampIndex(highlighted, rows.length - 1);
      const items = rows.map(renderRow);
      list.replaceChildren(...items.flatMap((item, index) => {
        const { group } = rows[index];
        return group === undefined || group === rows[index - 1]?.group ? [item] : [groupHeading(group), item];
      }));
      // Nothing matched, and an empty box under a search reads as a dialog that broke rather than as
      // an answer. Not a row: there is nothing to press Enter on.
      if (rows.length === 0 && options.empty !== undefined) {
        const said = document.createElement('li');
        said.className = 'search-empty';
        said.textContent = typeof options.empty === 'function' ? options.empty() : options.empty;
        list.append(said);
      }
      // The first row brings the heading over it into sight.
      (highlighted === 0 ? list.children[0] : items[highlighted])?.scrollIntoView({ block: 'nearest' });
      if (preview) preview.textContent = rows[highlighted]?.preview ?? '';
      options.highlights?.(rows[highlighted]?.choice);
    }

    // What has been typed has changed, so the answer has to be asked for again.
    function search(): void {
      rows = options.rows(box.value);
      draw();
    }

    function move(step: number): void {
      if (rows.length === 0) return;
      wanted = undefined;
      highlighted = (highlighted + step + rows.length) % rows.length;
      draw();
    }

    box.addEventListener('input', () => {
      wanted = undefined;
      highlighted = 0;
      search();
    });
    // On the frame, not the box: a click on the preview or the list's blank space focuses the body,
    // and the keys still have to reach the dialog from there.
    answerKeys(frame, (key) => {
      if (key === 'Escape') return finish(undefined);
      // Nothing matched means nothing to take, and a dialog that closes on an Enter that chose
      // nothing is a dialog you have to open again.
      if (rows.length > 0) finish(rows[highlighted].choice);
    });
    frame.addEventListener('keydown', (event) => {
      // Nothing else in the dialog is focusable, so Tab would drop focus into the pane behind the
      // overlay — and so would Shift+Tab, which is why this comes before the modified keys are
      // handed back.
      if (event.key === 'Tab') return event.preventDefault();
      if (isModified(event)) return;
      // Typing after a click elsewhere in the dialog still narrows the list: Chromium delivers the
      // rest of a keystroke to whatever its keydown focused, so the character lands in the box.
      const key = event.key;
      const typed = key.length === 1 || key === 'Backspace' || key === 'Delete';
      if (typed && event.target !== box) return box.focus();
      switch (key) {
        case 'ArrowDown': event.preventDefault(); return move(1);
        case 'ArrowUp': event.preventDefault(); return move(-1);
      }
    });
    rows = options.rows('');
    highlighted = heldIndex(rows.map((row) => row.choice), wanted, 0);
    draw();
    // A refresh can reorder the rows, so the highlight follows the row it was on, not its place.
    unwatch = options.watch?.(() => {
      const was = rows[highlighted]?.choice;
      rows = options.rows(box.value);
      const choices = rows.map((row) => row.choice);
      highlighted = heldIndex(choices, wanted, heldIndex(choices, was, highlighted));
      draw();
    });
  });
}

// What "a dialog owns the keyboard" matches, for asking either way round: is this keystroke inside a
// dialog, and is any dialog up at all. It lives here because this is where a sheet gets its class, so
// a new dialog opened through openOverlay is covered without a second list to keep in step.
// .board-edit is spelled out: it is not a sheet, it is an input inside a card (board-view.ts). So is
// .file-hints, the hint key's letters laid over a pane (file-hints.ts), which is no sheet either. The
// drawer (drawer-view.ts) counts only while it has the keyboard: left open beside a pane you clicked
// into, the pane's keys are the pane's.
export const OVERLAY_SELECTOR = `.${OVERLAY_CLASS}, .board-edit, .file-hints, .drawer:focus-within`;

// Whether a sheet is up. Not the drawer: left open beside a web page, its box can still be the
// focused element while the keyboard is in the page.
export const sheetOpen = (): boolean => document.querySelector(`.${OVERLAY_CLASS}`) !== null;
