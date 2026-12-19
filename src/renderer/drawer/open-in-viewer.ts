import type { DashboardBridge } from '../../shared/app/bridge';
import { fileLanguage, type ViewerReply } from '../../shared/drawer/drawer';
import { failureText } from '../../shared/errors/failure';
import { dataOverlay } from './data-viewer';
import { docOverlay, sheetOverlay } from './doc-viewer';

// A file read for the viewer, shown by what it holds: markdown rendered, any other text highlighted
// (YAML and JSON foldable), an image as itself, and a binary or oversized file as a line saying so.
export function fileOverlay(
  name: string, file: string, reply: Exclude<ViewerReply, { refused: string }>, edit: (() => void) | null,
  openLink: (url: string) => void,
): void {
  if ('image' in reply) {
    const image = document.createElement('img');
    image.className = 'doc-viewer-image';
    image.src = reply.image;
    image.alt = name;
    return sheetOverlay(name, image, edit);
  }
  if ('unshown' in reply) {
    const line = document.createElement('p');
    line.className = 'data-viewer-failure';
    line.textContent = reply.unshown;
    return sheetOverlay(name, line, edit);
  }
  const language = fileLanguage(file);
  if (language === 'markdown') return docOverlay(name, reply.text, reply.images, edit, openLink);
  dataOverlay(name, reply.text, language, edit);
}

// A file link on the Claude screen in the viewer, read only, as a file of `folder`: main reads a file
// only inside the folder it is handed, so a worker's file opens as its worktree's and one outside every
// folder the screen knows is refused, with main's reason. The viewer opens it at its top: it has no way
// to scroll to `line` yet.
export function openInViewer(
  bridge: Pick<DashboardBridge, 'readForViewer' | 'openExternal'>, folder: string, file: string, _line: number | undefined,
  report: (message: string) => void,
): void {
  bridge.readForViewer(folder, file).then(
    (reply) => {
      if ('refused' in reply) return report(reply.refused);
      fileOverlay(file, file, reply, null, (url) => bridge.openExternal(url));
    },
    (error: unknown) => report(`Could not read ${file}: ${failureText(error)}`),
  );
}
