import type { DashboardBridge } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import { isViewOn } from '../../shared/features/features';
import { isProjectPage } from '../../shared/manager/manager';
import type { Page } from '../app/page';
import type { CodeDoor } from '../nvim/code-door';
import { quickOpen } from '../app/quick-open';
import { openInViewer } from './open-in-viewer';

// The ways a file is put on screen that no one view owns: Explorer, quick open and a Claude screen's file
// link all come here.
type FileDoorPorts = {
  bridge: DashboardBridge;
  code: CodeDoor;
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
  // A file opened: in VS Code when files go there and it can be (code-door.ts), else as showFile does.
  // `shown` runs once it is shown here, which takes the keyboard.
  viewFile(page: Page, path: string, line?: number, shown?: () => void): void;
  // A project's file in a tab of its Files view, the manager's, which has none, in the viewer over the
  // page, as every page's is with Files turned off.
  showFile(page: Page, path: string, line?: number): void;
  openCode: OpenCode;
  // The Files view's Alt+V: the file in front in VS Code, whatever Settings says, or the project's folder when no
  // file is open or it is gone.
  openFileInCode(project: string, path: string | undefined): void;
  // Ctrl+P: a project's files in the quick-open box, the ones git sees so node_modules never floods it,
  // and Enter opens one as viewFile does. The keyboard goes back to the page first.
  openQuickOpen(page: Page): void;
};

export function createFileDoors(ports: FileDoorPorts): FileDoors {
  function showFile(page: Page, path: string, line?: number): void {
    if (!page.files || !isViewOn('files', page.project.path)) return openInViewer(ports.bridge, path, ports.report, line);
    page.files.open(path, line);
    if (ports.inFront(page)) ports.showFiles();
  }
  function viewFile(page: Page, path: string, line?: number, shown?: () => void): void {
    const show = (): void => {
      showFile(page, path, line);
      shown?.();
    };
    if (!ports.code.wants(page.project.path)) return show();
    void ports.code.open(page.project.path, path, line).then((isOpened) => { if (!isOpened) show(); });
  }
  const codeFailed = (error: unknown): void => ports.report(`Could not open VS Code: ${failureText(error)}`);
  const openCode: OpenCode = (root, name, line) => {
    ports.bridge.openCode(root, name, line).then((reply) => { if (reply !== null) ports.report(reply.refused); }, codeFailed);
  };
  return {
    viewFile, showFile, openCode,
    openFileInCode(project, path) {
      if (path === undefined) return openCode(project, null, null);
      ports.bridge.openFileInCode(project, path, null).then((reply) => {
        if (reply === 'missing') return openCode(project, null, null);
        if (reply !== 'opened') ports.report(reply.refused);
      }, codeFailed);
    },
    openQuickOpen(page) {
      if (!isProjectPage(page)) return;
      void quickOpen(ports.bridge.listProjectFiles(page.project.path), (file) => viewFile(page, file.path))
        .then((open) => { ports.showPage(); open?.(); });
    },
  };
}
