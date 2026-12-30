import { icon } from '../app/icons';
import { viewerOverlay } from '../app/overlay';
import { openLinksOutside, renderMarkdown } from '../chat/chat-markdown';
import { dataKeysLine } from './data-folds';
import { splitFrontMatter } from './front-matter';

// Where a viewer is drawn: the sheet over the page, which Escape puts away, or a sheet that stays on the
// page, a tab of a project's Files view or a file of the changes panel (sheet-host.ts).
// `show` hands back the way to put it away.
export type ViewerHost = { closes: boolean; show: typeof viewerOverlay };
export const OVERLAY: ViewerHost = { closes: true, show: viewerOverlay };

// A doc read as markdown, full screen on the sheet the Claude screen opens an image on, drawn by the
// Claude screen's own renderer so tables, code and images read the way they do there. Its one row,
// Edit, leads it and is always the highlighted one: Enter or a click on it puts the viewer away and
// opens the file in the project's nvim or VS Code. The arrows and Page keys scroll the doc, Escape puts it away.
// A link opens in the browser, the way one on the Claude screen does. With no `edit` (a file
// over the page, or a Files tab with no editor to open it in) there is no row, and over the page Enter closes it as
// Escape does. `closed` hears it put away.
export function docOverlay(
  name: string, text: string, images: Record<string, string>, edit: (() => void) | null, openLink: (url: string) => void,
  closed?: () => void, host = OVERLAY,
): void {
  const body = document.createElement('div');
  body.className = 'chat-text doc-viewer-text';
  const { fields, body: written } = splitFrontMatter(text);
  body.innerHTML = fields + renderMarkdown(written, images);
  openLinksOutside(body, openLink);
  sheetOverlay(name, body, edit, closed, host);
}

// What the viewer shows with no keys of its own, on the same sheet under the same Edit row: an image,
// or the line saying why a file is not shown.
export function sheetOverlay(name: string, body: HTMLElement, edit: (() => void) | null, closed?: () => void, host = OVERLAY): void {
  const shown = document.createElement('div');
  if (edit === null) {
    shown.append(body);
    host.show('doc-viewer', shown, { closed });
    return;
  }
  const row = editRow(name, dataKeysLine(false, true, host.closes));
  shown.append(body);
  const editing = (): void => {
    close();
    edit();
  };
  const close = host.show('doc-viewer', shown, { enter: editing, closed, head: row });
  row.addEventListener('click', editing);
}

// The row at the top of a viewer that opens the doc in nvim or VS Code, with the viewer's keys beside it. Kept in
// sight while the doc scrolls under it.
export function editRow(name: string, keysLine: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'drawer-row highlighted doc-viewer-edit';
  const label = document.createElement('span');
  label.className = 'drawer-name';
  label.textContent = `Edit ${name}`;
  const keys = document.createElement('span');
  keys.className = 'drawer-detail';
  keys.textContent = keysLine;
  row.append(icon('editor'), label, keys);
  return row;
}

// The keys line alone where the Edit row would be, in a text or diff viewer with nothing to edit the
// file in.
export function keysRow(keysLine: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'doc-viewer-edit drawer-detail';
  row.textContent = keysLine;
  return row;
}
