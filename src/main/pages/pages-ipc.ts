import type { Channels } from '../app/channels';
import { bind, registerActions } from '../actions/action';
import { pageTick } from '../actions/page/tick';
import { PAGES_FOLDER, readPage, readPages, watchPages, writePage } from './pages-store';
import { failureLine } from '../command/failure-line';

// The manager's pages for the renderer: read them, tick an item (page.tick, as `page:tick`), and
// `pages:change` once the folder is written to, by the agent, an editor or a tick.
export function registerPages(table: Channels, sendToRenderer: (channel: string) => void, log: (line: string) => void): void {
  table.handle('pages:read', () => readPages(PAGES_FOLDER));
  registerActions(table, [bind(pageTick, {
    read: (file) => readPage(PAGES_FOLDER, file),
    write: (file, text) => writePage(PAGES_FOLDER, file, text),
  })]);
  try {
    watchPages(() => sendToRenderer('pages:change'));
  } catch (error: unknown) {
    log(`pages folder not watched, so a page written elsewhere is drawn again only on arrival: ${failureLine(error)}`);
  }
}
