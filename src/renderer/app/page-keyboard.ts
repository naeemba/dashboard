import { focusedBox } from '../chat/chat-line-editing';
import type { ChatView } from '../chat/chat-view';
import type { KeyScreen } from '../../shared/keys/lookup';
import { isProjectPage } from '../../shared/manager/manager';
import { canStandAlone, sideWithKeyboard, standsBesideMain, workerToLandOn, type Side } from '../../shared/panes/page-sides';
import { MAIN_INDEX, isWorker } from '../../shared/panes/terminals';
import type { Settings } from '../../shared/settings/settings';
import { fitPanes, focusPane, type Pane } from '../panes/pane';
import { drawArrangement } from '../panes/pane-arrangement-view';
import type { Page } from './page';
import { showSides } from './page-sides-view';

// Where the keyboard is on a page, and what moves it between main and the view.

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

// Whether main has a place beside the page's view, on screen or collapsed.
export const hasMainBeside = (page: Page): boolean => page.chat !== null && standsBesideMain(page.mode, isProjectPage(page));

// Whether main is on screen when this page is.
const mainIsShown = (page: Page): boolean => hasMainBeside(page) && !page.isMainCollapsed;

const openWorkers = (page: Page): number[] => page.panes.filter((pane) => !pane.folded).map((pane) => pane.index);

// Whether the page has a main that collapses at all: the manager's does not.
export const hasCollapsibleMain = (page: Page): boolean => isProjectPage(page) && page.chat !== null;

export const canCollapseMain = (page: Page): boolean => (
  hasCollapsibleMain(page) && canStandAlone(page.mode, openWorkers(page).length > 0)
);

// Main told it is on screen, which starts its agent the first time: never a collapsed one's.
export function showMain(page: Page): void {
  if (mainIsShown(page)) page.chat?.shown();
}

// Main out of sight with the view over its room, which then has the keyboard, or back beside it. Coming on
// screen starts its agent, which on a page behind the one in front is left to the arrival there
// (page-landing.ts).
export function setMainCollapsed(page: Page, isCollapsed: boolean): void {
  if (page.isMainCollapsed === isCollapsed) return;
  page.isMainCollapsed = isCollapsed;
  endZoom(page);
  showSides(page);
  fitPanes(page.panes);
  page.editor?.fit.fit();
  if (isCollapsed) takeSide(page, 'view');
  else if (!page.element.hidden) showMain(page);
}

export function keyboardSide(page: Page): Side {
  return sideWithKeyboard({ mode: page.mode, isProject: isProjectPage(page), hasMain: page.chat !== null }, page);
}

export const mainHasKeyboard = (page: Page): boolean => keyboardSide(page) === 'main';

// The page told where its keyboard is now: main, or a worker by its number. Says whether that is news. The
// keyboard itself is focusTerminals' to move, or has moved already. Every way to main comes through here, so
// here a collapsed one comes back, and a collapsed main never has the keyboard.
export function enterPane(page: Page, index: number): boolean {
  if (index === MAIN_INDEX) setMainCollapsed(page, false);
  const before = keyboardSide(page);
  const side: Side = index === MAIN_INDEX ? 'main' : 'view';
  const moved = page.focused !== index || page.side !== side;
  page.focused = index;
  page.side = side;
  if (isWorker(index)) page.lastWorker = index;
  if (keyboardSide(page) !== before) endZoom(page);
  return moved;
}

// The same for a side of the page. The workers' side is the worker last in. A folded one is passed over,
// since landing on it would open it, and with every worker folded, or none open, the keyboard is main's.
export function takeSide(page: Page, side: Side): boolean {
  if (side === 'main') return enterPane(page, MAIN_INDEX);
  if (page.mode === 'terminals') return enterPane(page, workerToLandOn(openWorkers(page), page.lastWorker));
  if (page.side === side) return false;
  page.side = side;
  endZoom(page);
  return true;
}

// With main collapsed only a worker can have the keyboard on the terminals, and with none open main comes back.
// Asked on the way in: the page may name main, or a worker that did not come back after a restart.
export function landCollapsedOnWorker(page: Page): void {
  if (page.isMainCollapsed && page.mode === 'terminals' && !focusedPane(page)) takeSide(page, 'view');
}

// The view's side taken by a press or by a frame of its own, neither of which is sure to take the keyboard
// out of main's box: left there, the letters typed next would still go to main.
export function leaveMainForView(page: Page): boolean {
  const typedIn = document.activeElement;
  if (typedIn instanceof HTMLElement && page.sides?.main.contains(typedIn)) typedIn.blur();
  return takeSide(page, 'view');
}

// Whether the letters typed go to main, or to nothing, as after a click on the status bar, rather than to the
// drawer or a panel.
export function isTypedInMain(page: Page): boolean {
  const typedIn = document.activeElement;
  return typedIn === null || typedIn === document.body || (page.sides?.main.contains(typedIn) ?? false);
}

// Whether a press in the view left the keyboard on nothing, as one on the margin round the notes does: the
// status bar would name the view while the letters typed next were lost. The workers' side is entered by a
// worker, so the gap between two is not a press in the view.
export const viewLostKeyboard = (page: Page): boolean => (
  page.mode !== 'terminals' && !mainHasKeyboard(page) && document.activeElement === document.body
);

// The screen the page's keyboard is on: main's, or a worker's run as one.
export function focusedChat(page: Page): ChatView | undefined {
  if (mainHasKeyboard(page)) return page.chat ?? undefined;
  return page.mode === 'terminals' ? focusedPane(page)?.screen : undefined;
}

// What a key pressed on the page is looked up by. A Claude screen's keys are heard while it holds the
// page's keyboard, and its box keeps the caret keys while it is typed in (keys-rule-3).
export function screenOf(page: Page, keys: Settings['keys']): KeyScreen {
  // The diff panel stands beside the terminals and leaves `focused` on the pane it was opened from.
  const diff = document.activeElement?.closest<HTMLElement>('.diff-panel') ?? undefined;
  const chat = diff === undefined ? focusedChat(page) : undefined;
  const panelFocused = panelHasKeyboard(page);
  return {
    keys, mode: page.mode, onManagerPage: !isProjectPage(page), project: page.project.path,
    chatFocused: chat !== undefined, mainFocused: mainHasKeyboard(page) && !panelFocused && diff === undefined,
    agentLacks: chat?.lacks?.() ?? null, inkShowing: page.inkShowing, panelFocused, diffFocused: diff !== undefined,
    boxTyping: focusedBox(diff ?? chat?.element) !== null,
  };
}

// A worker folded to its name, or opened again. The workers left open share the room, so every pane
// is measured again. A folded pane takes no keyboard: if the page named it, by key or by its button,
// the keyboard goes to main, or with main collapsed to another open worker, main coming back when that was
// the last. Asked of page.focused rather than document.activeElement, which the browser may already have
// blurred, and which is the body after a click on the status bar.
export function toggleFold(page: Page, index: number): void {
  const pane = page.panes.find((each) => each.index === index);
  if (!pane || !isWorker(index)) return;
  pane.folded = !pane.folded;
  pane.element.classList.toggle('folded', pane.folded);
  // The workers left open share its room, and an edge with no open worker below it goes dead.
  drawArrangement(page);
  fitPanes(page.panes);
  // Whichever takes the keyboard is focused without setting page.focused first: its focusin is what records the
  // arrival and redraws the status bar, and it skips both when the page already names it.
  if (pane.folded && page.focused === index) {
    const next = page.isMainCollapsed ? workerToLandOn(openWorkers(page), page.lastWorker) : MAIN_INDEX;
    if (next !== MAIN_INDEX) return focusPane(page.panes.find((each) => each.index === next));
    setMainCollapsed(page, false);
    if (page.chat) page.chat.focus();
    else page.focused = MAIN_INDEX;
  }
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

// Zooming is one class on the frame of the page's sides, and one more when it is main that grew; which
// worker is the CSS's to answer from what has the keyboard. Nothing is remembered across a restart — the panes come back as the grid they are.
// The fit is unconditional here, unlike the one in `buildPane`'s focus handler: on the way out of
// zoom the class is already gone, and the pane that shrank still has to be told.
export function toggleZoom(page: Page): void {
  // The CSS grows whichever pane holds the keyboard, so the key has to make sure one does. A click on
  // the status bar or on a pane's border leaves the keyboard on the body, and the class would then have
  // nothing to grow and the key would look broken. The class moves first so that the fit the focus
  // handler runs is already measuring the size the pane is going to keep. The other half is left alone
  // on purpose: such a click still drops the zoom off the screen until you press something, because the
  // zoomed pane is read from focus rather than remembered.
  const frame = page.sides?.frame;
  const isZoomed = frame?.classList.toggle('zoom') === true;
  frame?.classList.toggle('main-zoomed', isZoomed && mainHasKeyboard(page));
  showSides(page);
  focusTerminals(page);
  fitPanes(page.panes);
}

// Choosing a view or moving to the other side puts a zoomed pane back: it covers what you asked for.
export function endZoom(page: Page): void {
  const frame = page.sides?.frame;
  if (!frame?.classList.contains('zoom')) return;
  frame.classList.remove('zoom', 'main-zoomed');
  showSides(page);
  fitPanes(page.panes);
}
