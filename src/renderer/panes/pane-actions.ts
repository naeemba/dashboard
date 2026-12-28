import { failureText } from '../../shared/errors/failure';
import { confirmOverlay } from '../app/overlay';
import type { Page } from '../app/page';
import { focusTerminals, toggleFold, toggleZoom, typedPane } from '../app/page-keyboard';
import { closeQuestion, paneLabel, paneName } from '../../shared/panes/terminals';
import { reorderFocused, resizeFocused } from './pane-arrangement-view';
import type { Action } from '../../shared/keys/actions';

// The terminals view's keys that act on the page you are on, one pane or the layout, and need nothing
// of the renderer's but a way to main, to the error line and to the save. Out of renderer.ts, which was
// past its 600-line ceiling.

export type PanePorts = {
  closePane(slot: number, index: number): Promise<void>;
  onError(owner: string, message: string): void;
  // A layout change, which the status redraw saves with the session.
  onChanged(): void;
};

export type PaneActionKind = 'terminal-zoom' | 'terminal-close' | 'terminal-fold' | 'terminal-copy' | 'terminal-paste';

// The layout keys, which carry a step.
export function runLayoutAction(page: Page, action: Extract<Action, { kind: 'terminal-resize' | 'terminal-reorder' }>, ports: PanePorts): void {
  if (action.kind === 'terminal-resize') resizeFocused(page, action.step, ports.onChanged);
  else reorderFocused(page, action.step, ports.onChanged);
}

export function runPaneAction(page: Page, kind: PaneActionKind, ports: PanePorts): void {
  switch (kind) {
    case 'terminal-zoom': return toggleZoom(page);
    case 'terminal-close': return closePane(page, page.focused, ports);
    case 'terminal-fold': return toggleFold(page, page.focused);
    // Nothing selected copies nothing, rather than emptying the clipboard you were about to paste from.
    // Wiring, not a decision: getSelection() returning '' is the whole rule, so it has no module or test.
    case 'terminal-copy': {
      const selection = typedPane(page)?.terminal.getSelection();
      if (selection) void navigator.clipboard.writeText(selection);
      return;
    }
    // paste() rather than input(): it wraps the text in bracketed-paste markers when the shell asked
    // for them, so a pasted line with a newline in it is not run on arrival.
    // The pane is taken at the keystroke, so a focus move before the clipboard answers cannot send
    // the paste to another shell.
    case 'terminal-paste': {
      const pane = typedPane(page);
      return void navigator.clipboard.readText().then((text) => pane?.terminal.paste(text));
    }
  }
}

// The close key and a worker's close button. A pane whose shell is still alive asks first, since closing
// stops whatever runs there; one whose shell has exited just goes. Main takes it off the list and every
// page's list follows; the keyboard goes back to main if it was there. The question took the keyboard
// and its sheet is gone either way, so the keyboard comes back to the pane before the answer is acted
// on: left on the body, the pane closing would not be seen to have had it, and nothing would take it.
export function closePane(page: Page, index: number, ports: PanePorts): void {
  const pane = page.panes.find((each) => each.index === index);
  if (!pane) return;
  const close = () => ports.closePane(page.slot, index)
    .catch((error: unknown) => ports.onError('pane', `Pane not closed: ${failureText(error)}`));
  const question = closeQuestion(paneLabel(index, undefined, paneName(pane)), pane.exited);
  if (question === null) return void close();
  void confirmOverlay(question, 'Enter closes it · Escape keeps it').then((yes) => {
    focusTerminals(page);
    if (yes) void close();
  });
}
