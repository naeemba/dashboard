import { DIAGRAM } from './chat-diagram-view';
import { PDF_TILE } from './chat-entries';
import { watchFileLinks } from './chat-file-links';
import { showJobLog } from './chat-job-view';
import type { createLogView } from './chat-log-view';
import { openLinkMenu } from './chat-link-menu';
import { openTilePdf } from './chat-pdf';
import { screenClick } from './chat-screen-click';
import type { ChatViewOptions } from './chat-view';

// What there is to click on a session's screen, in its log or in the box that asks, and the files its log
// names, which are links once main found them.
export function followLinks(element: HTMLElement, log: Pick<ReturnType<typeof createLogView>, 'element' | 'drawn'>, options: ChatViewOptions, focus: () => void): void {
  const { bridge, slot } = options;
  // The press takes the keyboard off the prompt before the click opens a picture, and closing the picture
  // gives the keyboard back to what had it at the click. Given back here rather than kept by preventing
  // the press, which would stop an image being dragged. An attached thumbnail keeps it: that is its selection.
  let atPress: Element | null = null;
  element.addEventListener('mousedown', () => { atPress = document.activeElement; });
  element.addEventListener('click', (event) => {
    const isPicture = event.target instanceof Element && event.target.closest(`img, .${DIAGRAM}, .${PDF_TILE}`)
      && !event.target.closest('.chat-attached-image');
    if (isPicture && atPress instanceof HTMLElement) atPress.focus();
    screenClick(event, {
      openPdf: (tile) => openTilePdf(bridge, slot, tile, options.onError), goToPane: options.goToPane, openExternal: (url) => bridge.openExternal(url),
      openJobLog: (id, file) => showJobLog(bridge, id, file, options), openFile: options.openFile,
      openMenu: (button) => void openLinkMenu(button, options, focus),
    });
  });
  watchFileLinks(log.element, (paths, folder) => bridge.findChatFiles(slot, paths, folder), log.drawn);
}
