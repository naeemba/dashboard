import { DIAGRAM, openDiagram } from './chat-diagram-view';
import { JOB_LOG, PDF_TILE } from './chat-entries';
import { FILE_LINK } from './chat-file-links';
import { LINK_MENU } from './chat-link-menu';
import { PANE_LINK } from './chat-pane-links';
import { imageOverlay } from '../app/overlay';

export type ScreenClicks = {
  openPdf(tile: HTMLElement): void; goToPane(id: string): void; openExternal(url: string): void; openJobLog(id: string, log: string): void;
  openFile(file: string, line?: number): void;
  openMenu(button: HTMLElement): void;
};

// What a click on a conversation does, the main log's and an agent's alike: an image or a
// diagram opens full size over the app, a PDF's tile the PDF, a pane link lands on its pane, and any
// other link opens in the browser, where main decides what is safe to hand the system, never in this
// window. A job card's log link opens the log over the app, as the queues screen does. A file link
// opens the file, and the button beside a link its menu.
export function screenClick(event: MouseEvent, clicks: ScreenClicks): void {
  if (event.target instanceof HTMLImageElement) {
    event.preventDefault();
    imageOverlay(event.target.src);
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  const diagram = target?.closest<HTMLElement>(`.${DIAGRAM}`);
  if (diagram) return openDiagram(diagram);
  const tile = target?.closest<HTMLElement>(`.${PDF_TILE}`);
  if (tile) return clicks.openPdf(tile);
  const jobLog = target?.closest<HTMLElement>(`.${JOB_LOG}`);
  if (jobLog) {
    event.preventDefault();
    return clicks.openJobLog(jobLog.dataset.job ?? '', jobLog.dataset.log ?? '');
  }
  const menu = target?.closest<HTMLElement>(`.${LINK_MENU}`);
  if (menu) {
    event.preventDefault();
    return clicks.openMenu(menu);
  }
  const file = target?.closest<HTMLElement>(`.${FILE_LINK}`);
  if (file) {
    event.preventDefault();
    return clicks.openFile(file.dataset.file ?? '', Number(file.dataset.line) || undefined);
  }
  const pane = target?.closest<HTMLElement>(`.${PANE_LINK}`);
  const link = target?.closest('a');
  if (!pane && !link) return;
  event.preventDefault();
  if (pane) clicks.goToPane(pane.dataset.pane ?? '');
  else if (link) clicks.openExternal(link.href);
}
