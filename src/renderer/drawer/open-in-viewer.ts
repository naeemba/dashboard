import type { DashboardBridge } from '../../shared/app/bridge';
import { fileLanguage, type ViewerReply } from '../../shared/drawer/drawer';
import { failureText } from '../../shared/errors/failure';
import { pdfOverlay } from '../app/overlay';
import { dataOverlay } from './data-viewer';
import { docOverlay, OVERLAY, sheetOverlay } from './doc-viewer';

// A file read for the viewer, shown by what it holds: markdown rendered, any other text highlighted
// (YAML and JSON foldable), an image as itself, a PDF in Chromium's viewer, and a binary or oversized
// file as a line saying so.
// `line`, a file link's, is scrolled to and marked in a text file; rendered markdown has no lines to
// scroll to, and opens at the top. `host` is where it is drawn: the sheet over the page, or a Files tab.
export function showFile(
  name: string, file: string, reply: ViewerReply, edit: (() => void) | null,
  openLink: (url: string) => void, line?: number, host = OVERLAY,
): void {
  if ('image' in reply) {
    const image = document.createElement('img');
    image.className = 'doc-viewer-image';
    image.src = reply.image;
    image.alt = name;
    return sheetOverlay(name, image, edit, undefined, host);
  }
  if ('pdf' in reply) return pdfOverlay(reply.pdf, host.show);
  if ('unshown' in reply) {
    const line = document.createElement('p');
    line.className = 'data-viewer-failure';
    line.textContent = reply.unshown;
    return sheetOverlay(name, line, edit, undefined, host);
  }
  const language = fileLanguage(file);
  if (language === 'markdown') return docOverlay(name, reply.text, reply.images, edit, openLink, undefined, host);
  dataOverlay(name, reply.text, language, edit, { line, host });
}

// A file on a page with no Files view, the manager's or one with files off, in the viewer over the
// page, read only.
export function openInViewer(
  bridge: Pick<DashboardBridge, 'readForViewer' | 'openExternal'>, file: string,
  report: (message: string) => void, line?: number,
): void {
  bridge.readForViewer(file).then(
    (reply) => {
      showFile(file, file, reply, null, (url) => bridge.openExternal(url), line);
    },
    (error: unknown) => report(`Could not read ${file}: ${failureText(error)}`),
  );
}
