import type { Action } from '../../shared/keys/actions';
import type { Mode } from '../../shared/keys/modes';
import type { Side } from '../../shared/panes/page-sides';

// Where the window is: the page in front, by its slot, the view it shows and the side with the keyboard.
export type Screen = { slot: number; mode: Mode; side: Side };

// These see to the keyboard themselves: a browser command gives it back or keeps the address bar, the
// drawer and the terminal panel take it, and the project list opens only once main has answered, wanting it then.
const TAKES_KEYBOARD: ReadonlySet<Action['kind']> = new Set<Action['kind']>(['browser', 'project-drawer', 'panel-toggle', 'project-picker']);

// Main gives the window the keyboard to send it a key pressed in a web page. A key that left you on the
// same screen with no sheet up gives it back, or what you type next goes nowhere. Asked of what the
// key did rather than which it was: Ctrl+9 changes the screen only when there is a ninth tab.
export function returnsToWebPage(action: Action, before: Screen, after: Screen, sheetUp: boolean): boolean {
  return !sheetUp && !TAKES_KEYBOARD.has(action.kind) && before.slot === after.slot && before.mode === after.mode && before.side === after.side;
}
