import '@xterm/xterm/css/xterm.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
// The app's look, a file per area, in the order they cascade: a later file wins a tie.
import './app/app.css';
import './app/chrome.css';
import './board/board.css';
import './app/dialogs.css';
import './board/card-detail.css';
import './keys/which-key.css';
import './app/index.css';
import './ship/worktrees.css';
import './drawer/drawer.css';
import './drawer/diff-panel.css';
import './drawer/comment-chips.css';
import './panes/terminal-panel.css';
import './usage/usage.css';
import './manager/manager.css';
import { openHelp } from './keys/help';
import { paneReading } from './manager/pane-reading';
import { mainEntry, namedPanes, pageNeeds, pageTab } from './app/page-panes';
import { createNeedsNotice } from './app/needs-notice-view';
import { openWhatsNew, whatsNewAtLaunch } from './app/whats-new-view';
import { openUpdates, watchUpdates } from './app/update-view';
import { preloadFont } from './app/font-preload';
import { createAddPaneButton, createModeSwitch, createTabStrip, showsAddPane } from './app/chrome-bars';
import { createDrawer } from './drawer/drawer-view';
import { createDiffPanel } from './drawer/diff-panel';
import { createFileDoors } from './drawer/file-doors';
import type { KeyInput } from '../shared/keys/binding';
import { mapShortcut, pressesWalkedToButton, type Action } from './keys/shortcuts';
import { escapeDrag } from './app/pointer-drag';
import { failureText } from '../shared/errors/failure';
import { createStatusError } from './errors/status-error';
import { fileLinkOpener, showFileHints } from './nvim/file-hints';
import { type Mode } from '../shared/keys/modes';
import { openPicker } from './app/picker';
import { isRemoteHost, showPicker as runPicker, typedHostFolder } from './remote-host/connect-flow';
import { openWorktrees, type WorktreeDialog } from './ship/worktree-view';
import { TITLE_BAR_HEIGHT } from '../shared/app/theme';
import {
  EDITOR_INDEX, MAIN_INDEX, paneFromId, paneName, startsWhenShown, terminalId,
} from '../shared/panes/terminals';
import { terminalStatus, type StatusPage } from './app/status';
import type { LoadedSettings, WorktreeList, Project, Session, WorktreeEntry } from '../shared/app/bridge';
import { createPageSync } from './app/page-sync';
import { NO_USAGE, type UsageSnapshot } from '../shared/usage/usage';
import type { MemorySnapshot } from '../shared/processes/scope-memory';
import { bindingName, defaultSettings, type Settings } from '../shared/settings/settings';
import { openSettings } from './settings/settings-view';
import { publishAppearance } from './app/appearance';
import { paintColours, paintedSettings, tryLook } from './app/painted-theme';
import { zoomWindow } from './app/window-zoom';
import { switchFeatures } from './app/feature-pages';
import { OVERLAY_SELECTOR, confirmOverlay, sheetOpen, promptOverlay, tabFrameHasKeyboard } from './app/overlay';
import { waitingNames } from '../shared/panes/waiting';
import {
  isProjectPage, landingPosition, managerRows, movedPages, type ManagerPane, type ManagerRow,
} from '../shared/manager/manager';
import { createManagerPage } from './manager/manager-page';
import { createProjectCloser } from './app/close-project';
import { paneSends } from './panes/pane-sends';
import type { NewPane } from '../shared/panes/pane-kind';
import { paneScrollback, paneTail } from './panes/pane';
import { createPaneOutputWiring } from './panes/pane-output-wiring';
import { createBoardWiring } from './board/board-wiring';
import { createNotesWiring } from './notes/notes-wiring';
import {
  createPageBuilder, fitPage, focusTerminals, focusedChat, focusedPane, typedPane, openIndices, screenOf, showMode, showNotesPage, type Page, remeasureCells,
} from './app/page';
import { neighborPane, paneAtPosition, stepPane } from '../shared/panes/pane-layout';
import { closePane, runLayoutAction, runPaneAction, type PanePorts } from './panes/pane-actions';
import { applyLayout, sessionOf } from './app/apply-layout';
import { createWhichKeyTracking } from './keys/which-key-tracking';
import { sayHandover, type HandoverVoices } from './nvim/handover';
import { screenView } from './keys/screen-view';
import { leavingTerminals } from '../shared/manager/manager-sections';
import { actionByName } from '../shared/keys/actions';
import { reportBoardWrites } from './board/board-writes';
import { createJumps } from './panes/jumps';
import { createTerminalPanel } from './panes/terminal-panel';
import { returnsToWebPage } from './keys/web-page-keys';
import { namePane } from './panes/name-pane';
import { editFocusedBox } from './chat/chat-line-editing';
import { allWorkers } from './chat/chat-workers-view';
import { followJobs, showJobLog } from './chat/chat-job-view';
import { redrawJobCards } from './chat/chat-entries';

// Pane and terminal building left here for page.ts when this file reached the 600-line ceiling, which
// is the seam it had named for itself. What is left is plumbing: which page is in front, what the
// status bar says, what the session file holds, and where a key goes. The next feature that needs room
// splits again, and the seam then is the session: saveSession and restore, with the `restoring` flag
// they share with comeHome and focusMode (applyLayout has already gone, to app/apply-layout.ts).

// board-writes.ts says why the app's own board writes are reported.
const boardWrites = reportBoardWrites(window.dashboard);
const bridge = boardWrites.bridge;
const isMac = bridge.platform === 'darwin';
// Replaced by the real file in start(), before any pane is built. Held here rather than passed down
// because a settings change has to reach every pane on every page at once.
let settings: Settings = defaultSettings(isMac);
// What a dropped path is quoted for. Main decides it — pickShell weighs the settings file, SHELL_COMMAND,
// SHELL and the platform — and hands the answer back here at launch and again on every save, so this
// file never holds a second copy of that precedence to get out of step with.
let shellCommand = '';

document.documentElement.style.setProperty('--title-bar-height', `${TITLE_BAR_HEIGHT}px`);

// Published for the shipped theme immediately, at module load, before start() has awaited anything — a
// status bar reporting a failed start needs its colours already on the document, since nothing later
// is guaranteed to run.
publishAppearance(settings);

// Only macOS overlays traffic lights on the title row, so only there does the title indent for them.
document.documentElement.classList.toggle('mac', isMac);
const statusElement = document.getElementById('status') as HTMLElement;
// The open projects are tabs along the title row; the foot bar holds a project's views on the left and
// the focused pane on the right, so the two are never read as one list.
const tabStrip = createTabStrip((index) => showPage(index), (from, to) => moveProject(to, from));
const modeSwitch = createModeSwitch((mode) => setMode(mode));
const statusTerminal = document.createElement('span');
statusTerminal.className = 'terminal';
// The shipped settings stand in until start() reads the file; a banner waits for the real answer.
let settingsLoaded = false;
const statusError = createStatusError(bridge, () => settingsLoaded && settings.errors.notify);
const showError = statusError.show;
const showNotice = statusError.notice;
// One owner's two voices on the bar, for a hand-over to nvim (handover.ts).
const statusVoices = (owner: string): HandoverVoices => (
  { onNotice: (message) => showNotice(owner, message), onError: (message) => showError(owner, message) }
);
watchUpdates(bridge, (message, options) => showNotice('update', message, options), () => bindingName(settings, 'updates'));
statusElement.append(modeSwitch.element, statusError.element, statusTerminal);
// The job queue every Claude screen's job cards draw from (chat-job-view.ts).
followJobs(bridge, (message) => showError('jobs', message), redrawJobCards);

const addPaneButton = createAddPaneButton((kind) => addPane(pages[activeIndex], kind));
const needsNotice = createNeedsNotice({ soundOn: () => settings.notices.sound, goTo: goToPaneId, redraw: () => renderStatus(true) });
const pagesElement = document.getElementById('pages') as HTMLElement;
const pages: Page[] = [];
let activeIndex = 0;
const { viewFile, openCode, openQuickOpen } = createFileDoors({
  bridge, inFront: (page) => pages[activeIndex] === page, showFiles: () => setMode('files'), showPage: () => showPage(activeIndex),
  report: (message) => showError('file', message),
});
// Its button leads the title row, beside the tabs; the drawer's rail is always at the pages' left, and
// its panel pushes them further aside while open.
const drawer = createDrawer({
  bridge,
  page: () => (pages[activeIndex].project.missing ? null : pages[activeIndex]),
  binding: (name) => settings.keys[name] ?? null,
  settings: () => settings, keepSettings,
  viewFile, openCode, viewDiff: (page, root, name, comment) => diffPanel.show(page, root, name, comment),
  report: (message) => showError('drawer', message), notice: (message) => showNotice('drawer', message),
  resized: fitAllPages, openSettings: showSettings,
  closed: () => showPage(activeIndex),
  resumed: (page, index, open) => { if (open) applyProjects(open); if (pages[activeIndex] === page) { setMode('terminals'); focusTerminal(index); } },
});
document.getElementById('title')?.append(drawer.button, tabStrip.element, needsNotice.element, addPaneButton.element);
// A worker's changes, right of the terminals.
const diffPanel = createDiffPanel({
  bridge, page: () => pages[activeIndex], viewFile, openCode, showTerminals: () => setMode('terminals'), resized: fitAllPages,
  focusPage: () => focusMode(pages[activeIndex], false), focusPane: focusTerminal, sendComments: drawer.sendComments, copyComment: drawer.copyComment,
  edit: (page, path) => openFileLink(page, MAIN_INDEX, { path, start: 0, end: 0 }), ...statusVoices('changes'),
});
pagesElement.append(drawer.element, diffPanel.element);
const panel = createTerminalPanel({ page: () => pages[activeIndex], start: bridge.restart, focusPage: () => focusMode(pages[activeIndex], false) });
// Where Ctrl+O goes back to. Held as a slot, the one thing about a page that never changes:
// Ctrl+Shift+digit moves its position, and reopening a project rebuilds the page object itself.
let previousSlot: number | null = null;

function projectPages(): Page[] {
  return pages.filter(isProjectPage);
}

// Every worktree in flight, held here rather than on a board view: a card shipped from the manager's
// stack of boards lands in a project whose own board may never have been opened, and its pane would
// then sit in a worktree with the status bar calling it "terminal 2".
let worktrees: WorktreeEntry[] = [];
// The folder each pane's shell was started in, keyed by terminal id, which is what says whether a pane
// is in a worktree. Main's copy, never a second one kept here, and it rides along with the records
// because only main knows where a pane is. When a message carries it is `set`'s to say — see
// worktree-keeper.ts, where that is decided.
let paneDirectories: Record<string, string> = {};
// What each project and each pane has cost in tokens. Main sweeps Claude Code's logs and sends this
// every half minute; nothing here computes a figure, the way nothing here computes a worktree.
let usage: UsageSnapshot = NO_USAGE;
// The open worktree dialog, or null. Held so main's sweep can redraw it, the same way the board holds
// the open card dialog: it reads the records live, but nothing tells it one of them has gone.
let worktreeDialog: WorktreeDialog | null = null;
// Only the status bar and the manager's rows read these, and renderStatus draws both — so one call is
// the whole redraw, and on every other screen it is the status bar alone. It asks for the rows-only
// redraw, which writes the figures into the rows already on screen — refreshRows says why.
function applyUsage(next: UsageSnapshot): void {
  usage = next;
  renderStatus(true);
}
// What each pane's scopes hold, pushed by main's memory sweep every few seconds on Linux; drawn the same way.
let memory: MemorySnapshot = {};
function applyMemory(next: MemorySnapshot): void { memory = next; renderStatus(true); }

function applyWorktrees(list: WorktreeList): void {
  worktrees = list.entries;
  paneDirectories = list.paneDirectories;
  renderStatus();
  // The badges too, not only the status bar: a card whose worktree has gone would otherwise still read
  // `shipped · <branch> · terminal 3` until you left the board and came back. The page in front is the
  // only one that needs it — arriving at any other re-opens its board, and on the manager this one call
  // is every project's board at once, since the stack of them is that page's board.
  pages[activeIndex].board?.redraw();
  // And the worktree dialog, if it is the thing on screen: it lists the records themselves, so a row
  // whose folder has gone has to leave the list under you rather than wait to be pressed.
  worktreeDialog?.redraw();
}

// Everything status.ts needs to say what the right-hand span says about this page, read off the module
// state it cannot reach on its own.
function statusPage(page: Page): StatusPage {
  return {
    mode: page.mode,
    focused: page.focused,
    // Main counted, so the bar names it on a project with no workers yet, as it does beside them.
    paneCount: openIndices(page).length,
    boardLabel: page.board?.statusLabel() ?? '', browserLabel: page.browser?.statusLabel() ?? '', filesLabel: page.files?.statusLabel() ?? '',
    hasProjects: projectPages().length > 0,
    managerStatusLabel: page.manager?.statusLabel() ?? '',
    pickerBinding: bindingName(settings, 'project-picker'),
    pickerDescription: actionByName('project-picker')?.description ?? '',
    worktrees,
    focusedDirectory: paneDirectories[terminalId(page.slot, page.focused)] ?? '',
    focusedName: paneName(focusedPane(page) ?? {}),
    editorName: paneName(page.editor ?? {}),
    focusedTokens: usage.panes[terminalId(page.slot, page.focused)] ?? 0,
    focusedMemory: memory[terminalId(page.slot, page.focused)],
  };
}

// Every open project as the manager lists it. Asked by its redraws and by the key that goes to the
// next thing waiting, which works from any page.
function currentManagerRows(): ManagerRow[] {
  return managerRows(projectPages().map((entry) => ({
    project: entry.project,
    slot: entry.slot,
    panes: [...mainEntry(entry), ...namedPanes(entry).map((pane): ManagerPane => ({
      ...pane,
      ...paneReading(pane.screen, { lastPrintedAt: pane.lastPrintedAt, tail: () => paneTail(pane.terminal) }),
    }))],
  })), usage, worktrees, memory, allWorkers(bridge));
}

// The manager page is pushed before the first call, so there is always a page to draw.
// `rowsOnly` is the redraw asked for by the timer below and by a token sweep, which has nothing to
// change on the manager but the handful of fields refreshRows writes. Everything else here runs either
// way, so the status bar still reads the age off the selection and the tab strip is still the one this
// function has always drawn.
function renderStatus(rowsOnly = false): void {
  const page = pages[activeIndex];
  // Before the status bar reads its label off the selection. The rows are the pages themselves, so a
  // bell, an exit or a project opening all reach the manager through the redraw they already cause —
  // and only while you are looking at it, since arriving redraws too and typing a card title on a
  // board should not rebuild a list nobody can see.
  if (page.mode === 'manager') {
    const rows = currentManagerRows();
    if (rowsOnly) page.manager?.refreshRows(rows);
    else page.manager?.render(rows);
  }
  // A page's live blocks are filled on every draw; one with nothing new on it changes nothing on screen.
  if (page.mode === 'pages') page.pages?.draw();
  // The open project is marked the way a tab strip marks one, and a project with a pane ringing its
  // bell is marked again so you can see it from another page.
  tabStrip.render(pages.map((entry, index) => pageTab(entry, index === activeIndex)));
  needsNotice.render(projectPages().flatMap(pageNeeds));
  modeSwitch.render(page.mode, page.manager === null && !page.project.missing, page.project.path);
  addPaneButton.render(showsAddPane(page.mode, page.workers !== null));
  drawer.render();
  diffPanel.render();
  statusTerminal.textContent = terminalStatus(statusPage(page), waitingNames([...mainEntry(page), ...namedPanes(page)]));
  saveSession();
}

// Hung off renderStatus because the two answer the same question: everything that changes which project
// is in front, which view it shows, or which pane has the keyboard already redraws the status bar.
// True until restore() has put every project back, so the partial layouts it passes through on the
// way are never the one on disk.
let restoring = true;
let lastSaved = '';
function saveSession(): void {
  // A restore opens the projects one at a time, and each one redraws. Saving those would leave the file
  // holding two of your five projects for the whole of startup, so an app killed while it was still
  // opening them would come back next time with the three missing for good.
  if (restoring) return;
  const session = sessionOf(projectPages(), pages[activeIndex]);
  // Typing a card title redraws the status bar on every keystroke and changes nothing here.
  const encoded = JSON.stringify(session);
  if (encoded === lastSaved) return;
  lastSaved = encoded;
  bridge.saveSession(session);
}

function applySettings(loaded: LoadedSettings): void {
  settings = loaded.settings;
  shellCommand = loaded.shellCommand;
  takeFeatures(loaded.projectFeatures);
}

// A sheet over the page keeps the keyboard, and gives it to the page when it closes. That is no arrival,
// so the Claude screen put in front is told here that it is shown.
function takeFeatures(projectFeatures?: LoadedSettings['projectFeatures']): void {
  if (!switchFeatures(settings.features, projectFeatures, pages, pages[activeIndex])) return;
  return sheetOpen() ? pages[activeIndex].chat?.shown() : focusMode(pages[activeIndex], true);
}

function applyAppearance(): void {
  paintColours(settings);
  // Set at 1 too: Chromium keeps a zoom per origin, and a file that drops the line has to undo it.
  bridge.setZoom(settings.zoom);
  // The cell size changes with the font, so every pane has to be measured again or the grid keeps the
  // old one and the last row is cut off.
  fitAllPages();
}

// The terminal with this number, or the one the page last had when there is none — a worker the key
// counted to that is not open, or one that closed while you were away.
function focusTerminal(index: number | undefined): void {
  const page = pages[activeIndex];
  if (index !== undefined && openIndices(page).includes(index)) page.focused = index;
  focusTerminals(page);
  renderStatus();
}

function setMode(mode: Mode): void {
  const page = pages[activeIndex];
  // A page only switches to a view it has. A dead project has none, and the manager has only the
  // views it was built with, so the keys for a view that was never built do nothing rather than
  // leaving the status bar naming a view that is not on screen.
  if (!page.views[mode]) return;
  showMode(page, mode);
  focusMode(page, true);
  whichKey.refresh();
}

// The manager's strip, a tab or a page along. At an end it stays, only taking the keyboard back.
function moveSection(page: Page, direction: 'previous' | 'next'): void {
  const mode = page.pages?.sectionMove(page.mode, direction);
  return mode ? setMode(mode) : focusMode(page, false);
}

// nvim, running by the time this returns — started if it has never run, started again if it was quit.
// The question and the answer together on purpose: with the condition left to the callers, the second
// one wrote its own and got a different one, and the third would have copied whichever it read first.
// What that looks like: quit nvim, press the scrollback key, and it waits fifteen seconds for a socket
// nothing is going to create before telling you nvim did not start.
function startEditor(page: Page): void {
  if (!page.editor) return;
  if (!startsWhenShown({ started: page.editorStarted, exited: page.editor.exited })) return;
  page.editorStarted = true;
  // The pane is cleared when main says the new nvim has started (page.ts's restartPane).
  bridge.restart(terminalId(page.slot, EDITOR_INDEX));
}

// `entering` is true for a genuine arrival at the page's current mode — switching modes, or switching to
// a different page — and false for merely reclaiming the keyboard, such as the picker closing on the
// page you never left. Only a genuine arrival may start nvim or re-read the board: re-opening the board
// on every refocus would throw away its undo step each time, since board.open() resets it.
function focusMode(page: Page, entering: boolean): void {
  // Going anywhere puts the terminal panel away: left up, it would cover what you asked for.
  if (entering) panel.hide();
  if (entering) diffPanel.letGo();
  if (page.mode === 'manager') page.views.manager?.focus();
  if (page.mode === 'log' && page.log) {
    if (entering) void page.log.open();
    else page.log.focus();
  }
  if (page.mode === 'queues' || page.mode === 'feedback' || page.mode === 'pages' || page.mode === 'more') page[page.mode]?.focus(entering);
  if (page.mode === 'terminals') {
    // Main's session starts the first time its Claude screen is shown, as nvim does below. Not while
    // a restore lands on each page in turn: only the page it ends on is shown.
    if (entering && !restoring) page.chat?.shown();
    return focusTerminal(page.focused);
  }
  if (page.mode === 'nvim' && page.editor) {
    // Started the first time you ask for it, through the same path a dead pane restarts by. Quit
    // nvim and the pane says so and waits for Enter, exactly like a shell that has exited.
    if (entering) startEditor(page);
    page.editor.terminal.focus();
  }
  if (page.mode === 'notes') focusNotes(page, entering);
  if (page.mode === 'browser') page.browser?.focus();
  if (page.mode === 'files') page.files?.focus();
  if (page.mode === 'board' && page.board) {
    // open() never rejects — a failed read reports itself through onError and still renders — so no
    // report() wrapper is needed here.
    if (entering) void page.board.open();
    else page.board.element.focus();
  }
  renderStatus();
}

// The page of the notes that is showing, whichever of the two that is. Re-read on arrival, like the board:
// the file may have been edited in a pane, or by the agent working in a project's worktree, since you were
// last here. open() takes the keyboard itself.
function focusNotes(page: Page, entering: boolean): void {
  const showing = page.inkShowing ? page.ink : page.notes;
  if (!showing) return;
  if (entering) void showing.open();
  else showing.element.focus();
}

// The notes' toggle key: the other page, read as if you had just arrived at it, since that is what it is.
function toggleNotesPage(page: Page): void {
  if (page.mode !== 'notes' || !page.ink) return;
  showNotesPage(page, !page.inkShowing);
  focusNotes(page, true);
  renderStatus();
}

function positionOfSlot(slot: number | null): number {
  return pages.findIndex((page) => page.slot === slot);
}

// Hidden pages keep their layout (visibility, not display), so every pane can be fit.
function fitAllPages(): void {
  for (const page of pages) fitPage(page);
}

// `arriving` forces the landing to count as a genuine arrival even when the page is already the active
// one. Two callers pass it. The restore needs it: it lands on a page nobody has visited yet this run,
// so nvim has to start and the board has to be read, exactly as if you had just switched to it. A
// notification click passes it as insurance — the pane had to be running to ring, so nothing it would
// start is not started already — and keeps the two landings on one path rather than two.
function showPage(index: number, arriving = false): void {
  const next = (index + pages.length) % pages.length;
  // Landing back on the page you are already on — Escape closing the picker, a folder dialog cancelled —
  // only needs its keyboard focus back, not a fresh arrival at its mode; the terminal panel, if it had it.
  if (next === activeIndex) return !arriving && (panel.takeBack() || diffPanel.takeBack()) ? undefined : focusMode(pages[activeIndex], arriving);
  previousSlot = pages[activeIndex].slot;
  landOn(next);
}

// Put this page on screen and every other one away, then give it the keyboard. Split out of showPage
// for the one caller that cannot go through it: a close takes the page you are standing on out of the
// list, so there is no page to come from and no previous tab to remember — the tab that took its place
// simply has to appear.
function landOn(index: number): void {
  activeIndex = index;
  pages.forEach((page, pageIndex) => {
    page.element.hidden = pageIndex !== activeIndex;
  });
  focusMode(pages[activeIndex], true);
  whichKey.refresh();
}

// The one page builder, handed the few things a pane needs from this file. Every one that can change
// while the app runs is a function rather than a value — the settings and the shell do — so a pane built
// an hour ago draws what is in force now. The bridge is the exception: it is the same object for the
// life of the window.
const builder = createPageBuilder({
  bridge,
  settings: () => paintedSettings(settings),
  shellCommand: () => shellCommand,
  onChanged: () => renderStatus(),
  onError: showError,
  onNotice: showNotice,
  managerInFront: () => pages[activeIndex].mode === 'manager',
  worktrees: () => worktrees,
  openFile: (page, index, link) => openFileLink(page, index, link),
  showEditor: (page) => showEditor(page),
  viewFile, openCode, toggleChanges: (page, index) => diffPanel.toggleBeside(page, index),
  closePane: (page, index) => closePane(page, index, panePorts), sendComments: drawer.sendComments,
  goToPane: (id) => goToPaneId(id),
  panelElement: panel.element,
});

// The new-pane keys and their button in the title row: a shell, a Claude screen or an agent. Main opens it and
// answers with the list that has it on, the way an open does, so the pane is on this page before it is
// given the keyboard.
function addPane(page: Page, kind: NewPane): void {
  void openWorker(page.slot, kind).then((index) => {
    if (index !== null && pages[activeIndex] === page) focusTerminal(index);
  }, (error: unknown) => showError('pane', `No new pane: ${failureText(error)}`));
}

const panePorts: PanePorts = { closePane: (slot, index) => bridge.closePane(slot, index), onError: showError, onChanged: () => renderStatus() };

// Builds the page for a slot, replacing whatever is there — a missing project's dead page becomes a
// live one once the folder exists. A replacement keeps the old page's position in the list.
function setPage(project: Project, slot: number, open: readonly number[]): void {
  const page = builder.build(project, slot, open);
  const existing = positionOfSlot(slot);
  if (existing === -1) {
    pagesElement.append(page.element);
    pages.push(page);
  } else {
    pages[existing].element.replaceWith(page.element);
    pages[existing] = page;
  }
  // The fit belongs to putting the page on screen, not to the callers. A pane can only be measured once
  // it is in the document, and main has already spawned this page's shells at whatever size it last
  // heard — so until this runs, every one of them is drawing at a width nobody chose.
  fitPage(page);
}

const { applyProjects, host } = createPageSync({
  pages: () => pages, positionOfSlot, projectPages, activeIndex: () => activeIndex, follow: (index) => { activeIndex = index; },
  setPage, syncPanes: builder.syncPanes, addTerminals: (page) => panel.redrawn(() => builder.addTerminals(page)), landOn, renderStatus, onProjectsChange: bridge.onProjectsChange, onHostChange: bridge.onHostChange,
  // While away every save went to the host, which keeps only its own window's, so main still holds this
  // machine's layout from before the connect. Saving is held until it is back on the pages: the bare
  // rebuild saved straight away would write every view, focus and name off to disk for good.
  comeHome(rebuild) {
    restoring = true;
    rebuild();
    void bridge.getSession().then((session) => applyLayout(pages, session), () => undefined).finally(() => {
      restoring = false;
      landOn(activeIndex);
      renderStatus();
    });
  },
});

// Closing a project: project.close in main refuses; close-project.ts relays it and asks the question.
const closeProject = createProjectCloser({
  closeProject: (request) => bridge.closeProject(request),
  pages: () => pages, activeIndex: () => activeIndex,
  positionOfSlot, namedPanes, showNotice, showPage,
  confirm: confirmOverlay,
});

// Moves a project to a position: the one on screen by its key, any tab by dragging it. Slots and shells
// are untouched; only the order you cycle and jump through changes, and the page you are on stays the
// one you are on. Where it may land, and whether the page may move at all, are manager.ts's to answer.
function moveProject(index: number, from = activeIndex): void {
  if (index >= pages.length || !isProjectPage(pages[from])) return;
  const moved = movedPages(pages, from, index, activeIndex);
  pages.splice(0, pages.length, ...moved.pages);
  activeIndex = moved.activeIndex;
  renderStatus();
}

// Main owns the decision and answers with the whole list, which applyProjects makes true here. A null
// path asks main for the folder dialog.
async function openProject(requested: string | null): Promise<void> {
  // Connected, "a new project" is a path typed for the host; the folder dialog would show this disk.
  const remote = requested === null && isRemoteHost(host());
  const projectPath = remote ? await typedHostFolder(host(), promptOverlay) : requested;
  if (remote && projectPath === null) return showPage(activeIndex);
  const opened = await bridge.openProject(projectPath);
  if (!opened) return showPage(activeIndex);
  if ('refused' in opened) {
    showNotice('project', opened.refused);
    return showPage(activeIndex);
  }
  showNotice('project', '');
  applyProjects(opened.open);
  const position = positionOfSlot(opened.index);
  if (position !== -1) showPage(position);
}

const showPicker = () => runPicker({
  bridge, projectPages, openProject, host, showNotice, pick: openPicker, prompt: promptOverlay,
  settings: () => settings, setSettings: (next) => { settings = next; }, restore: () => showPage(activeIndex),
});
bridge.onHostReport((text) => showNotice('host', text));
bridge.onPaneReleased((text) => showNotice('pane', text, { logged: true }));
bridge.onStatusNotice((owner, text, stays) => showNotice(owner, text, { stays }));

// Ctrl+`: the pane you are looking at, as a file in the project's nvim.
//
// Main is asked before the mode is switched, and the order matters on a cold editor: the switch is what
// starts nvim, and main is already waiting on the socket by the time it does, so the file is handed over
// the moment nvim is listening rather than a round trip later. On a warm editor it is the same tick
// either way.
function openScrollback(page: Page): void {
  const pane = focusedPane(page);
  if (!pane) return;
  const sending = bridge.openScrollback(page.slot, page.focused, paneScrollback(pane.terminal));
  setMode('nvim');
  sending.then(
    (answer) => sayHandover(answer, statusVoices('scrollback')),
    (error: unknown) => showError('scrollback', `Could not open the scrollback: ${failureText(error)}`),
  );
}

// A file path in a pane, by click or by the hint key; file-link-open.ts holds the order of it.
const showEditor = (page: Page): void => { if (pages[activeIndex] === page) setMode('nvim'); };
const openFileLink = fileLinkOpener(bridge, { startEditor, showEditor, ...statusVoices('file') });

function report(task: Promise<void>): void {
  task.then(
    // Clears its own message and no one else's: a project that opens says nothing about a board that
    // could not be written.
    () => showError('project', ''),
    (error: unknown) => showError('project', `Failed to open project: ${failureText(error)}`),
  );
}

// The keys for the screen in front of you. With no project open that screen is the manager, which is
// a page like any other and has its own section in the dialog.
function showHelp(): void {
  const page = pages[activeIndex];
  openHelp(screenOf(page, settings.keys), isMac).then(() => showPage(activeIndex));
}

// Taken at once and saved: the settings screen's way, and the zoom keys' (keys-decision-5). Null once
// saved, else the refusal.
async function keepSettings(next: Settings): Promise<string | null> {
  settings = next;
  takeFeatures();
  applyAppearance();
  const shell = await bridge.saveSettings(next);
  if (typeof shell !== 'string') return shell.refused;
  shellCommand = shell;
  return null;
}

function showSettings(): void {
  openSettings(() => settings, bridge.platform, keepSettings, (look) => tryLook(look, settings, fitAllPages)).then(() => {
    showPage(activeIndex);
    // A rebinding changes the picker key the status bar names, which landing back on the page you
    // never left does not redraw.
    renderStatus();
  });
}

function apply(action: Action): void {
  if (action.kind === 'project-picker') return report(showPicker());
  if (action.kind === 'help') return showHelp();
  if (action.kind === 'settings') return showSettings();
  if (action.kind === 'whats-new') return void openWhatsNew(bridge).then(() => showPage(activeIndex));
  // Another owner than the download's line (watchUpdates), whose next figure would replace the error.
  if (action.kind === 'updates') return void openUpdates(bridge, (message) => showError('update-dialog', message)).then(() => showPage(activeIndex));
  if (action.kind === 'project-drawer') return drawer.toggle(action.tool);
  if (action.kind === 'panel-toggle') return panel.toggle();
  if (action.kind === 'panel-resize') return panel.resize(action.step);
  if (action.kind === 'diff') return diffPanel.run(action.command);
  if (action.kind === 'quick-open') return openQuickOpen(pages[activeIndex]);
  if (action.kind === 'window-zoom') return zoomWindow(action.direction, { settings: () => settings, keepSettings, onNotice: showNotice, onError: showError });
  if (action.kind === 'needs-you-next') return needsNotice.goToAsking() ? undefined : showNotice('manager', pages[0].manager?.goToNextNeed(currentManagerRows()) ?? '');
  if (action.kind === 'worktrees') {
    worktreeDialog = openWorktrees(bridge, () => worktrees, jumpToWorktree);
    return void worktreeDialog.closed.then(() => {
      worktreeDialog = null;
      // The same reclaim every other dialog does, and it is what keeps the keyboard on a pane Enter
      // landed on: goToPane has already moved activeIndex, so this focuses where you were sent. A
      // removal made in the dialog has already reached the boards on its own.
      showPage(activeIndex);
    });
  }
  const page = pages[activeIndex];
  // The one key aimed at the page rather than at a row: on a project it closes the project you are on.
  // The manager is not a project and has nothing of its own to close, so there it falls through to its
  // list, where the highlight says which project is meant. Its other screens have no
  // highlight naming one project, so the key does nothing on them and Ctrl+H still lists it;
  // keys-decision-2 says why.
  if (action.kind === 'project-close' && isProjectPage(page)) return void closeProject(page.slot);
  switch (action.kind) {
    case 'project-last': {
      const position = positionOfSlot(previousSlot);
      return position === -1 ? undefined : showPage(position);
    }
    case 'project-next': return showPage(activeIndex + 1);
    case 'project-previous': return showPage(activeIndex - 1);
    case 'project-jump':
      if (action.index < pages.length) showPage(action.index);
      return;
    case 'project-move': return moveProject(action.index);
    case 'mode-set': return setMode(action.mode);
    case 'terminal-focus': return focusTerminal(paneAtPosition(openIndices(page), action.index));
    case 'terminal-next': return focusTerminal(stepPane(openIndices(page), page.focused, 1));
    case 'terminal-previous': return focusTerminal(stepPane(openIndices(page), page.focused, -1));
    case 'terminal-move': {
      const to = neighborPane(openIndices(page), page.focused, action.direction);
      if (action.direction === 'right' && to === page.focused && diffPanel.enter()) return;
      // Only the manager has a strip to step along.
      const leaving = isProjectPage(page) ? null : leavingTerminals(action.direction, to !== page.focused);
      return leaving === null ? focusTerminal(to) : moveSection(page, leaving);
    }
    case 'terminal-add': return addPane(page, action.pane);
    case 'terminal-scrollback': return openScrollback(page);
    case 'terminal-name': return namePane(page, () => showPage(activeIndex));
    case 'terminal-file-hints': return showNotice('file', showFileHints(page, openFileLink));
    // Straight to the focused shell: onData already routes it to the pty.
    case 'terminal-input': return typedPane(page)?.terminal.input(action.data);
    case 'terminal-zoom':
    case 'terminal-close':
    case 'terminal-fold':
    case 'terminal-copy':
    case 'terminal-paste': return runPaneAction(page, action.kind, panePorts);
    case 'terminal-resize':
    case 'terminal-reorder': return runLayoutAction(page, action, panePorts);
    case 'section-move': return moveSection(page, action.direction);
    case 'markets-refresh': return page.markets?.refresh();
    case 'markets-expand': return page.markets?.toggle();
    case 'chat': return focusedChat(page)?.runCommand(action.command);
    case 'notes-ink-toggle': return toggleNotesPage(page);
    case 'ink': return page.ink?.command(action.command);
    case 'chat-edit': return editFocusedBox(focusedChat(page)?.element, action.edit);
    case 'browser': return page.browser?.runCommand(action.command);
    case 'files': return page.files?.run(action.command);
    // Whatever is left belongs to the screen you are on, which its mode names. Reached from here
    // rather than from each view's own listener, so one lookup decides every key on every screen —
    // and a fifth screen costs nothing but its mode.
    default: return page[screenView(page.mode)]?.runAction(action);
  }
}

// The which-key strip, built here so it lands in the document where it always has. which-key-tracking.ts
// keeps what it is showing.
const whichKey = createWhichKeyTracking(() => screenOf(pages[activeIndex], settings.keys), isMac);

// A modifier let go of behind the app's back — Cmd+Tab away with Ctrl down — never reaches the keyup
// listener, so the panel would sit there over a window nobody is typing into.
window.addEventListener('blur', whichKey.hide);
window.addEventListener('keyup', whichKey.track, true);

// Capture phase runs before xterm's own key handler, so the shell never sees these keys.
window.addEventListener('keydown', (event) => {
  whichKey.track(event);
  // A drag held now, a pane's edge or the drawer's, takes Escape ahead of every screen (pointer-drag.ts).
  if (escapeDrag(event)) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  // A dialog that is up owns the keyboard; overlay.ts says what counts as one. xterm's textarea is
  // inside none of them, so a pane keeps its shortcuts.
  if (event.target instanceof Element && event.target.closest(OVERLAY_SELECTOR)) return;
  const walkedToButton = event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible');
  if (pressesWalkedToButton(event, walkedToButton)) return;
  if (pressKey(event) === null) return;
  event.preventDefault();
  event.stopPropagation();
}, true);

// What a key does on the screen in front, whether the window had it or a web page did (browser-keys.ts).
function pressKey(input: KeyInput): Action | null {
  const action = mapShortcut(input, screenOf(pages[activeIndex], settings.keys));
  if (action) apply(action);
  return action;
}
// Main gave the window the keyboard to send the key here. One that leaves you where you were
// gives it back to the web page it was pressed in (web-page-keys.ts).
bridge.onBrowserKey((input) => {
  // The keyboard was the web page's: what this window last had it in is not where it goes back to.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  const { slot, mode } = pages[activeIndex];
  const action = pressKey(input);
  if (action && returnsToWebPage(action, { slot, mode }, pages[activeIndex], sheetOpen())) pages[activeIndex].browser?.focus();
});
// A Files tab key pressed in a PDF's frame, which keeps its keys from this page (app-window.ts).
bridge.onViewerKey((input) => { if (tabFrameHasKeyboard()) pressKey(input); });

// Both halves of a drop have to be cancelled here, and cancelling them at the window covers every pane
// too, since the events bubble. Without it a file dropped on the page navigates the window to it,
// replacing the whole dashboard with the file's contents, and no pane ever gets a drop at all.
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => event.preventDefault());

window.addEventListener('resize', fitAllPages);

// Clicking the banner, or a pane link on the Claude screen, lands you on the pane. The page has to be
// put on the right view and told which pane is focused before it is shown, because showPage lands on
// whatever the page was already showing. A slot with no page any more — the project was closed while
// the banner sat there — is nowhere to go.
function goToPaneId(paneId: string): void {
  // A dialog owns the keyboard while it is up. Move the page out from under one and the sheet stays
  // drawn with the keystrokes going to a shell behind it.
  if (document.querySelector(OVERLAY_SELECTOR)) return;
  const { slot, index } = paneFromId(paneId);
  goToPane(slot, index);
}
bridge.onNotificationClick(goToPaneId);

// The board, notes and handwriting written elsewhere; board-wiring.ts and notes-wiring.ts.
const activePage = (): Page => pages[activeIndex];
createBoardWiring({ bridge, activePage });
createNotesWiring({ bridge, activePage });

// jumps.ts says where each of these lands.
const { goToPane, jumpToWorktree, jumpToNeed, jumpToCard } = createJumps({ pages: () => pages, showPage, showPanel: panel.show, openExternal: (url) => bridge.openExternal(url), openJobLog: (id, log) => showJobLog(bridge, id, log, statusVoices('job-log')) });

// A worker opened, and the manager's answers into a pane; pane-sends.ts.
const { answerPane, openWorker } = paneSends({
  projectPages, addPane: bridge.addPane, applyProjects, renderStatus,
});

// A pane's output, its exit and whether it is still working; pane-output-wiring.ts.
createPaneOutputWiring({ bridge, renderStatus });

// The manager's pane rows are the only thing on any screen that goes stale where it stands: every
// other line is redrawn by whatever changed it, and a pane printing on quietly changes nothing that
// calls a redraw. Without this you open the manager, read `Running 3 of 47 tests` · `just now`
// against a pane, and it still says both an hour later while the pane is long finished.
// Straight into renderStatus, which already draws the manager only when the manager is in front — a
// second copy of that question here is one that could come to disagree with it. It is told the pane
// rows are all it has to change, so the list is not rebuilt under someone who is reading it.
const PANE_REFRESH_MS = 30_000;
window.setInterval(() => renderStatus(true), PANE_REFRESH_MS);

// Puts back what the last run was left on: the same projects in the same order, each on the view it was
// showing, with the same pane focused. One at a time, because main hands out a slot per project in the
// order they are opened and that order is the tab strip.
async function restore(session: Session): Promise<void> {
  // Best-effort: one project that cannot be opened at all — a folder you have lost read permission on,
  // so the main process throws rather than reporting it missing — must not leave `restoring` set for
  // the rest of the run. That would silently stop every later save, and a day's work would open
  // tomorrow as yesterday's layout. Half the layout back and saving is better than neither.
  try {
    for (const entry of session.pages) {
      // One folder you cannot stat must not cost you the projects saved behind it: the rest of the
      // layout still opens, and only the one that threw is dropped from this run.
      try {
        await openProject(entry.path);
      } catch (error: unknown) {
        // Said out loud, because the save below rewrites the saved layout without this project: grant the
        // folder back next week and it is not in the layout any more. Last failure wins the span, which
        // is the difference between "it is gone" and "it is gone and I have no idea why".
        showError('start', `Failed to open ${entry.path}: ${failureText(error)}`);
      }
    }
    applyLayout(pages, session);
  } finally {
    // Saving again from here on, so the landing below is what writes the restored layout back — with any
    // project whose folder has gone missing already dropped from it.
    restoring = false;
    const activePath = session.pages[session.activeIndex]?.path;
    const saved = pages.findIndex((page) => page.project.path === activePath);
    showPage(landingPosition(saved, pages.findIndex(isProjectPage)), true);
  }
}

// The window opens with whatever was open last time, behind the manager tab; with nothing saved, the
// manager is all there is and the picker makes the first project.
async function start(): Promise<void> {
  // First, and before anything draws: the tab strip is `pages` in order, so this is what puts the
  // manager at the front of it, and renderStatus below has a page to draw.
  const manager = createManagerPage({
    bridge, rows: currentManagerRows,
    projects: projectPages,
    worktrees: () => worktrees,
    binding: (actionName) => bindingName(settings, actionName),
    onChanged: renderStatus,
    onError: showError,
    onNotice: showNotice,
    onJump: goToPane,
    onJumpWorktree: jumpToWorktree,
    onJumpNeed: jumpToNeed, onJumpCard: jumpToCard,
    onAnswer: answerPane,
    onClose: closeProject,
    onSection: setMode,
    onBoardWrite: boardWrites.onWrite,
  });
  builder.addTerminals(manager);
  pagesElement.append(manager.element);
  pages.push(manager);
  renderStatus();
  // Read once, then kept fresh by main, which owns the record and says when it changes — so nothing
  // here polls for it. Both after the manager page is pushed, because drawing the status bar needs a
  // page and the sweep for dead worktrees can land mid-launch.
  // A failure to read the local record costs a branch name, never the screen.
  void bridge.listWorktrees().then(applyWorktrees, () => undefined);
  bridge.onWorktreeChange(applyWorktrees);
  // The same arrangement for the token figures: read once, then pushed. A machine with no Claude Code
  // logs on it answers with nothing and every row simply has no number against it.
  void bridge.readUsage().then(applyUsage, () => undefined);
  bridge.onUsageChange(applyUsage);
  void bridge.readMemory().then(applyMemory, () => undefined); bridge.onMemoryChange(applyMemory);
  applySettings(await bridge.getSettings());
  settingsLoaded = true;
  bridge.onSettingsChange((changed) => { applySettings(changed); applyAppearance(); renderStatus(); });
  // Read before anything is on screen, because the first page to open starts saving over it.
  const session = await bridge.getSession();
  // xterm measures cell size when a pane opens, so the font must be in before openProject() builds one.
  await preloadFont(settings.font).then(remeasureCells);
  applyAppearance();
  // Said whether or not the restore threw: a launch with `--remote` joins its host only after this.
  await restore(session).finally(() => bridge.sessionRestored());
  // Over the restored page, so closing it lands where the session left you.
  void whatsNewAtLaunch(bridge, () => showPage(activeIndex));
}

start().catch((error: unknown) => {
  showError('start', `Failed to start: ${failureText(error)}`);
  // A launch that stopped before restore() ran left this set for the rest of the run, and saveSession
  // answers to it: open five projects by hand afterwards, quit, and the app comes back on the layout
  // from the day before with all five gone, because nothing had been written since. Half a layout on
  // screen and saving is better than a whole one that never reaches disk.
  restoring = false;
});
