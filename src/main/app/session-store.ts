import type { Channels } from './channels';
import { existsSync } from 'node:fs';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { withClaude, type PaneConversation } from '../workers/claude-resume';
import { resumeLedger, type SessionPlacement } from '../workers/resume-ledger';
import type { KeptValue } from '../records/state';
import { parseSession } from './session';
import type { Session } from '../../shared/app/bridge';
import { paneFromId, terminalId } from '../../shared/panes/terminals';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MANAGER_FOLDER } from '../manager/manager-terminals';

// The open projects and their layout, read from the records once at launch and written by main alone. The
// renderer sends the layout whenever it changes; main writes it with which Claude Code conversation each
// pane is running, which only main can see. Two writers of it would each wipe the other's half.
//
// Main-process wiring, out of main.ts because main had reached its 600-line ceiling. Every decision it
// makes is tested where it lives: what a pane is owed and what it counts as running is resume-ledger.ts's,
// what is saved of each pane is withClaude's in claude-resume.ts, and its shape is session.ts's.

type ClaudeSessions = {
  // The conversation a pane being spawned should resume, or null. Asked once per pane per launch: the
  // saved conversation is used up whether or not it resumes, so a project closed and opened again later in the run
  // starts empty like any project opened by hand.
  takeResume(projectPath: string, index: number, id: string): PaneConversation | null;
  // The panes of this project with a conversation still to resume; resume-ledger.ts says what for.
  owedResumes(projectPath: string): number[];
  // A taken conversation that resumes in another pane than the one it was taken for.
  moveResume(fromId: string, toId: string): void;
  // Where every live session is, from a sweep or from Quit.
  placed(placement: SessionPlacement): void;
  // Whether a page of any screen's layout puts the keyboard back on this pane: the one you are in, or
  // were last in on that page. A zoomed pane is always that one. Every manager pane counts: no layout
  // names the manager page's pane, so the one you are typing in there cannot be told from the rest.
  hasKeyboard(id: string): boolean;
  // A couch that left: its last layout no longer keeps a pane's keyboard.
  forgetScreen(screen: string): void;
  // Whether the saved layout named the project when this launch read it (pane.reap).
  launchedWith(projectPath: string): boolean;
};

// `dispatcherOf` is main's record of the panes holding its workers and whose main dispatched each, and
// `nameOf` what main called each, saved so a restart knows them again.
export function sessionStore(
  table: Channels, kept: KeptValue, slotOf: (projectPath: string) => number, dispatcherOf: (id: string) => string | undefined,
  nameOf: (id: string) => string | undefined,
): ClaudeSessions {
  const saved = parseSession(kept.read());
  // The manager's restore asks for its panes by the folder they run in.
  const ledger = resumeLedger([...saved.pages, { path: MANAGER_FOLDER, claude: saved.manager }], existsSync);
  let layout: Session | null = null;
  // Every screen's latest layout, the host window's and each couch's, for hasKeyboard alone.
  const screenLayouts = new Map<string, Session>();

  // Nothing until the renderer has sent a layout: the first sweep can run before it, and saving no pages
  // would bring a crash during startup back to an empty window.
  function write(): void {
    if (layout !== null) kept.write(withClaude(layout, slotOf, ledger.held(), dispatcherOf, nameOf));
  }

  // The layout the window last sent, once it has sent one. The window asks again when it comes back
  // from another host, and its pages are rebuilt bare then: what they had before the connect is here,
  // because nothing another screen sends replaces it.
  table.handle('session:read', () => layout ?? saved);
  table.on('session:write', (screen, next: Session) => {
    screenLayouts.set(screen, next);
    // A couch layout must not overwrite the desk's: what is saved is the host window's.
    if (screen !== LOCAL_SCREEN) return;
    layout = next;
    write();
  });

  return {
    takeResume: (projectPath, index, id) => ledger.take(projectPath, index, id, Date.now()),
    owedResumes: (projectPath) => ledger.owed(projectPath),
    launchedWith: (projectPath) => saved.pages.some((page) => page.path === projectPath),
    moveResume: (fromId, toId) => ledger.move(fromId, toId),
    placed(placement) {
      ledger.place(placement);
      write();
    },
    forgetScreen: (screen) => { screenLayouts.delete(screen); },
    hasKeyboard: (id) => paneFromId(id).slot === MANAGER_SLOT || [...screenLayouts.values()]
      .some(({ pages }) => pages.some((page) => terminalId(slotOf(page.path), page.focused) === id)),
  };
}
