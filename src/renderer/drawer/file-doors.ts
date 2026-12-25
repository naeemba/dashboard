import type { DashboardBridge } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { isProjectPage } from '../../shared/manager/manager';
import type { Page } from '../app/page';
import { quickOpen } from '../app/quick-open';
import type { LineComment } from './line-comments';
import { openInViewer } from './open-in-viewer';

// The ways a file is put on screen that no one view owns: Explorer, quick open and a Claude screen's file
// link all come here.
type FileDoorPorts = {
  bridge: DashboardBridge;
  inFront(page: Page): boolean;
  // The page in front on its Files view, the keyboard in it.
  showFiles(): void;
  // The keyboard back to the page in front.
  showPage(): void;
  report(message: string): void;
};

// A folder in VS Code, with the file `name` in it at its line when one is given.
export type OpenCode = (root: string, name: string | null, line: number | null) => void;

export type FileDoors = {
  // A project's file in a tab of its Files view, the manager's, which has none, in the viewer over the page.
  viewFile(page: Page, path: string, line?: number): void;
  // A file's changes on the branch checked out in `root`, in a tab of the project's Files view, opened on
  // `comment` when one is given.
  viewDiff(page: Page, root: string, name: string, comment?: LineComment): void;
  openCode: OpenCode;
  // Ctrl+P: a project's files in the quick-open box, the ones git sees so node_modules never floods it,
  // and Enter opens one in its Files view. The keyboard goes back to the page first.
  openQuickOpen(page: Page): void;
};

export function createFileDoors(ports: FileDoorPorts): FileDoors {
  function viewFile(page: Page, path: string, line?: number): void {
    if (!page.files) return openInViewer(ports.bridge, path, ports.report, line);
    page.files.open(path, line);
    if (ports.inFront(page)) ports.showFiles();
  }
  return {
    viewFile,
    viewDiff(page, root, name, comment) {
      page.files?.openDiff(root, name, comment);
      if (ports.inFront(page)) ports.showFiles();
    },
    openCode(root, name, line) {
      ports.bridge.openCode(root, name, line).then(
        (reply) => { if (reply !== null) ports.report(reply.refused); },
        (error: unknown) => ports.report(`Could not open VS Code: ${failureText(error)}`),
      );
    },
    openQuickOpen(page) {
      if (!isProjectPage(page)) return;
      void quickOpen(ports.bridge.listProjectFiles(page.project.path), (file) => viewFile(page, file.path))
        .then((open) => { ports.showPage(); open?.(); });
    },
  };
}
