import type { Action, ActionEntry } from './actions';

// The diff panel's keys (drawer-decision-15): the changes of a worker's branch, to the right of the terminals.
// The one that opens it is heard everywhere; the rest while the panel has the keyboard. What walks its
// lines is bare letters, which its comment box types, so those are the panel's own (diff-rows.ts).
export type DiffCommand = 'toggle' | 'leave' | 'code' | 'wider' | 'narrower';

// What the panel hears while it has the keyboard: its own keys, the global ones, and the numbered keys that go
// to main or a worker. Never the rest of the terminals view, whose Claude screen would stop its turn
// on the Escape that closes a comment box.
export const diffHears = ({ scope, action }: { scope: string; action: Action }): boolean => scope === 'global' || scope === 'diff' || action.kind === 'terminal-focus';

function diffKey(command: DiffCommand, description: string, mac: string, other = mac): ActionEntry {
  return { name: `diff-${command}`, description, group: 'diff', scope: command === 'toggle' ? 'global' : 'diff', action: { kind: 'diff', command }, mac, other };
}

export const DIFF_ACTIONS: ActionEntry[] = [
  // Why these two keys: keys-decision-9.
  diffKey('toggle', 'Show or hide the changes of the focused worker\'s branch beside it', 'Cmd+D', 'Ctrl+Shift+R'),
  diffKey('leave', 'From the changes back to the pane beside them, which leaves them open', 'Alt+H'),
  diffKey('code', 'Open the file the keys are on in VS Code, at the line', 'Alt+V'),
  // The twins of a drag of the panel's edge: the keys that grow and shrink a pane, not heard then.
  { ...diffKey('wider', 'Make the changes wider', 'Alt+='), shiftToo: true },
  diffKey('narrower', 'Make the changes narrower', 'Alt+-'),
];
