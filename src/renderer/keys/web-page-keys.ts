import type { Action } from '../../shared/keys/actions';
import type { Mode } from '../../shared/keys/modes';

// Main gives the window the keyboard to send it a key pressed in a web page. A key that changed no
// screen gives it back, or what you type next goes nowhere: a zoom, the manager's foot, and the key of
// a view this page has not. A browser command and a move along the strip see to it themselves, and a
// dialog wants the keyboard.
const CHANGES_NO_SCREEN: ReadonlySet<Action['kind']> = new Set<Action['kind']>(['window-zoom', 'markets-refresh', 'markets-expand']);

export function returnsToWebPage(action: Action, hasView: (mode: Mode) => boolean): boolean {
  return CHANGES_NO_SCREEN.has(action.kind) || (action.kind === 'mode-set' && !hasView(action.mode));
}
