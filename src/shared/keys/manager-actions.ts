import type { ActionEntry } from './actions';
import { ARROW_KEYS } from './list-section-actions';

// The keys of the manager's list, in a file of their own because actions.ts is at its 600-line
// ceiling; ACTIONS spreads them in where they were.

const SELECT_DESCRIPTIONS = {
  up: 'Move the selection up', down: 'Move the selection down',
  right: "Move into the preview's answers, or a project's terminals and worktrees", left: 'Move back to the list',
};

export const MANAGER_ACTIONS: ActionEntry[] = [
  // Bare arrows and a bare Enter, which only this screen hears. The manager does take typing — a
  // character on a waiting row goes to that pane's shell — and these keys are safe from it because the
  // window's one lookup matches them first and stops them here. A bare key added to this group is a
  // key the manager can no longer send, so add one only if it should never reach a pane.
  // Right and Left go into the preview's answers, or a project's terminals and worktrees, and back
  // out, only while it has some (preview.ts).
  ...(['up', 'down', 'right', 'left'] as const).map((direction): ActionEntry => ({
    name: `manager-select-${direction}`, description: SELECT_DESCRIPTIONS[direction],
    group: 'manager', scope: 'manager',
    action: { kind: 'manager-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'manager-open', description: "Walk a project's terminals and worktrees in the preview, go to the one walked to, or give the preview's answer",
    group: 'manager', scope: 'manager', action: { kind: 'manager-open' }, mac: 'Enter', other: 'Enter',
  },
  // Backspace rather than a letter: a bare letter here is a key the manager can no longer send to a
  // waiting pane, and Backspace is not a character anyone answers a question with. It asks before
  // removing anything — worktree-removal.ts says what.
  {
    name: 'manager-remove', description: 'Remove the selected worktree',
    group: 'manager', scope: 'manager', action: { kind: 'manager-remove' },
    mac: 'Backspace', other: 'Backspace',
  },
  // Bare letters, so neither can be typed from here into a waiting shell; a Claude screen answers with
  // a digit, and Enter takes you to a shell that wants a Z.
  {
    name: 'manager-snooze', description: 'Snooze the selected Needs you row until it changes or an hour passes',
    group: 'manager', scope: 'manager', action: { kind: 'manager-snooze' }, mac: 'Z', other: 'Z',
  },
  {
    name: 'manager-wake', description: 'Show every snoozed Needs you row again',
    group: 'manager', scope: 'manager', action: { kind: 'manager-wake' }, mac: 'Shift+Z', other: 'Shift+Z',
  },
  // With Alt, as a bare Q is a key a waiting shell's pager wants.
  {
    name: 'manager-queue', description: 'Unfold or fold the starts and jobs waiting and running under the status line',
    group: 'manager', scope: 'manager', action: { kind: 'manager-queue' }, mac: 'Alt+Q', other: 'Alt+Q',
  },
];
