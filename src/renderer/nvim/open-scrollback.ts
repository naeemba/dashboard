import type { DashboardBridge } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import type { Page } from '../app/page';
import { focusedPane } from '../app/page-keyboard';
import { paneScrollback } from '../panes/pane';
import { sayHandover, type HandoverVoices } from './handover';

// Ctrl+`: the pane you are looking at, as a file in the project's nvim.
//
// Main is asked before the mode is switched, and the order matters on a cold editor: the switch is what
// starts nvim, and main is already waiting on the socket by the time it does, so the file is handed over
// the moment nvim is listening rather than a round trip later. On a warm editor it is the same tick
// either way.
export function openScrollback(bridge: DashboardBridge, page: Page, voices: HandoverVoices, showEditor: () => void): void {
  const pane = focusedPane(page);
  if (!pane) return;
  const sending = bridge.openScrollback(page.slot, page.focused, paneScrollback(pane.terminal));
  showEditor();
  sending.then(
    (answer) => sayHandover(answer, voices),
    (error: unknown) => voices.onError(`Could not open the scrollback: ${failureText(error)}`),
  );
}
