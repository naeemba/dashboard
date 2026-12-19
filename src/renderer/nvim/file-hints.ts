import { hintLabels } from './file-links';
import { visibleLinks, type OpenFileLink } from './file-link-open';
import { focusedChat, focusedPane, type Page } from '../app/page';
import { caselessKey, isModified } from '../keys/shortcuts';
import type { ChatView } from '../chat/chat-view';
import { FILE_LINK } from '../chat/chat-file-links';

// Handed on so the renderer, at its size ceiling, takes both halves of the hint key from one import.
export { fileLinkOpener } from './file-link-open';

// The hint key: a letter over every file path on the pane's screen, and typing one opens that path. The
// keyboard's way to what a click on a path does, so both read their paths through file-links.ts. On a
// Claude screen, main's or a worker's, the letters go over its file links instead.
//
// A view, so it has no test; which paths, in what order, and what opening one does are
// file-link-open.ts's and are tested there.

// Puts the letters over the focused pane and waits for one. Answers the status bar's line: empty when
// the letters are up, and why not when the screen has no path to label. A modified key does nothing
// while they are up.
export function showFileHints(page: Page, open: OpenFileLink): string {
  const chat = focusedChat(page);
  if (chat) return showChatFileHints(chat);
  const index = page.focused;
  const pane = focusedPane(page);
  const screen = pane?.terminal.element?.querySelector('.xterm-screen');
  if (!pane || !screen) return '';
  const links = visibleLinks(pane.terminal.buffer.active, pane.terminal.rows, pane.printWidths.at);
  if (links.length === 0) return 'no file path on this pane';

  const bounds = screen.getBoundingClientRect();
  const cellWidth = bounds.width / pane.terminal.cols;
  const cellHeight = bounds.height / pane.terminal.rows;
  const spots = links.map(({ row, column }) => ({ left: column * cellWidth, top: row * cellHeight }));
  hintLayer(bounds, spots, (position) => open(page, index, links[position].link), () => pane.terminal.focus());
  return '';
}

// The file links of the Claude screen with the keyboard, labelled the same way, nearest the bottom
// first: a letter clicks its link, which opens the file in the viewer (chat-screen-click.ts).
function showChatFileHints(chat: ChatView): string {
  const log = chat.element.querySelector('.chat-log');
  if (!log) return '';
  const bounds = log.getBoundingClientRect();
  const links = [...log.querySelectorAll<HTMLElement>(`.${FILE_LINK}`)].reverse().flatMap((link) => {
    const box = link.getBoundingClientRect();
    const seen = box.bottom > bounds.top && box.top < bounds.bottom && link.checkVisibility();
    return seen ? [{ link, left: box.left - bounds.left, top: Math.max(box.top, bounds.top) - bounds.top }] : [];
  });
  if (links.length === 0) return 'no file path on this screen';
  hintLayer(bounds, links, (position) => links[position].link.click(), () => chat.focus());
  return '';
}

// The letters over `bounds`, one at each spot, `pick` hearing the one typed. Escape, or any unmodified
// key that is not a letter on screen, and leaving the layer, take them down without picking anything.
function hintLayer(
  bounds: DOMRect, spots: readonly { left: number; top: number }[], pick: (position: number) => void, refocus: () => void,
): void {
  const layer = document.createElement('div');
  layer.className = 'file-hints';
  layer.tabIndex = -1;
  Object.assign(layer.style, {
    left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, height: `${bounds.height}px`,
  });
  const labels = hintLabels(spots.length);
  labels.forEach((label, position) => {
    const hint = document.createElement('span');
    hint.className = 'file-hint';
    hint.textContent = label;
    hint.style.left = `${spots[position].left}px`;
    hint.style.top = `${spots[position].top}px`;
    layer.append(hint);
  });
  document.body.append(layer);

  let closed = false;
  // The keyboard goes back only when nothing else took it. A click on another pane blurs the layer on
  // its way there, and refocusing here would pull the keyboard back off the pane you clicked.
  function close(refocusing: boolean): void {
    if (closed) return;
    closed = true;
    layer.remove();
    if (refocusing) refocus();
  }
  layer.addEventListener('keydown', (event) => {
    if (isModified(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const position = labels.indexOf(caselessKey(event.key));
    close(true);
    if (position !== -1) pick(position);
  });
  layer.addEventListener('blur', (event) => close(event.relatedTarget === null));
  layer.focus();
}
