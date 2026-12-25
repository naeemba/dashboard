import type { ActionEntry } from './actions';
import { DRAWER_TOOLS, type DrawerToolId } from '../drawer/drawer';

// The drawer's keys, in a file of their own because actions.ts is past its 600-line ceiling; ACTIONS
// spreads them in after project-close. One opens or closes the drawer on the tool it last showed, and
// each tool in DRAWER_TOOLS has a row of its own, so a new tool gets its key with nothing added here.
export const drawerToolAction = (tool: DrawerToolId): string => `project-drawer-${tool}`;

// What Explorer's keys for a branch ask of it (explorer-changes.ts), each a row over its tree too: the
// folder it shows, the changed files alone, the comments sent, VS Code.
export type ExplorerCommand = 'place' | 'only' | 'send' | 'code';

function explorerKey(command: ExplorerCommand, name: string, description: string, binding: string): ActionEntry {
  return { name: `explorer-${name}`, description, group: 'projects', scope: 'explorer', action: { kind: 'explorer', command }, mac: binding, other: binding };
}

export const DRAWER_ACTIONS: ActionEntry[] = [
  // Shift for the reason worktrees gives: bare Ctrl+D is end-of-file in every shell.
  {
    name: 'project-drawer', description: "Open or close the drawer of this page's sessions and files",
    group: 'projects', scope: 'global',
    action: { kind: 'project-drawer' }, mac: 'Ctrl+Shift+D', other: 'Ctrl+Shift+D',
  },
  ...DRAWER_TOOLS.map((tool): ActionEntry => ({
    name: drawerToolAction(tool.id), description: `Open the drawer on ${tool.label}, or close it there`,
    group: 'projects', scope: 'global',
    action: { kind: 'project-drawer', tool: tool.id }, mac: tool.key, other: tool.key,
  })),
  // The twins of a drag of the drawer's edge, heard while the drawer has the keyboard: the keys that
  // grow and shrink a pane, which the window's lookup does not hear then.
  {
    name: 'drawer-wider', description: 'Make the drawer wider', group: 'projects', scope: 'drawer',
    action: { kind: 'drawer-resize', step: 1 }, mac: 'Alt+=', other: 'Alt+=', shiftToo: true,
  },
  {
    name: 'drawer-narrower', description: 'Make the drawer narrower', group: 'projects', scope: 'drawer',
    action: { kind: 'drawer-resize', step: -1 }, mac: 'Alt+-', other: 'Alt+-',
  },
  // Explorer's own, matched by the drawer while its filter has the keyboard; Alt, as the filter types a
  // bare or shifted letter.
  {
    name: 'explorer-show-ignored', description: 'In Explorer, list or leave out the files git ignores',
    group: 'projects', scope: 'explorer',
    action: { kind: 'explorer-show', setting: 'showIgnored' }, mac: 'Alt+Shift+I', other: 'Alt+Shift+I',
  },
  {
    name: 'explorer-show-hidden', description: 'In Explorer, list or leave out dot files',
    group: 'projects', scope: 'explorer',
    action: { kind: 'explorer-show', setting: 'showHidden' }, mac: 'Alt+.', other: 'Alt+.',
  },
  explorerKey('place', 'place', 'In Explorer, show the project checkout or one of its worktrees', 'Alt+W'),
  explorerKey('only', 'changed-only', 'In Explorer, list the branch\'s changed files alone, or every file', 'Alt+C'),
  explorerKey('send', 'send-comments', 'In Explorer, send your comments on the branch to its agent', 'Alt+S'),
  explorerKey('code', 'open-code', 'In Explorer, open the highlighted file or the folder in VS Code', 'Alt+V'),
];
