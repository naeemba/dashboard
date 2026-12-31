import type { OpenProjects, Project } from '../../shared/app/bridge';
import { isProjectPage, openPanesOf } from '../../shared/manager/manager';
import { discardPanes, setScreenPanes, setTaskName, type Page } from './page';
import { terminalId } from '../../shared/panes/terminals';
import { paneLimits } from '../panes/pane-limits';
import { planUsage } from '../usage/plan-usage';
import { hostTracker, landingAfterMoves } from './page-reconcile';

// What the renderer hands over: its live list of pages, the tab it is on, and the few things that put
// a page on screen. Functions rather than values, since the list and the tab change between calls.
export type PageSyncPorts = {
  pages(): Page[];
  positionOfSlot(slot: number | null): number;
  projectPages(): Page[];
  activeIndex(): number;
  setPage(project: Project, slot: number, open: readonly number[]): void;
  // Makes a page's terminals the ones the list says it has open.
  syncPanes(page: Page, open: readonly number[]): void;
  // Puts a fresh, empty terminals view on a page that is not a project's, in place of the one it has.
  addTerminals(page: Page): void;
  landOn(index: number): void;
  // Moves the tab marker to a page that shifted, without arriving on it.
  follow(index: number): void;
  renderStatus(): void;
  // Back from another host: `rebuild` puts this machine's pages back bare, and the renderer runs it with
  // saving held off until it has put their views, focus and names back.
  comeHome(rebuild: () => void): void;
  onProjectsChange(listener: (open: OpenProjects) => void): void;
  onHostChange(listener: (host: string) => void): void;
};

export type PageSync = {
  applyProjects(open: OpenProjects): void;
  // Only what the manager's page has open, before the window has put its projects back.
  applyManager(open: OpenProjects): void;
  // Which host the pages on screen were built from; LOCAL_SCREEN for this machine's own.
  host(): string;
};

export function createPageSync(ports: PageSyncPorts): PageSync {
  const hosts = hostTracker();
  const { positionOfSlot, projectPages } = ports;

  // Drops what a project's page holds: its panes, its board and what the manager read of it.
  function discardPage(page: Page): void {
    discardPanes(page.slot);
    page.board?.close();
    page.browser?.close();
    for (const { manager } of ports.pages()) manager?.forgetBoard(page.project.path);
  }

  // Takes a project's page off the screen and out of the list, for a project main's list no longer
  // holds — closed here or on another screen.
  function removePage(slot: number): void {
    const page = ports.pages()[positionOfSlot(slot)];
    if (!page || !isProjectPage(page)) return;
    discardPage(page);
    page.element.remove();
    ports.pages().splice(positionOfSlot(slot), 1);
  }

  // The host's list of open projects, made true on this screen. Pages that already match are left
  // alone, which is what lets the push and the reply to our own open both carry the list.
  function applyProjects(open: OpenProjects): void {
    setScreenPanes(open.screens ?? [], open.agents ?? []);
    const pages = ports.pages();
    const standingSlot = pages[ports.activeIndex()]?.slot ?? null;
    const current = projectPages().map((page) => ({ slot: page.slot, project: page.project }));
    const { moves, home, replacing } = hosts.movesFor(current, open);
    const apply = (): void => {
      if (replacing) {
        planUsage.forget();
        paneLimits.hostChanged();
      }
      for (const move of moves) {
        if (move.kind === 'remove') removePage(move.slot);
        else {
          // A rebuild replaces the page where it stands, so the old one is only emptied, not taken out.
          if (move.kind === 'rebuild') discardPage(pages[positionOfSlot(move.slot)]);
          ports.setPage(move.project, move.slot, open.panes[move.slot] ?? []);
        }
      }
      // The manager is never removed or rebuilt as a project is, so on a host change its terminals are
      // emptied and drawn again here: otherwise its main keeps this machine's conversation while its
      // prompt goes to the host's, and its workers draw the host's output over this machine's. Its tabs
      // go too, since they were opened by this machine's panes, which are no longer the ones on screen.
      // The rebuilt Claude screen is a new one, never shown: on the page in front it is shown now, which
      // measures it and starts the host's session, as landing on it would.
      for (const page of replacing ? pages : []) {
        if (isProjectPage(page) || !page.views.terminals) continue;
        ports.addTerminals(page);
        page.browser?.reset();
        if (page === pages[ports.activeIndex()] && page.mode === 'terminals') page.chat?.shown();
      }
      // A worker opening or closing changes no page, only what is on one. Every page is asked, the
      // manager's too, since the list does not say which changed; one that already matches is left as it is.
      for (const page of pages) ports.syncPanes(page, openPanesOf(open, page.slot));
      // Every pane takes its name from the list, so a pane that has gone back to no task loses its name.
      for (const page of pages) for (const pane of page.panes) setTaskName(pane, open.names?.[terminalId(page.slot, pane.index)]);
      // An nvim already running is one the pane host kept through a restart. Marked started, so arriving
      // on the editor shows it, rather than startEditor asking main for a second nvim that pane.restart
      // refuses because this one runs.
      for (const page of pages) if (open.editors?.includes(page.slot)) page.editorStarted = true;
      const landing = landingAfterMoves(standingSlot, moves, positionOfSlot, ports.activeIndex(), pages.length);
      if (landing.takeFocus) ports.landOn(landing.position);
      else {
        // Removals ahead of the page shift it along; follow it without taking its focus, and keep the
        // pages this call built out of sight.
        pages.forEach((page, index) => { page.element.hidden = index !== landing.position; });
        ports.follow(landing.position);
      }
      ports.renderStatus();
    };
    if (home) ports.comeHome(apply);
    else apply();
  }
  function applyManager(open: OpenProjects): void {
    setScreenPanes(open.screens ?? [], open.agents ?? []);
    for (const page of ports.pages()) if (!isProjectPage(page)) ports.syncPanes(page, openPanesOf(open, page.slot));
  }
  ports.onProjectsChange(applyProjects);
  ports.onHostChange(hosts.change);

  return { applyProjects, applyManager, host: hosts.host };
}
