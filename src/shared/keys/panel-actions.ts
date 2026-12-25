import type { ActionEntry } from './actions';

// The terminal panel's keys (panes-decision-10), in a file of their own beside the drawer's; ACTIONS
// spreads them in after those.
export const PANEL_ACTIONS: ActionEntry[] = [
  // Cmd+J on the mac, as VS Code has it: xterm sends no bytes for Cmd with a letter, and the menu bar
  // has no item on it. Off a mac Ctrl+J is taken by the pane itself, a line feed: Enter to a shell, a
  // new line in Claude Code's prompt. Ctrl+Shift+J is needs-you-next's, so it is Shift on the key
  // VS Code's own panel has there, Ctrl+`, which is the scrollback's here. xterm sends nothing for it
  // either (keys-decision-8).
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
