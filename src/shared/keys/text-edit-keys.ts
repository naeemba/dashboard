import { parseBinding } from './binding';

// The keys a text box moves its caret, selects and deletes with, on macOS, Windows and Linux alike:
// an arrow, Home, End, Page Up or Down, Backspace or Delete, with Shift or not, and with at most one
// of Ctrl, Cmd and Alt. Cmd+Left is the line's start on a mac, Ctrl+Left a word back elsewhere,
// Alt+Left a word back on a mac, Cmd+Backspace the line before the caret. Taking the union rather
// than each system's own list costs nothing: the ones a system does not use (Ctrl+Left on a mac is
// Spaces, Cmd+Left off one is the Super key) never reach the app there anyway. Two of the three
// together move no caret anywhere, which is where a pane key can go (iTerm2 and Warp use Cmd+Alt).
const CARET_CODES = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Backspace', 'Delete',
]);

export function editsText(binding: string | null): boolean {
  const keystroke = binding === null ? null : parseBinding(binding);
  if (keystroke === null || !CARET_CODES.has(keystroke.code)) return false;
  return [keystroke.ctrl, keystroke.meta, keystroke.alt].filter(Boolean).length <= 1;
}
