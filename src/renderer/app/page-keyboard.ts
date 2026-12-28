import { focusedBox } from '../chat/chat-line-editing';
import type { ChatView } from '../chat/chat-view';
import type { KeyScreen } from '../../shared/keys/lookup';
import { isProjectPage } from '../../shared/manager/manager';
import { sideWithKeyboard } from '../../shared/panes/page-sides';
import { MAIN_INDEX, isWorker } from '../../shared/panes/terminals';
import type { Settings } from '../../shared/settings/settings';
import { fitPanes, focusPane, type Pane } from '../panes/pane';
import { drawArrangement } from '../panes/pane-arrangement-view';
import type { Page } from './page';

// Where the keyboard is on a page, and what moves it between main and the workers. Out of page.ts, which
// builds the page and was at its 600-line ceiling.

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
