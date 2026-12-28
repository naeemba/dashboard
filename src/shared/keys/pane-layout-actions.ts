import type { ActionEntry } from './actions';

// The terminals view's layout keys, zoom among them, in a file of their own because actions.ts is at its 600-line
// ceiling; ACTIONS spreads them in after the fold key. What they change is pane-arrangement.ts's.
export const PANE_LAYOUT_ACTIONS: ActionEntry[] = [
  // Alt+F, in the same family as the Alt keys that move between panes: Ctrl+F is the shell's
  // forward-char, so it cannot be taken. The cost is the shell's forward-word, which is the same cost
  // Alt+H/J/K/L already pay.
  {
    name: 'terminal-zoom', description: 'Zoom the pane to fill the page, and back',
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-zoom' }, mac: 'Alt+F', other: 'Alt+F', besideViews: true,
  },
  // The twins of the mouse's layout gestures (pane-arrangement-view.ts). Alt+= and Alt+- grow and
  // shrink the pane you are in: main's column wider or narrower, a worker taller or shorter against the
  // open one below it, or the one above at the bottom of the list (resizePartner). Grow takes Shift too,
  // so Alt and the key printed + grows, as Cmd+Plus zooms. Alt+Shift+K and J move a worker up and down
  // the list, the vim keys Alt+K and J walk it by. The cost in the pane is whatever the shell does with
  // those Esc sequences, as with Alt+Z.
  {
    name: 'terminal-grow', description: 'Grow this pane: main wider, a worker taller', group: 'terminals',
    scope: 'terminals', action: { kind: 'terminal-resize', step: 1 }, mac: 'Alt+=', other: 'Alt+=', shiftToo: true, besideViews: true,
  },
  {
    name: 'terminal-shrink', description: 'Shrink this pane: main narrower, a worker shorter', group: 'terminals',
    scope: 'terminals', action: { kind: 'terminal-resize', step: -1 }, mac: 'Alt+-', other: 'Alt+-', besideViews: true,
  },
  {
    name: 'terminal-reorder-up', description: 'Move this worker pane up the list', group: 'terminals',
    scope: 'terminals', action: { kind: 'terminal-reorder', step: -1 }, mac: 'Alt+Shift+K', other: 'Alt+Shift+K',
  },
  {
    name: 'terminal-reorder-down', description: 'Move this worker pane down the list', group: 'terminals',
    scope: 'terminals', action: { kind: 'terminal-reorder', step: 1 }, mac: 'Alt+Shift+J', other: 'Alt+Shift+J',
  },
];
