import type { Session } from '../../shared/app/bridge';
import { keepOpen } from '../../shared/panes/pane-arrangement';
import { MAIN_INDEX } from '../../shared/panes/terminals';
import { drawArrangement } from '../panes/pane-arrangement-view';
import { fitPanes } from '../panes/pane';
import { canCollapseMain, setMainCollapsed } from './page-keyboard';
import { setTypedName, showMode, typedNames, type Page } from './page';

// Out of renderer.ts, which is at its 600-line ceiling: what the saved layout is written from, and the
// restore's last step.

// The layout as it is saved, from the project pages and the page in front.
export function sessionOf(projectPages: readonly Page[], active: Page): Session {
  // A project whose folder went away is not written back. It stays on screen for this run — nothing
  // closes a page — but the next launch starts without it, instead of reopening the same dead tab and
  // saving it again forever. The project list already works this way: a missing project is neither
  // offered by Ctrl+S nor remembered as a recent.
  // The manager goes with it: it has no folder to name, and a page with no path is one parseSession
  // throws away on the way back in, which would shift activeIndex past the project it points at.
  const live = projectPages.filter((page) => !page.project.missing);
  return {
    // Counted in the filtered list: a dead page sitting before the active one would otherwise shift it,
    // and the active page may itself be the dead one, which lands on the first survivor.
    activeIndex: Math.max(0, live.indexOf(active)),
    pages: live.map((page) => ({
      path: page.project.path,
      mode: page.mode,
      focused: page.focused,
      side: page.side,
      isMainCollapsed: page.isMainCollapsed,
      // The terminals, which are every pane a name can be typed into; see namePane.
      names: typedNames(page),
      layout: page.layout,
      files: page.files?.state(),
    })),
  };
}
// Each open project's view, focused pane and typed names, as the session has them. By path, not
// position: an entry that failed to open has no page, so the two lists no longer line up and index 3
// would hand project 4's view to project 5.
export function applyLayout(pages: readonly Page[], session: Session): void {
  for (const entry of session.pages) {
    const page = pages.find((candidate) => candidate.project.path === entry.path);
    // A folder that went away while the app was closed comes back as the same dead page it would have
    // become had it gone away mid-run. There is no view on it to restore.
    if (!page || page.project.missing) continue;
    showMode(page, entry.mode);
    if (entry.files) page.files?.restore(entry.files);
    // Main's when its worker did not come back: letters typed to a pane that is not there are lost.
    page.focused = page.panes.some((pane) => pane.index === entry.focused) ? entry.focused : MAIN_INDEX;
    page.side = entry.side;
    page.lastWorker = entry.focused;
    // Only the names you typed come back. A title dies with the program that set it, so a restored
    // pane says nothing until whatever starts in it speaks up.
    for (const pane of page.panes) setTypedName(pane, entry.names[pane.index] ?? pane.typedName);
    // Only the workers open now keep a place and a height: one that did not come back, such as a plain
    // shell gone with a reboot, would hand its height to the next pane given its number.
    page.layout = keepOpen(entry.layout, page.panes.map((pane) => pane.index));
    drawArrangement(page);
    // Not where no worker came back: main is all there is to show.
    if (entry.isMainCollapsed && canCollapseMain(page)) setMainCollapsed(page, true);
    fitPanes(page.panes);
  }
}
