import type { Page } from '../app/page';
import { edgeSize } from '../app/edge-size';
import { addResizeEdge } from '../app/resize-edge';
import { startsWhenShown } from '../../shared/panes/terminals';
import { fitPanes } from './pane';
import { keyboardAfterHide } from './panel-keyboard';

// The terminal panel: a shell of the project in front, slid up from the foot of the window over
// whichever of its views is showing (panes-decision-10). page.ts builds a page's shell pane with the
// page and puts it in `element`; this shows the one of the page in front and moves the keyboard.
//
// A child of the body, so the browser's web page goes away under it (browser-rule-1), and first on it
// after the app's own regions, so every dialog opened later is drawn over it.
export type TerminalPanelPorts = {
  page(): Page;
  // pane.restart: refused by main, and nothing lost, when the shell already runs.
  start(paneId: string): void;
  // The keyboard to the page in front, when what had it before the panel has gone.
  focusPage(): void;
};

export type TerminalPanel = {
  element: HTMLElement;
  toggle(): void;
  show(): void;
  // Going to another view or page puts it away; its shell runs on.
  hide(): void;
  // The keyboard back in the panel when a dialog opened from it closes. False when it was not there.
  takeBack(): boolean;
  resize(step: 1 | -1): void;
  // `draw` builds the terminals of a page again, as a host change does the manager's: the shell shown was
  // the other machine's, so the panel goes away, and a keyboard in it goes to the page.
  redrawn(draw: () => void): void;
};

export function createTerminalPanel(ports: TerminalPanelPorts): TerminalPanel {
  const element = document.createElement('section');
  element.id = 'terminal-panel';
  element.hidden = true;
  document.body.append(element);
  const resize = addResizeEdge({
    parent: element, className: 'terminal-panel-edge', storageKey: 'terminal-panel-height', property: '--terminal-panel-height',
    size: edgeSize({ start: 320, min: 120, step: 40, maxShare: 0.8 }),
    room: () => window.innerHeight,
    drawn: () => element.offsetHeight,
    sizeAt: (pointer) => element.getBoundingClientRect().bottom - pointer.clientY,
    resized: fitShown,
  });

  // Whether the keyboard is the panel's, a dialog over it aside: it moves only between the two.
  let held = false;
  let before: HTMLElement | null = null;
  document.addEventListener('focusin', ({ target }) => {
    if (target instanceof Element && target.closest('.page, #terminal-panel')) held = element.contains(target);
  });

  function fitShown(): void {
    const { panel } = ports.page();
    if (panel) fitPanes([panel]);
  }

  function hide(): void {
    element.hidden = true;
    held = false;
    before = null;
  }

  function show(): void {
    // A project whose folder has gone has no shell to show, as it has no views.
    const { panel } = ports.page();
    if (!panel) return;
    if (element.hidden) before = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    for (const pane of element.querySelectorAll<HTMLElement>(':scope > .pane')) pane.hidden = pane !== panel.element;
    element.hidden = false;
    // Measured before it starts, so the shell is born at the size it is drawn.
    fitShown();
    // A shell the pane host kept through a restart has printed its screen by now.
    if (startsWhenShown({ started: panel.lastPrintedAt > 0, exited: panel.exited })) ports.start(panel.id);
    panel.terminal.focus();
  }

  function toggle(): void {
    if (element.hidden) return show();
    const back = before;
    const keyboard = keyboardAfterHide(held, back !== null && back.isConnected && back.checkVisibility({ visibilityProperty: true }));
    hide();
    if (keyboard === 'element') back?.focus();
    if (keyboard === 'page') ports.focusPage();
  }

  function takeBack(): boolean {
    if (!held) return false;
    ports.page().panel?.terminal.focus();
    return true;
  }

  function redrawn(draw: () => void): void {
    const typing = element.contains(document.activeElement);
    hide();
    draw();
    if (typing) ports.focusPage();
  }

  return { element, toggle, show, hide, takeBack, resize, redrawn };
}
