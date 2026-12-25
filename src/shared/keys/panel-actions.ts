import type { Action, ActionEntry } from './actions';

// What the terminal panel hears while it has the keyboard: its own keys, the global ones, and the three
// terminals keys that are about the shell typed in rather than the view. Never the screen under it: the
// board's bare D would delete a card, and Escape stop the Claude turn, while you type in the shell.
const SHELL_KEYS: ReadonlySet<Action['kind']> = new Set<Action['kind']>(['terminal-copy', 'terminal-paste', 'terminal-input']);
export const panelHears = ({ scope, action }: ActionEntry): boolean => scope === 'global' || scope === 'panel' || SHELL_KEYS.has(action.kind);

// The terminal panel's keys (panes-decision-10).
export const PANEL_ACTIONS: ActionEntry[] = [
  // Why these two keys: keys-decision-8.
  {
    name: 'panel-toggle', description: "Show or hide this project's terminal panel, over any view",
    group: 'projects', scope: 'global',
    action: { kind: 'panel-toggle' }, mac: 'Cmd+J', other: 'Ctrl+Shift+`',
  },
  // The twins of a drag of the panel's edge, heard while it has the keyboard: the keys that grow and
  // shrink a pane, which are the terminals view's and not heard then.
  {
    name: 'panel-taller', description: 'Make the terminal panel taller', group: 'projects', scope: 'panel',
    action: { kind: 'panel-resize', step: 1 }, mac: 'Alt+=', other: 'Alt+=', shiftToo: true,
  },
  {
    name: 'panel-shorter', description: 'Make the terminal panel shorter', group: 'projects', scope: 'panel',
    action: { kind: 'panel-resize', step: -1 }, mac: 'Alt+-', other: 'Alt+-',
  },
];
