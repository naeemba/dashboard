import type { Channels } from '../app/channels';
import { findPaneFile, noSuchFile, type PaneFolders } from '../nvim/file-open';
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
  // `inEditor` is whether the window that asked wants it in nvim, and started it: else it is told where the
  // file or folder is, to open in VS Code or show itself. A window on another host has switches and
  // settings of its own, so main's are not asked.
  table.handle('file:open', async (_screen, slot: number, index: number, link: FileLink, inEditor: boolean) => {
    const folders = main.paneFolders(slot, index);
    const file = await findPaneFile(link.path, folders, main.home);
    if (file === undefined) {
      const folder = inEditor ? undefined : await findPaneFile(link.path, folders, main.home, 'folder');
      return folder === undefined ? { refused: noSuchFile(link.path) } : { view: folder, notFile: noSuchFile(link.path) };
    }
    if (!inEditor) return { view: file };
    return openFileInEditor(editorOf(slot), file, link.line, link.column);
  });
}
