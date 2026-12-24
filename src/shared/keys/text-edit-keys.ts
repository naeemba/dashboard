import { parseBinding } from './binding';

// The keys a text box moves its caret, selects and deletes with, on any of the three systems. The union
// costs nothing: a key one system does not use (Ctrl+Left on a mac is Spaces, Cmd+Left off one is the
// Super key) never reaches the app there. Two of Ctrl, Cmd and Alt together move no caret anywhere, so
// a pane key can go there (iTerm2 and Warp use Cmd+Alt). Home, End, Page Up, Page Down and Delete are
// not here because no action can be bound to one: binding.ts has no name for them.
const CARET_CODES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Backspace']);

export function editsText(binding: string | null): boolean {
  const keystroke = binding === null ? null : parseBinding(binding);
  if (keystroke === null || !CARET_CODES.has(keystroke.code)) return false;
  return [keystroke.ctrl, keystroke.meta, keystroke.alt].filter(Boolean).length <= 1;
}
