import type { Channels } from '../app/channels';
import { isViewOn } from '../../shared/features/features';
import { findPaneFile, noSuchFile, type PaneFolders } from '../nvim/file-open';
import { pageFolder } from '../projects/page-folder';
import { isOpenableLink, type FileLink } from '../../shared/panes/links';
import { openFileInEditor, openPrompt, openScrollback, readPrompt, type EditorTarget } from '../nvim/nvim-remote';

// What a pane hands out of itself: a URL to the browser, its scrollback to nvim, a path it printed to
// nvim. Main-process wiring only, out of main.ts because main had reached its 600-line ceiling; every
// decision in these is in links.ts, nvim-remote.ts and file-open.ts. Main hands over what only it
// holds — the shell in force and where a pane's shell is.
export function registerPaneOpeners(table: Channels, main: {
  shellCommand(): string;
  // Where the page's editor listens (pane-shells.ts).
  editorSocket(slot: number): string;
  // The folder of the page's project, none on the manager's.
  projectPath(slot: number): string | undefined;
  paneFolders(slot: number, index: number): PaneFolders;
  // A web link, to the person's own browser.
  openLink(url: string): void;
  home: string;
  temporary: string;
}): void {
  const editorOf = (slot: number): EditorTarget => ({
    temporaryDirectory: main.temporary, shellCommand: main.shellCommand(), slot, socket: main.editorSocket(slot),
  });
  table.on('link:open', (_screen, url: string) => {
    if (isOpenableLink(url)) main.openLink(url);
  });
  // Ctrl+`: the focused pane's scrollback, written to a file and opened in the project's nvim. Every
  // decision in that is nvim-remote.ts; what is here is the channel and the temp folder it works in.
  table.handle('scrollback:open', (_screen, slot: number, index: number, text: string) => (
    openScrollback(editorOf(slot), index, text)
  ));
  // Ctrl+G on the Claude screen: the prompt box out to a file for nvim, and back once saved.
  table.handle('prompt:open', (_screen, slot: number, text: string) => (
    openPrompt(editorOf(slot), text)
  ));
  table.handle('prompt:read', (_screen, slot: number) => readPrompt(slot));
  // A path a pane printed, looked for where that pane's shell is standing now; file-open.ts says why.
  // With nvim turned off the window shows the file itself.
  table.handle('file:open', async (_screen, slot: number, index: number, link: FileLink) => {
    const file = await findPaneFile(link.path, main.paneFolders(slot, index), main.home);
    if (file === undefined) return { refused: noSuchFile(link.path) };
    const project = pageFolder(main, slot);
    if (typeof project === 'string' && !isViewOn('nvim', project)) return { view: file };
    return openFileInEditor(editorOf(slot), file, link.line, link.column);
  });
}
