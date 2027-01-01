import { DIAGRAM } from './chat-diagram-view';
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
  element.addEventListener('click', (event) => screenClick(event, {
    openPdf: (tile) => openTilePdf(bridge, slot, tile, options.onError), goToPane: options.goToPane, openExternal: (url) => bridge.openExternal(url),
    openJobLog: (id, file) => showJobLog(bridge, id, file, options), openFile: options.openFile,
    openMenu: (button) => void openLinkMenu(button, options, focus),
  }));
  // The press would take the keyboard off the prompt before the click opens the diagram, and closing it
  // gives the keyboard back to what had it then.
  element.addEventListener('mousedown', (event) => {
    if (event.target instanceof Element && event.target.closest(`.${DIAGRAM}`)) event.preventDefault();
  });
  watchFileLinks(log.element, (paths, folder) => bridge.findChatFiles(slot, paths, folder), log.drawn);
}
