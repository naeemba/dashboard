import { Terminal } from '@xterm/xterm';
import type { ILink, ITheme } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { createBoardView, type BoardView } from '../board/board-view';
import { createBrowserView, listenForBrowsers, type BrowserView } from '../browser/browser-view';
import type { DashboardBridge, PaneMark, Project, WorktreeEntry } from '../../shared/app/bridge';
import { focusedBox } from '../chat/chat-line-editing';
import { addPaneChips } from '../drawer/comment-chip-strip';
import { paneChips } from '../drawer/comment-chips';
import { createAgentView } from '../agents/agent-view';
import { createChatView, type ChatView, type ChatViewOptions } from '../chat/chat-view';
import type { FileDoors } from '../drawer/file-doors';
import { createFilesView, type FilesView } from '../drawer/files-view';
import type { LogView } from '../manager/log-view';
import type { QueuesView } from '../manager/queues-view';
import type { FeedbackView } from '../manager/feedback-view';
import type { PagesView } from '../manager/pages-view';
import type { CodeDoor } from '../nvim/code-door';
import { fileLinksIn, webLinksIn } from '../nvim/file-links';
import type { ManagerView } from '../manager/manager-view';
import type { MoreView } from '../manager/more-view';
import type { KeyScreen } from '../../shared/keys/lookup';
import { shownView } from '../../shared/features/features';
import { isProjectPage } from '../../shared/manager/manager';
import type { Mode, ProjectMode } from '../../shared/keys/modes';
import { createInkView, type InkView } from '../notes/ink-view';
import { createNotesView, type NotesView } from '../notes/notes-view';
import type { Pane, ScreenKind } from '../panes/pane';
import { fitPanes, focusPane, paneScreen, paneScrollbackLines } from '../panes/pane';
import { dismissViewerFromFrame } from './overlay';
import { erasedLine, printWidths } from '../panes/print-widths';
import { linksTouching } from '../panes/wrapped-links';
import { writeFlow } from '../panes/write-flow';
import { pauseSelectionRedraws } from '../panes/paused-selection';
import { addSides, showSides, type PageSides } from './page-sides-view';
import type { SectionStrip } from '../manager/section-strip';
import type { MarketsView } from '../markets/markets-view';
import { bindingName, terminalTheme, type Settings } from '../../shared/settings/settings';
import { droppedPathsText } from '../../shared/panes/shell';
import { EDITOR_INDEX, MAIN_INDEX, PANEL_INDEX, isWorker, paneFromId, paneLabel, paneName, terminalId } from '../../shared/panes/terminals';
import { changesButton, drawHeaderDot, headerButton, paneHeader, setHeaderLabel } from '../panes/pane-header';
import { paneLimits } from '../panes/pane-limits';
import { allWorkers, followRoster } from '../chat/chat-workers-view';
import { needSaying } from './needs-notice';
import { bellAfterAnswer, isRinging, looksBusy, markAfterReport, markRings, marksWaiting, raisesNotification, redrawsForBell } from '../../shared/panes/waiting';
import type { FileLink, LinkSpan } from '../../shared/panes/links';
import { screenKey, sessionKey } from '../../shared/workers/screen-key';
import { evenLayout, keepOpen, type PaneLayout } from '../../shared/panes/pane-arrangement';
import { sideWithKeyboard } from '../../shared/panes/page-sides';
import { addWorkerHandles, drawArrangement } from '../panes/pane-arrangement-view';

// A page and the panes on it: what one is, how one is built, and how its panes are measured. Split out
// of renderer.ts when that file reached its 600-line ceiling, along the seam the file itself named.
// What is left there is the plumbing — which page is in front, what the status bar says, what the
// session file holds — and none of it builds a terminal.
//
// Everything this needs from the renderer arrives as `PageOptions`, the bridge included — nothing here
// reaches for the window. Every one that can change while the app runs is a function rather than a
// value: the settings and the shell do, and a page built an hour ago must draw the current ones rather
// than a copy taken when it was built.

export type PageOptions = {
  // Handed over like everything else here rather than read off the window, so a pane's bell can be
  // tested against a fake one.
  bridge: DashboardBridge;
  settings(): Settings;
  // What a dropped path is quoted for; main decides which family of shell is in force.
  shellCommand(): string;
  // Redraws the status bar and, when it is in front, the manager's list.
  onChanged(): void;
  // The status bar's error span, which only the owner that wrote a message may clear.
  onError(owner: string, message: string): void;
  // The same span for what is not a failure, which the log leaves out. status-error.ts says why.
  onNotice(owner: string, message: string): void;
  // Whether the manager's list is the screen in front, which is the one screen a repeat bell has
  // something new to say to. waiting.ts holds why.
  managerInFront(): boolean;
  // A ship leaves a new worktree behind, and the badges are drawn from the list of them.
  worktrees(): readonly WorktreeEntry[];
  // A file path clicked in one of the page's panes, which the renderer opens in the page's nvim or VS Code.
  openFile(page: Page, index: number, link: FileLink): void;
  // The page's nvim put in front, started if it is not running, when it is the page you are on.
  showEditor(page: Page): void;
  // A file link on a Claude screen of the page, opened where Settings has files open.
  viewFile(page: Page, file: string, line?: number): void;
  openFileInCode: FileDoors['openFileInCode'];
  hasEditor: CodeDoor['hasEditor'];
  // A worker's changes button: its branch's diffs beside it (diff-panel.ts).
  toggleChanges(page: Page, index: number): void;
  // The comments on the branch checked out in the folder, sent to its agent, from a worker's strip of them.
  sendComments(page: Page, root: string, pane: string): void;
  // A worker's close button, which does what the close key does.
  closePane(page: Page, index: number): void;
  // Where every page's terminal panel shell is drawn (terminal-panel.ts).
  panelElement: HTMLElement;
  // Lands on a pane by its id, on whichever page it is: a pane link on the Claude screen.
  goToPane(id: string): void;
};

// Every pane in the window by its terminal id, filled as pages are built. The bytes from a pty, an
// exit and a keystroke sent to a pane all arrive naming an id and nothing else, so this is how any of
// them finds the terminal it belongs to.
export const panesById = new Map<string, Pane>();
// The same for the screens, a main's by its slot and a worker's by its screen key: a chat event names
// nothing else.
const chatsBySlot = new Map<number, ChatView>();
// What each pane does when its worker's hooks report, by terminal id, the way a pty's bytes find it.
const markersById = new Map<string, (state: PaneMark) => void>();
// Main's frame's name row by slot, which relabelLimited writes: main is no pane, so panesById lacks it.
const mainNamesBySlot = new Map<number, HTMLElement>();
// The panes drawn as a screen, as main's last list said: a worker's Claude screen (pane run, the default off
// Windows), or one of an agent in the runner. A main it does not name is a Claude screen.
let screenPanes: ReadonlyMap<string, ScreenKind> = new Map();
export function setScreenPanes(claude: readonly string[], agents: readonly string[]): void {
  screenPanes = new Map([...claude.map((id) => [id, 'claude'] as const), ...agents.map((id) => [id, 'agent'] as const)]);
}

// One pane let go of for good: the verdict its bell has pending, the terminal itself, and its place in
// the maps above. The timer matters as much as the terminal: a bell rung a moment before the close still
// has a second to wait, and it would wake to read a screen nobody can see and raise a banner naming a
// pane that is gone.
function discardPane(id: string, pane: Pane): void {
  window.clearTimeout(pane.bellTimer);
  if (pane.screen) chatsBySlot.delete(screenKey(id));
  pane.terminal.dispose();
  pane.element.remove();
  panesById.delete(id);
  markersById.delete(id);
  paneChips.forget(id);
}

// Every pane of one slot, let go for good. What a closed project's panes need, and the maps are why it
// lives here — a second place deleting from them is a second place that could leave a pane in one. A
// project whose folder had gone was drawn as a page with no panes at all, so nothing is under its slot.
export function discardPanes(slot: number): void {
  chatsBySlot.delete(slot);
  mainNamesBySlot.delete(slot);
  paneChips.forget(terminalId(slot, MAIN_INDEX));
  for (const [id, pane] of [...panesById]) if (paneFromId(id).slot === slot) discardPane(id, pane);
}

// How long a bell waits before it is believed. Long enough that an agent handed more work has drawn
// its spinner again, short enough that a real question is on the tab strip before you look up.
const BELL_SETTLE_MS = 1000;

export type Page = {
  project: Project;
  element: HTMLElement;
  // Only the views this page actually has: a project's and the manager's differ, and a dead
  // project has none, which is what stops the mode keys switching it to a view that was never
  // built.
  views: Partial<Record<Mode, HTMLElement>>;
  mode: Mode;
  // Main's card and the line beside it, and the frame they share with the views. Null on a page with no main.
  sides: PageSides | null;
  // The open workers in the order they are drawn, by number. Main is a screen, `chat`, not one
  // of these. `focused` is the number of the one with the keyboard, MAIN_INDEX for main, never a place
  // in this list.
  panes: Pane[];
  focused: number;
  // Where the line between main and the workers sits, their order and heights, which the session keeps.
  layout: PaneLayout;
  // The scrolling list on the right that the workers are drawn in. Null on a page with no terminals.
  workers: HTMLElement | null;
  slot: number;
  editor: Pane | null;
  editorStarted: boolean;
  // The terminal panel's shell, drawn over the page rather than on it. Null on a page with no terminals.
  panel: Pane | null;
  board: BoardView | null;
  // The page's notes. Null on a dead project, for the same reason its board is, and on the manager:
  // there is no folder to keep a notes.md in.
  notes: NotesView | null;
  // The notes' second page, written by hand, in the same view as the text box and shown instead of it. Null
  // wherever `notes` is.
  ink: InkView | null;
  // Which of the two pages the notes view is showing, remembered for the session on each page: the choice
  // is a page's, not the app's, and it starts on the text.
  inkShowing: boolean;
  // Only the manager page has one, the way only a project page has a board.
  manager: ManagerView | null;
  // The strip of names above the manager's screens, its alone too.
  strip: SectionStrip | null;
  // The line along the foot, also the manager's alone.
  markets: MarketsView | null;
  // Only the manager has one: it is the app's log, not a project's.
  log: LogView | null;
  // The manager's alone too: the queues are the app's, every project's at once.
  queues: QueuesView | null;
  // And the friction log, which is every project's too.
  feedback: FeedbackView | null;
  // The manager's pages, the person's own files in ~/.dashboard/pages.
  pages: PagesView | null;
  // The manager's More tab, the list of its other sections.
  more: MoreView | null;
  // Main's screen. Null where the board is: the manager and a dead project have no folder to run
  // a session in.
  chat: ChatView | null;
  // The page's browser tabs: a project's, or the manager's own (manager-page.ts).
  browser: BrowserView | null;
  // The files open read only in tabs. A project's alone: the manager's files open over its page.
  files: FilesView | null;
};

// The pane with the keyboard, or the one that last had it. Undefined on a page with no terminals, and
// while main has it: main is a screen, not a pane.
export function focusedPane(page: Page): Pane | undefined {
  return page.panes.find((pane) => pane.index === page.focused);
}

// The shell being typed in: the terminal panel's while it has the keyboard, else the page's own.
export function typedPane(page: Page): Pane | undefined {
  return panelHasKeyboard(page) ? page.panel ?? undefined : focusedPane(page);
}

const panelHasKeyboard = (page: Page): boolean => page.panel?.element.contains(document.activeElement) ?? false;

export function mainHasKeyboard(page: Page): boolean {
  return sideWithKeyboard(page.mode, page.focused, page.chat !== null) === 'main';
}

// The screen the terminals view's keyboard is on: main's, or a worker's run as one.
export function focusedChat(page: Page): ChatView | undefined {
  return mainHasKeyboard(page) ? page.chat ?? undefined : focusedPane(page)?.screen;
}

// What a key pressed on the page is looked up by. A Claude screen's keys are heard while it holds the
// terminals view's keyboard, and its box keeps the caret keys while it is typed in (keys-rule-3).
export function screenOf(page: Page, keys: Settings['keys']): KeyScreen {
  // The diff panel stands beside the terminals and leaves `focused` on the pane it was opened from.
  const diff = document.activeElement?.closest<HTMLElement>('.diff-panel') ?? undefined;
  const chat = page.mode === 'terminals' && diff === undefined ? focusedChat(page) : undefined;
  return {
    keys, mode: page.mode, onManagerPage: !isProjectPage(page), project: page.project.path,
    chatFocused: chat !== undefined, agentLacks: chat?.lacks?.() ?? null, inkShowing: page.inkShowing, panelFocused: panelHasKeyboard(page), diffFocused: diff !== undefined,
    boxTyping: focusedBox(diff ?? chat?.element) !== null,
  };
}

// A worker folded to its name, or opened again. The workers left open share the room, so every pane
// is measured again. A folded pane takes no keyboard: if the page named it, by key or by its button,
// the keyboard goes to main. Asked of page.focused rather than document.activeElement, which the
// browser may already have blurred, and which is the body after a click on the status bar.
export function toggleFold(page: Page, index: number): void {
  const pane = page.panes.find((each) => each.index === index);
  if (!pane || !isWorker(index)) return;
  pane.folded = !pane.folded;
  pane.element.classList.toggle('folded', pane.folded);
  // The workers left open share its room, and an edge with no open worker below it goes dead.
  drawArrangement(page);
  fitPanes(page.panes);
  // Main is focused without setting page.focused first: its focusin is what records the arrival and
  // redraws the status bar, and it skips both when the page already names main.
  if (pane.folded && page.focused === index) {
    if (page.chat) page.chat.focus();
    else page.focused = MAIN_INDEX;
  }
}

// What a header says: the pane's label, then the usage limit it waits out, if it does.
const frameLabel = (index: number, id: string, name?: string): string => paneLabel(index, paneLimits.of(id), name);

const headerOf = (pane: Pane): Element | null => pane.element.querySelector(':scope > .pane-name');

// The name in the pane's header, written again by every change of what the pane is called: a title,
// main's name for it, a name you typed, the usage limit.
function relabel(pane: Pane): void {
  setHeaderLabel(headerOf(pane), frameLabel(pane.index, pane.id, paneName(pane)));
}

// A pane's or main's usage limit changed, or was read again.
function relabelLimited(id: string): void {
  const pane = panesById.get(id);
  if (pane !== undefined) return relabel(pane);
  const { slot, index } = paneFromId(id);
  if (index === MAIN_INDEX) setHeaderLabel(mainNamesBySlot.get(slot), frameLabel(MAIN_INDEX, id));
}

// A program's title for the pane, set or cleared, and the frame's name with it. Says whether the name moved.
export function setPaneTitle(pane: Pane, title: string | undefined): boolean {
  const before = paneName(pane);
  pane.title = title;
  relabel(pane);
  return paneName(pane) !== before;
}

// A name you typed on the pane, set or cleared, and the frame's name with it.
export function setTypedName(pane: Pane, name: string | undefined): void {
  pane.typedName = name;
  relabel(pane);
}

// What main called the pane, as its list of open panes says it, set or cleared, and the frame's name with it.
export function setTaskName(pane: Pane, name: string | undefined): void {
  pane.taskName = name;
  relabel(pane);
}

// A pane whose shell exited, made ready for the next one. xterm's reset leaves its markers standing, so
// the print widths go too, or the file-hint key measures nvim's rows against the last run's widths.
// Without the reset the `[exited 0] press Enter to restart` line stays in the scrollback and comes back
// the next time nvim drops the alt screen.
export function restartPane(pane: Pane): void {
  pane.exited = false;
  pane.terminal.reset();
  pane.printWidths.reset();
}

// The keyboard back on whichever of main and the workers last had it. A folded worker is opened on the
// way in: its terminal is hidden, and a hidden textarea cannot take the keyboard, so focusing it alone
// would leave the keys going wherever they went before while the status bar names this pane.
export function focusTerminals(page: Page): void {
  const pane = focusedPane(page);
  if (pane?.folded) toggleFold(page, pane.index);
  if (mainHasKeyboard(page)) page.chat?.focus();
  else focusPane(pane);
}

// The numbers of the terminals view's places in drawn order, main first, which is what pane-layout.ts
// moves the keyboard by.
export function openIndices(page: Page): number[] {
  return [...(page.chat ? [MAIN_INDEX] : []), ...page.panes.map((pane) => pane.index)];
}

// The names typed on the terminals, by pane number, which is what session.ts keeps: `null` for a pane
// nobody named and for a number no pane holds.
export function typedNames(page: Page): (string | null)[] {
  return Array.from({ length: Math.max(-1, ...openIndices(page)) + 1 }, (_value, index) => (
    page.panes.find((pane) => pane.index === index)?.typedName ?? null
  ));
}

// Switching mode is per page, so each project keeps the view you left it on. A dead project has no
// views to switch between and ignores the keys.
// The mode and which view is on screen are one fact, so they only ever move together. Restoring a page
// sets them without arriving at it, and a page is built that way too, which is why this is not simply
// the top of the renderer's setMode.
export function showMode(page: Page, asked: Mode): void {
  const mode = shownView(asked, page.project.path);
  page.mode = mode;
  for (const [name, view] of Object.entries(page.views)) if (view) view.hidden = name !== mode;
  showSides(page);
  page.strip?.render(mode);
}

// The notes view holds two pages and shows one. The text box is the other one's `hidden`, set here so the
// two cannot both be on screen or both be gone.
export function showNotesPage(page: Page, ink: boolean): void {
  page.inkShowing = ink;
  if (page.notes) page.notes.element.hidden = ink;
  if (page.ink) page.ink.element.hidden = !ink;
}

function fontFamily(settings: Settings): string {
  return `"${settings.font.name}", Menlo, Monaco, monospace`;
}

// The manager's terminals are built before the settings are read, so before preloadFont, and xterm measures
// its cells again only for a font name that changes: without this they keep the fallback font's size.
export function remeasureCells(): void {
  for (const { terminal } of panesById.values()) {
    const { fontFamily: name } = terminal.options;
    terminal.options.fontFamily = 'monospace';
    terminal.options.fontFamily = name;
  }
}

// Every pane's own palette, font and size, written again after a settings change. The chrome's colours
// are the renderer's half of the same save — both have to move together or the board sits on one
// background while the shell beside it sits on another. Here because this is where the panes are, and
// a second map of them somewhere else is one that could come to hold a pane this one has let go of.
export function restylePanes(settings: Settings): void {
  const theme = terminalTheme(settings) as ITheme;
  for (const pane of panesById.values()) {
    // A plain record of hex strings on the way in; xterm names the colours it knows. parseSettings
    // has already dropped anything that is not one of them, so the shapes agree.
    pane.terminal.options.theme = theme;
    pane.terminal.options.fontFamily = fontFamily(settings);
    pane.terminal.options.fontSize = settings.font.size;
  }
}

// Every pty of one page: its terminals, the editor and the terminal panel's shell. What a page needs the moment it reaches the
// screen, because until it is measured no pane has told main how big it is, and main spawns the page's
// shells at whatever it was last told. Separate from fitPanes because the zoom key wants only the
// terminals — the editor is on a view of its own and never carries the zoom class.
export function fitPage(page: Page): void {
  fitPanes(page.panes);
  page.editor?.fit.fit();
  page.panel?.fit.fit();
}

// Zooming is one class on the frame of the page's sides; which pane is the CSS's to answer from what has the
// keyboard. Nothing is remembered across a restart — the panes come back as the grid they are.
// The fit is unconditional here, unlike the one in `buildPane`'s focus handler: on the way out of
// zoom the class is already gone, and the pane that shrank still has to be told.
export function toggleZoom(page: Page): void {
  // The CSS grows whichever pane holds the keyboard, so the key has to make sure one does. A click on
  // the status bar or on a pane's border leaves the keyboard on the body, and the class would then have
  // nothing to grow and the key would look broken. The class moves first so that the fit the focus
  // handler runs is already measuring the size the pane is going to keep. The other half is left alone
  // on purpose: such a click still drops the zoom off the screen until you press something, because the
  // zoomed pane is read from focus rather than remembered.
  page.sides?.frame.classList.toggle('zoom');
  focusTerminals(page);
  fitPanes(page.panes);
}

// One view of a page, hidden unless it is the mode the page shows.
export function makeView(mode: Mode, shown: Mode): HTMLElement {
  const view = document.createElement('div');
  view.className = `view view-${mode}`;
  view.hidden = mode !== shown;
  return view;
}

// What the builder hands back: a page for a project, and the step that makes a page's terminals the
// ones main says it has open.
export type PageBuilder = {
  build(project: Project, slot: number, open: readonly number[]): Page;
  syncPanes(page: Page, open: readonly number[]): void;
  // A terminals view added to a page built elsewhere: the manager's, which has no folder of its own on
  // this side but a main session and workers in main's.
  addTerminals(page: Page): void;
};

// Builds the page for one project: its views, its terminals and its editor — or, for a project whose
// folder has gone, a page saying so and nothing else. A factory, so the handful of things a pane needs
// from the renderer are handed over once rather than on every call.
export function createPageBuilder(given: PageOptions): PageBuilder {
  const options: PageOptions = { ...given, onChanged: () => { drawDots(); given.onChanged(); } };
  // Every header's state dot, on every page: a turn, the roster, a usage limit or a bell moved.
  function drawDots(): void {
    const statuses = new Map(allWorkers(options.bridge).map((worker) => [worker.id, worker.status]));
    for (const [id, pane] of panesById) drawHeaderDot(headerOf(pane), { turn: pane.screen?.turn(), worker: statuses.get(id), isLimited: paneLimits.of(id) !== undefined, isRinging: isRinging(pane.bell) });
    for (const [slot, header] of mainNamesBySlot) drawHeaderDot(header, { turn: chatsBySlot.get(slot)?.turn(), worker: undefined, isLimited: paneLimits.of(terminalId(slot, MAIN_INDEX)) !== undefined, isRinging: false });
  }
  followRoster(options.bridge, drawDots);
  options.bridge.onChat((slot, event) => chatsBySlot.get(slot)?.receive(event));
  options.bridge.onAgentPane((id, push) => chatsBySlot.get(sessionKey(id))?.pushed?.(push));
  options.bridge.onPaneMark((id, state) => markersById.get(id)?.(state));
  // A pane or main waiting out the usage limit says until when after its name.
  paneLimits.follow(options.bridge, (ids) => {
    ids.forEach(relabelLimited);
    drawDots();
  });
  // Once, for every Claude screen: a PDF opened on any of them is the one viewer on screen.
  options.bridge.onViewerDismiss(dismissViewerFromFrame);
  // Once, for every browser screen: main's pushes, and where the web page goes.
  listenForBrowsers(options.bridge);
  // `parent` is where the box goes: the nvim view for the editor, the worker list for a worker.
  function buildPane(parent: HTMLElement, id: string, page: Page, index: number, onFocus?: () => void): Pane {
    const container = document.createElement('div');
    container.className = 'pane';
    parent.append(container);
    // A worker's buttons at the end of its header: the twins of the fold and close keys, and the grip
    // the worker is dragged to another place by (pane-arrangement-view.ts).
    let controls: HTMLElement | undefined;
    if (isWorker(index)) {
      controls = document.createElement('div');
      controls.className = 'pane-controls';
      const fold = headerButton('collapse', 'Fold', () => toggleFold(page, index));
      // Named, so a folded bar turns its chevron and nothing else.
      fold.classList.add('pane-fold');
      if (isProjectPage(page)) controls.append(changesButton(() => options.toggleChanges(page, index)));
      controls.append(
        fold,
        headerButton('reset', 'Close', () => options.closePane(page, index)),
      );
      // A click anywhere on a folded worker's bar goes to it, which opens it.
      container.addEventListener('click', () => {
        if (!pane.folded) return;
        // Opened first, since a hidden terminal cannot take the keyboard; its focus listener then records
        // the arrival and redraws the status bar.
        toggleFold(page, index);
        focusPane(pane);
      });
    }

    const terminal = new Terminal({
      // A steady cursor: xterm blinks with a CSS animation that restyles every frame, about 4% of a core
      // while a focused pane sits idle (docs/performance/history.md).
      cursorBlink: false,
      fontSize: options.settings().font.size,
      fontFamily: fontFamily(options.settings()),
      theme: terminalTheme(options.settings()) as ITheme,
      drawBoldTextInBrightColors: false,
      scrollback: paneScrollbackLines(index),
      // Option+key sends Esc+key, the way every terminal on macOS does. Without it xterm hands the pane
      // the composed character instead — Option+L arrives as "Â¬", and nvim's <A-l> never fires. The
      // cost is that Option no longer types accented characters into a pane.
      macOptionIsMeta: true,
    });
    const fit = new FitAddon();
    const cursorLine = () => terminal.buffer.active.baseY + terminal.buffer.active.cursorY;
    const widths = printWidths({
      cols: () => terminal.cols,
      cursorLine,
      mark: (line) => terminal.registerMarker(line - cursorLine()),
      isNormalBuffer: () => terminal.buffer.active.type === 'normal',
    });
    terminal.onResize(() => widths.resized());
    terminal.buffer.onBufferChange(() => widths.resized());
    // A program redrawing a live frame erases its rows before writing them again. The handlers run before
    // xterm's own erase, with the cursor on the row being erased, and return false so xterm still erases.
    const erasing = (final: 'K' | 'J') => (params: ReadonlyArray<number | number[]>) => {
      widths.rowErased(erasedLine(final, Number(params[0] ?? 0), terminal.buffer.active.baseY, cursorLine()));
      return false;
    };
    terminal.parser.registerCsiHandler({ final: 'K' }, erasing('K'));
    terminal.parser.registerCsiHandler({ final: 'J' }, erasing('J'));
    terminal.loadAddon(fit);
    // A link underlines under the pointer: a URL opens in the real browser, where main decides what is
    // safe to hand the operating system, and a file path where Settings has files open. file-links.ts decides
    // what reads as either, wrapped-links.ts which rows one spans. xterm counts columns and rows from 1,
    // and the end column is the last cell.
    const linksOn = <T extends LinkSpan>(row: number, find: (text: string) => T[], open: (link: T, text: string) => void): ILink[] => (
      // nvim lays out its own rows, so only a row the terminal wrapped carries on there.
      linksTouching(terminal.buffer.active, row - 1, index === EDITOR_INDEX ? () => Infinity : widths.at, find).map((placed) => ({
        range: {
          start: { x: placed.start.column + 1, y: placed.start.row + 1 },
          end: { x: placed.end.column, y: placed.end.row + 1 },
        },
        text: placed.text,
        activate: () => open(placed.link, placed.text),
      }))
    );
    // File paths in the shells only: a click in nvim is nvim's, and a link there would swap the buffer
    // you were editing.
    terminal.registerLinkProvider({
      provideLinks: (row, callback) => callback([
        ...linksOn(row, webLinksIn, (_link, url) => options.bridge.openExternal(url)),
        ...(index === EDITOR_INDEX ? [] : linksOn(row, fileLinksIn, (link) => options.openFile(page, index, link))),
      ]),
    });
    terminal.open(container);
    pauseSelectionRedraws(terminal);

    const pane: Pane = {
      id, index, element: container, terminal, fit, exited: false, bell: 'quiet', lastPrintedAt: 0, printWidths: widths,
      flow: writeFlow((paused) => (paused ? options.bridge.pauseOutput(id) : options.bridge.resumeOutput(id))),
    };
    // Named for its number, and a usage limit it waits out, until something calls it more (relabel).
    if (isWorker(index)) container.append(paneHeader(frameLabel(index, id), controls, () => { if (!pane.folded) focusPane(pane); }));
    // Whether the keyboard is in this pane: its terminal, or the Claude screen drawn over it.
    const hasKeyboard = (): boolean => (pane.screen ? container.contains(document.activeElement) : terminal.textarea === document.activeElement);
    if (isWorker(index) && screenPanes.has(id)) addScreen(pane, id, page);
    terminal.onData((data) => {
      if (!pane.exited) {
        options.bridge.sendInput(id, data);
        return;
      }
      // The reset waits for main's pty:start (restartPane), which every door into a dead pane sends.
      if (data === '\r') options.bridge.restart(id);
    });
    // Dropping files types their absolute paths at the prompt, quoted, the way a terminal is expected to
    // take them. It goes through terminal.input so a dead pane ignores the drop like any other keystroke.
    container.addEventListener('drop', (event) => {
      const paths = [...event.dataTransfer?.files ?? []].map((file) => options.bridge.getPathForFile(file));
      const text = droppedPathsText(paths, options.shellCommand());
      if (!text) return;
      terminal.focus();
      terminal.input(text);
    });
    terminal.onResize(({ cols, rows }) => options.bridge.resize(id, cols, rows));
    // The other thing a program in a pane can say about itself, and as cheap to listen for as the bell:
    // the title escape sequence, which every shell writes on every prompt and which an agent can be told
    // to set to whatever it is working on. It is only a hint — paneName is where it loses to a name you
    // typed — so this stores it and nothing more.
    //
    // Redrawn only when the label actually moves. A shell sets the title twice per command, at the
    // prompt and again when the command starts, and most of those say what it already said; without this
    // the status bar and the manager's list rebuild on every keystroke that ends in Enter.
    terminal.onTitleChange((title) => {
      if (setPaneTitle(pane, title)) options.onChanged();
    });
    // The bell is the only thing a program in a pane can ring to say it wants you, and it costs nothing
    // to listen for: no reading the output, no guessing from how long it has been quiet.
    // The pane you are looking at is the one whose keystrokes go to xterm's hidden textarea, so asking
    // the document who has focus answers both "is this page in front" and "is this the focused pane" at
    // once, and answers it right on the board, where no pane has the keyboard at all. What the states of
    // the bell mean is waiting.ts's job; this only reads them and draws the answer.
    // Where you are is asked at both ends of the wait, because you can move either way inside it: leave
    // the pane in the second that follows, or arrive at it.
    // What the bell meant is the part that has to wait — a moment later the screen says whether the
    // agent asked you something or went back to work.
    terminal.onBell(() => {
      if (!marksWaiting(document.hasFocus(), terminal.textarea === document.activeElement)) return;
      // One verdict per wait, not one per ring. An agent can ring every second, and without this each
      // ring leaves its own timer behind to read the whole screen again for the same answer.
      if (pane.bellTimer !== undefined) return;
      pane.bellTimer = window.setTimeout(() => {
        pane.bellTimer = undefined;
        // What counts as still working is waiting.ts's to answer; this hands it the screen.
        if (looksBusy(paneScreen(terminal))) return;
        // Asked again rather than reused from when the bell rang, the way the banner below is: you may
        // have arrived at the pane inside the wait, and where you are now is what waiting.ts is being
        // asked about.
        if (!marksWaiting(document.hasFocus(), terminal.textarea === document.activeElement)) return;
        // Whether a repeat bell is worth a redraw is waiting.ts's to answer; this reads which page is in
        // front and draws what it says.
        const redraws = redrawsForBell(pane.bell, options.managerInFront());
        ring(needSaying('asking', false, null));
        if (redraws) options.onChanged();
      }, BELL_SETTLE_MS);
    });
    // The pane marked as asking, and its banner if one is due. The bell and a worker's permission prompt
    // both come here, so the two banners name the pane the same way. The focus is read again rather
    // than reused: the banner is only worth raising if the window is still behind something else now,
    // which is when it would actually appear.
    function ring(saying: string): void {
      if (!isRinging(pane.bell)) pane.bell = 'waiting';
      if (!raisesNotification(document.hasFocus(), pane.bell)) return;
      pane.bell = 'notified';
      options.bridge.notify(page.project.name, `${paneLabel(index, undefined, paneName(pane))} ${saying}`, id);
    }
    // Arriving at the pane is the answer to whatever it was asking, so the mark comes off here rather
    // than in the focus handlers: this fires for every way in, including landing back on the pane the
    // page already called focused, which the caller's onFocus deliberately ignores.
    // onFocus first: it is what sets page.focused, and the redraw writes the session file, so redrawing
    // before it would save a session naming the pane you just left.
    // A worker screen's xterm is out of sight and never takes the keyboard: arriving anywhere in the
    // screen drawn over it is arriving at the pane.
    const arrive = (): void => {
      // A finished worker's mark is a need too (needOf), so its going redraws the tab and the notice.
      const hadNeed = isRinging(pane.bell) || pane.mark !== undefined;
      pane.bell = 'quiet';
      pane.mark = undefined;
      delete container.dataset.mark;
      // A worker down a scrolled list is brought into sight; the list only scrolls as far as it must.
      container.scrollIntoView({ block: 'nearest' });
      onFocus?.();
      if (hadNeed) options.onChanged();
      // While the panes are zoomed the keyboard moving is the zoom moving: the pane arrived at has grown to
      // the whole grid and the one left behind is back in its cell. xterm only tells the pty a new size
      // when it is measured, so both have to be fit or the shell you just zoomed keeps drawing at the size
      // of a sixth of the window. Here rather than in focusTerminal because this fires for every way in —
      // a click on a pane never goes through focusTerminal at all, and neither does coming back from the
      // board, which lands on the pane the page already called focused. Workers only: focusing the editor,
      // built by this same function with the same page, must not refit the grid behind it.
      if (isWorker(index) && page.sides?.frame.classList.contains('zoom')) fitPanes(page.panes);
    };
    if (pane.screen) container.addEventListener('focusin', arrive);
    else terminal.textarea?.addEventListener('focus', arrive);
    // After onResize is listened to: chips already waiting take a row from the terminal at once.
    if (isWorker(index) && !pane.screen) addPaneChips(pane, (root, from) => options.sendComments(page, root, from), arrive);
    // A worker's hooks. Blocked is a question waiting on you, so it rings the way a bell that turned
    // out to be a question does; done is drawn on the box and nothing more — main is the one it is
    // for, though the pane is marked done for you too: a report to read. The pane you are looking at is
    // not marked, for the reason marksWaiting gives. Running is the worker back at work, which takes
    // either mark off wherever you are looking, and its bell: whatever it was asking is answered.
    // Reported is main having read a finished worker's report: the need the done mark was is met.
    markersById.set(id, (state) => {
      if (state === 'reported') {
        const mark = markAfterReport(pane.mark);
        if (mark === pane.mark) return;
        pane.mark = mark;
        delete container.dataset.mark;
      } else if (state === 'running') {
        pane.mark = undefined;
        // A screen queues its questions, so one still open keeps the bell up, as an answer does.
        pane.bell = bellAfterAnswer(pane.bell, pane.screen?.question() != null);
        delete container.dataset.mark;
      } else if (marksWaiting(document.hasFocus(), hasKeyboard())) {
        pane.mark = state;
        container.dataset.mark = state;
      } else return;
      if (markRings(state)) ring(needSaying('asking', true, null));
      options.onChanged();
    });
    if (controls) addWorkerHandles(page, pane, controls, options.onChanged);
    return pane;
  }

  // A worker run as a screen, Claude's or an agent's: the screen drawn over the pane's shell, which stays
  // under it out of sight, under the pane's screen key. Built the way main's is, and shown at once, which
  // starts a Claude screen's session.
  function addScreen(pane: Pane, id: string, page: Page): void {
    const chat = chatFor(page, screenKey(id), id);
    pane.screen = chat;
    pane.screenKind = screenPanes.get(id);
    pane.element.classList.add('pane-screen');
    pane.element.append(chat.element);
    chat.open();
    chat.shown();
  }

  // The screen of the page under `key`, Claude's or an agent's: main's under its slot, a worker's under
  // its screen key.
  function chatFor(page: Page, key: number, paneId: string): ChatView {
    const chatOptions = viewOptions(page, key, paneId);
    const chat = screenPanes.get(paneId) === 'agent' ? createAgentView(chatOptions) : createChatView(chatOptions);
    chatsBySlot.set(key, chat);
    return chat;
  }

  function viewOptions(page: Page, key: number, paneId: string): ChatViewOptions {
    return {
      bridge: options.bridge,
      slot: key,
      projectName: page.project.name,
      projectPath: page.project.path,
      paneId,
      onError: (message) => options.onError(`chat:${key}`, message),
      onNotice: (message) => options.onNotice(`chat:${key}`, message),
      onWaiting: options.onChanged,
      onTurn: drawDots,
      showEditor: () => options.showEditor(page),
      openFile: (file, line) => options.viewFile(page, file, line),
      withdrawKey: () => options.settings().keys['claude-workers-withdraw'] ?? null,
      binding: (name) => options.settings().keys[name] ?? null,
      goToPane(id) {
        if (panesById.has(id)) options.goToPane(id);
        else options.onNotice(`chat:${key}`, `Pane ${id} is not open.`);
      },
    };
  }

  // The keyboard landing on main or a worker: the page remembers where, and the status bar follows.
  function arrived(page: Page, index: number): void {
    if (page.focused === index) return;
    page.focused = index;
    options.onChanged();
  }

  // One worker onto the page, in the list where the layout places it. Main is a screen built with the page.
  function addPane(page: Page, index: number): void {
    if (!page.workers) return;
    const id = terminalId(page.slot, index);
    const pane = buildPane(page.workers, id, page, index, () => arrived(page, index));
    page.panes.push(pane);
    // Its place in the list is the layout's: where it was, for a pane rebuilt, else the bottom.
    drawArrangement(page);
    panesById.set(id, pane);
    drawDots();
  }

  // The page's terminals made to match main's list: a worker main opened is built, one it closed goes.
  // Closing the pane that had the keyboard hands it to main, since there is nowhere else it is sure to
  // be; the page with the keyboard is in front, so the move is one you can see.
  // A pane that became a Claude screen, or stopped being one, is built again as what it is now.
  function syncPanes(page: Page, open: readonly number[]): void {
    syncMain(page);
    const asListed = (pane: Pane): boolean => open.includes(pane.index) && pane.screenKind === screenPanes.get(terminalId(page.slot, pane.index));
    if (page.panes.length === open.length && page.panes.every(asListed)) return;
    let lostFocus = false;
    for (const pane of [...page.panes]) {
      if (asListed(pane)) continue;
      lostFocus ||= pane.element.contains(document.activeElement);
      page.panes.splice(page.panes.indexOf(pane), 1);
      discardPane(terminalId(page.slot, pane.index), pane);
    }
    // A worker main closed: its place and height go with it, so the next pane given its number starts
    // at the bottom of the list at the even height.
    page.layout = keepOpen(page.layout, open);
    // A worker closed at the bottom leaves the one above it last, whose edge goes.
    drawArrangement(page);
    for (const index of open) if (!page.panes.some((pane) => pane.index === index)) addPane(page, index);
    if (!page.panes.some((pane) => pane.index === page.focused)) page.focused = MAIN_INDEX;
    if (lostFocus) focusTerminals(page);
    fitPanes(page.panes);
  }

  // Main's conversation drawn again when its page went from a Claude screen to an agent of the runner's, or
  // back (agents-decision-18).
  function syncMain(page: Page): void {
    const { chat: before, slot } = page;
    const id = terminalId(slot, MAIN_INDEX);
    if (before === null || (before.pushed !== undefined) === (screenPanes.get(id) === 'agent')) return;
    const hadFocus = before.element.contains(document.activeElement);
    const isShown = before.element.checkVisibility();
    const chat = chatFor(page, slot, id);
    page.chat = chat;
    before.element.replaceWith(chat.element);
    drawDots();
    chat.open();
    if (isShown) chat.shown();
    if (hadFocus) chat.focus();
  }

  function buildPage(project: Project, slot: number, open: readonly number[]): Page {
    const element = document.createElement('section');
    element.className = 'page';
    const views: Record<ProjectMode, HTMLElement> = {
      terminals: makeView('terminals', 'terminals'), nvim: makeView('nvim', 'terminals'),
      board: makeView('board', 'terminals'), notes: makeView('notes', 'terminals'), browser: makeView('browser', 'terminals'),
      files: makeView('files', 'terminals'),
    };
    const page: Page = {
      project, element, views, mode: 'terminals', sides: null, panes: [], focused: MAIN_INDEX, layout: evenLayout(), workers: null, slot, editor: null,
      editorStarted: false, panel: null, board: null, notes: null, ink: null, inkShowing: false, manager: null, strip: null, markets: null, log: null, queues: null, feedback: null, pages: null, more: null, chat: null, browser: null, files: null,
    };
    // Deliberate insurance against one race: the picker only offers folders that exist, so the sole way here
    // is deleting the folder between the dialog closing and the existence check. Then you get this page
    // instead of a blank one with no shells.
    if (project.missing) {
      element.classList.add('missing');
      element.textContent = `Directory not found: ${project.path}`;
      // A dead project has no views: there is nothing to run nvim in and nowhere to keep a board or
      // a page of notes.
      page.views = {};
      return page;
    }
    fillTerminals(page, views.terminals, Object.values(views), open);
    const editorId = terminalId(slot, EDITOR_INDEX);
    page.editor = buildPane(views.nvim, editorId, page, EDITOR_INDEX);
    panesById.set(editorId, page.editor);
    page.board = createBoardView({
      projectPath: project.path,
      slot,
      bridge: options.bridge,
      onChanged: options.onChanged,
      // A slot each, so one project's board never clears another one's failure.
      onError: (message) => options.onError(`board:${slot}`, message),
      onNotice: (message) => options.onNotice(`board:${slot}`, message),
      worktrees: options.worktrees,
      askingPanes: () => new Set(page.panes.filter((pane) => isRinging(pane.bell) || pane.mark === 'blocked').map((pane) => pane.index)),
      binding: (actionName) => bindingName(options.settings(), actionName),
    });
    views.board.append(page.board.element);
    page.notes = createNotesView({
      bridge: options.bridge,
      projectPath: project.path,
      // A slot each, like the board's, so one project's notes never clear another one's failure.
      onError: (message) => options.onError(`notes:${slot}`, message),
    });
    page.ink = createInkView({
      bridge: options.bridge,
      projectPath: project.path,
      // Its own slot beside the text's, so a failure of one page is not cleared by the other's success.
      onError: (message) => options.onError(`ink:${slot}`, message),
      binding: (actionName) => bindingName(options.settings(), actionName),
    });
    // Hidden until the toggle key asks for it: see showNotesPage.
    page.ink.element.hidden = true;
    views.notes.append(page.notes.element, page.ink.element);
    page.browser = createBrowserView({
      bridge: options.bridge,
      projectPath: project.path,
      onError: (message) => options.onError(`browser:${slot}`, message),
      onNotice: (message) => options.onNotice(`browser:${slot}`, message),
      onChanged: options.onChanged,
      binding: (actionName) => bindingName(options.settings(), actionName),
    });
    views.browser.append(page.browser.element);
    page.files = createFilesView({
      bridge: options.bridge,
      projectPath: project.path,
      edit: (path) => options.openFile(page, MAIN_INDEX, { path, start: 0, end: 0 }),
      hasEditor: () => options.hasEditor(page.project.path),
      openFileInCode: options.openFileInCode,
      onError: (message) => options.onError(`files:${slot}`, message),
      onChanged: options.onChanged,
    });
    views.files.append(page.files.element);
    return page;
  }

  // Main on the left, full height, `views` to its right; in the terminals one, the workers in a list that
  // scrolls once there are more than fit. The button that opens another one is in the title row, so it
  // costs the list no row.
  // Main is the page's Claude session, its history read now so it is there the first time you look.
  function fillTerminals(page: Page, terminals: HTMLElement, views: readonly HTMLElement[], open: readonly number[]): void {
    const { slot } = page;
    page.workers = document.createElement('div');
    page.workers.className = 'workers';
    terminals.append(page.workers);
    for (const index of open) addPane(page, index);
    // Built with the page as the editor is, so what a kept shell printed has somewhere to land; started
    // the first time it is shown.
    const panelId = terminalId(slot, PANEL_INDEX);
    page.panel = buildPane(options.panelElement, panelId, page, PANEL_INDEX);
    // Hidden until the panel shows it: a page built behind the one in front shares its element, and would
    // cover the shell being typed in.
    page.panel.element.hidden = true;
    panesById.set(panelId, page.panel);
    const chat = chatFor(page, slot, terminalId(slot, MAIN_INDEX));
    page.chat = chat;
    // A card with a header like the panes beside it.
    const name = paneHeader(frameLabel(MAIN_INDEX, terminalId(slot, MAIN_INDEX)), undefined, () => page.chat?.focus());
    mainNamesBySlot.set(slot, name);
    addSides(page, [name, chat.element], views, options.onChanged).main.addEventListener('focusin', () => arrived(page, MAIN_INDEX));
    drawArrangement(page);
    drawDots();
    chat.open();
  }

  // Called again on a page that has terminals, it drops them first: the manager's, on a host change.
  function addTerminals(page: Page): void {
    const hadFocus = page.sides?.frame.contains(document.activeElement) ?? false;
    if (page.sides) {
      discardPanes(page.slot);
      page.sides.frame.remove();
      page.panes = [];
      page.panel = null;
      page.focused = MAIN_INDEX;
      // Another machine's workers: this one's places and heights are not theirs.
      page.layout = keepOpen(page.layout, []);
    }
    const view = makeView('terminals', page.mode);
    page.views.terminals = view;
    fillTerminals(page, view, [view], []);
    if (hadFocus) focusTerminals(page);
  }

  return { build: buildPage, syncPanes, addTerminals };
}
