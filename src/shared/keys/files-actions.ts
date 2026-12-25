import type { ActionEntry } from './actions';

// The Files view's own keys, in a file of their own because actions.ts is at its 600-line ceiling;
// ACTIONS spreads them in at its end. Heard on the Files view only, so they share the browser's keys,
// which are heard on its own view only. What each does is files-view.ts's.
export type FilesCommand = 'tab-next' | 'tab-previous' | 'tab-close' | 'tab-reopen' | 'open-code';

function filesKey(command: FilesCommand, description: string, mac: string, other: string): ActionEntry {
  return { name: `files-${command}`, description, group: 'files', scope: 'files', action: { kind: 'files', command }, mac, other };
}

export const FILES_ACTIONS: ActionEntry[] = [
  filesKey('tab-next', 'Next file tab', 'Ctrl+Tab', 'Ctrl+Tab'),
  filesKey('tab-previous', 'Previous file tab', 'Ctrl+Shift+Tab', 'Ctrl+Shift+Tab'),
  filesKey('tab-close', 'Close this file tab', 'Cmd+W', 'Ctrl+W'),
  filesKey('tab-reopen', 'Open the last closed file tab again', 'Cmd+Shift+T', 'Ctrl+Shift+T'),
  // Explorer's key for the same.
  filesKey('open-code', 'Open this file in VS Code', 'Alt+V', 'Alt+V'),
];
