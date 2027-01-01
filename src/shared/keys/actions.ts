import { projectPosition } from '../manager/manager';
import { isSection } from '../manager/manager-sections';
import type { NewPane } from '../panes/pane-kind';
import type { Mode } from './modes';
import type { Direction } from '../panes/terminals';
import { BROWSER_ACTIONS, type BrowserCommand } from './browser-actions';
import { ARROW_KEYS, LIST_SECTION_ACTIONS } from './list-section-actions';
import type { ZoomDirection } from '../app/zoom';
import { WINDOW_ZOOM_ACTIONS } from './window-zoom-actions';
import { DRAWER_ACTIONS, type ExplorerCommand } from './drawer-actions';
import { PANEL_ACTIONS, panelHears } from './panel-actions';
import { DIFF_ACTIONS, diffHears, type DiffCommand } from './diff-actions';
import type { DrawerToolId } from '../drawer/drawer';
import { PANE_LAYOUT_ACTIONS } from './pane-layout-actions';
import { NOTES_ACTIONS } from './notes-actions';
import { MANAGER_ACTIONS } from './manager-actions';
import { BOARD_ACTIONS } from './board-actions';
import { FILES_ACTIONS, type FilesCommand } from './files-actions';

// The readline keys of the Claude screen's boxes; chat-line-editing.ts holds what each does.
export type LineEdit = 'kill-word' | 'kill-line-start' | 'kill-line-end' | 'yank' | 'yank-pop';

// What a shortcut does once it has fired. The renderer answers the first three groups; the board view
// answers the board kinds. Moved here from shortcuts.ts so the table can name the action beside its key.
export type Action =
  | { kind: 'project-next' }
  | { kind: 'project-previous' }
  | { kind: 'project-jump'; index: number }
  | { kind: 'project-move'; index: number }
  | { kind: 'project-picker' }
  | { kind: 'project-last' }
  | { kind: 'project-drawer'; tool?: DrawerToolId }
  | { kind: 'explorer-show'; setting: 'showIgnored' | 'showHidden' }
  | { kind: 'explorer'; command: ExplorerCommand }
  | { kind: 'drawer-resize'; step: 1 | -1 }
  | { kind: 'panel-toggle' }
  | { kind: 'panel-resize'; step: 1 | -1 }
  | { kind: 'diff'; command: DiffCommand }
  | { kind: 'quick-open' }
  | { kind: 'help' }
  | { kind: 'settings' }
  | { kind: 'worktrees' }
  | { kind: 'whats-new' }
  | { kind: 'welcome' }
  | { kind: 'updates' }
  | { kind: 'window-zoom'; direction: ZoomDirection }
| { kind: 'needs-you-next' }
  | { kind: 'mode-set'; mode: Mode }
  | { kind: 'side-switch' }
  | { kind: 'main-collapse' }
  // A key heard and swallowed (lookup.ts's isIdle).
  | { kind: 'idle' }
  | { kind: 'terminal-focus'; index: number }
  | { kind: 'terminal-next' }
  | { kind: 'terminal-previous' }
  | { kind: 'terminal-move'; direction: Direction }
  | { kind: 'terminal-input'; data: string }
  | { kind: 'terminal-copy' }
  | { kind: 'terminal-paste' }
  | { kind: 'terminal-zoom' }
  | { kind: 'terminal-add'; pane: NewPane }
  | { kind: 'terminal-close' }
  | { kind: 'terminal-fold' }
  | { kind: 'terminal-resize' | 'terminal-reorder'; step: 1 | -1 }
  | { kind: 'terminal-scrollback' }
  | { kind: 'terminal-name' }
  | { kind: 'terminal-file-hints' }
  | { kind: 'board-select'; direction: Direction }
  | { kind: 'board-move'; direction: Direction }
  | { kind: 'board-attach' }
  | { kind: 'board-detach' }
  | { kind: 'board-edit'; field: 'title' | 'notes' | 'branch' | 'pullRequest' | 'assignee' | 'comment' }
  | { kind: 'board-open' }
  | { kind: 'board-instruction' }
  | { kind: 'board-run' }
  | { kind: 'board-column' }
  | { kind: 'board-column-add' }
  | { kind: 'board-search' }
  | { kind: 'board-add' }
  | { kind: 'board-delete' }
  | { kind: 'board-priority' }
  | { kind: 'board-sort' }
  | { kind: 'board-filter' }
  | { kind: 'board-filter-reset' }
  | { kind: 'board-display' }
  | { kind: 'board-undo' }
  | { kind: 'board-milestone-next' }
  | { kind: 'board-milestone-pick' }
  | { kind: 'board-milestone-set' }
  | { kind: 'board-mark' }
  | { kind: 'cards-project'; direction: 'previous' | 'next' }
  | { kind: 'manager-select'; direction: Direction }
  | { kind: 'manager-open' }
  | { kind: 'manager-remove' }
  | { kind: 'manager-snooze' }
  | { kind: 'manager-wake' }
  | { kind: 'manager-queue' }
  | { kind: 'project-close' }
  | { kind: 'section-move'; direction: 'previous' | 'next' }
  | { kind: 'markets-refresh' }
  | { kind: 'markets-expand' }
  | { kind: 'log-select'; direction: 'up' | 'down' }
  | { kind: 'log-open' }
  | { kind: 'log-copy' }
  | { kind: 'log-filter-reset' }
  | { kind: 'queues-select'; direction: 'up' | 'down' }
  | { kind: 'queues-open' }
  | { kind: 'queues-withdraw' }
  | { kind: 'feedback-select'; direction: 'up' | 'down' }
  | { kind: 'feedback-open' }
  | { kind: 'feedback-link' }
  | { kind: 'feedback-tick' }
  | { kind: 'feedback-filter'; filter: 'level' | 'kind' | 'project' | 'triage' }
  | { kind: 'feedback-filter-reset' }
  | { kind: 'pages-select'; direction: 'up' | 'down' }
  | { kind: 'pages-activate' }
  | { kind: 'more-select'; direction: 'up' | 'down' }
  | { kind: 'more-open' }
  | { kind: 'notes-ink-toggle' }
  | { kind: 'ink'; command: InkCommand }
  | { kind: 'chat'; command: ChatCommand }
  | { kind: 'chat-edit'; edit: LineEdit }
  | { kind: 'browser'; command: BrowserCommand }
  | { kind: 'files'; command: FilesCommand };

// What the handwriting page's own keys ask of it. One action kind for all of them, answered by the ink
// view, so the renderer passes them on without a case each.
export type InkCommand = 'pen' | 'eraser' | 'color' | 'width' | 'undo' | 'clear';

// What the Claude screen's own keys ask of it. One action kind for all of them, answered by the chat
// view, so the renderer passes them on without a case each.
export type ChatCommand = 'select-up' | 'select-down' | 'unfold' | 'summary' | 'image' | 'copy' | 'copy-rich' | 'copy-markdown' | 'link' | 'link-menu' | 'interrupt' | 'model' | 'permission-mode' | 'new' | 'suggestion' | 'needs' | 'needs-fold' | 'task-select' | 'task-stop' | 'task-background' | 'agents' | 'workflow' | 'history' | 'editor' | 'stash' | 'fast' | 'workers' | 'workers-withdraw' | 'context' | 'usage' | 'refresh-usage' | 'attachments';

// Which screens hear the key. `global` is heard everywhere, including while a shell has the keyboard.
// `terminals`, `board`, `manager`, `command`, `log`, `queues` and `feedback` are each heard only on
// their own screen, so the board's bare `D` never reaches a terminal.
//
// `manager-page` is the one that is not a mode: it means any section of the manager, whichever of its
// views is showing. The strip keys need it, because they have to work on all of them and an action
// may name only one scope — two rows sharing a binding is what this app already treats as a
// hand-edited settings file. It cannot be answered from the mode alone, because `board` is a mode the
// manager shares with every project, so `hears` is told which page you are on.
//
// `notes` is a mode, heard on a project's notes screen. `ink` is not: it
// is the handwriting page of that screen, heard only while that page is the one showing, which only the
// renderer knows — the same way it alone knows whether the Claude screen holds the keyboard.
//
// `workers` is the Claude screen's workers popup. The window's lookup never hears it, as no mode is
// called that: the popup owns the keyboard while it is up and matches its own row itself, so its key
// may be a bare letter a prompt would otherwise type. `explorer` and `drawer` are the drawer's own the
// same way, matched by drawer-view.ts while it holds the keyboard: Explorer's only on that tool,
// the drawer's on either.
//
// `panel` is the terminal panel's, which lies over whichever screen is in front: what it hears while
// it has the keyboard is not this scope alone but panelHears's answer. `diff` is the diff panel's the
// same way, beside the terminals, and diffHears's answer.
export type ActionScope =
  'global' | 'terminals' | 'board' | 'manager' | 'log' | 'queues' | 'feedback' | 'pages' | 'more' | 'notes' | 'claude' | 'manager-page' | 'ink' | 'browser'
  | 'workers' | 'files' | 'explorer' | 'drawer' | 'panel' | 'diff';

// The scopes whose view matches its own keys while it has the keyboard, never the window's lookup.
export function isSelfMatched(scope: ActionScope): scope is 'workers' | 'explorer' | 'drawer' {
  return scope === 'workers' || scope === 'explorer' || scope === 'drawer';
}

// Explorer is one of the drawer's tools, and the handwriting page is part of the notes screen.
const HEARD_TOGETHER: readonly (readonly ActionScope[])[] = [['drawer', 'explorer'], ['ink', 'notes']];

// Whether two scopes can be heard at the same moment. Scopes only: whether two rows want the same key
// is heardTogether's to say.
//
// Scopes are not a flat list of equals: `global` is heard everywhere, and `manager-page` covers the
// modes the manager shows.
export function scopesOverlap(one: ActionScope, other: ActionScope): boolean {
  if (one === 'global' || other === 'global' || one === other) return true;
  if (HEARD_TOGETHER.some((pair) => pair.includes(one) && pair.includes(other))) return true;
  if (one === 'manager-page') return isSection(other);
  return other === 'manager-page' && isSection(one);
}

// Whether two rows can be heard at the same moment, which is the whole of what "these two want the
// same key" means. It must agree with lookup.ts's heardOn, which decides whether a key fires: let
// them drift and the settings screen offers you a key that silently loses to another one, or warns
// about a clash that cannot happen. The Claude screen's rows are the exception, on purpose: see
// lookup.ts's chatShadow.
//
// Their scopes say it, but for the terminal panel's rows and the diff panel's: each hears a few of the
// terminals rows and not the others, so its Alt+= may be a pane's grow key and may not be the copy key.
export function heardTogether(one: ActionEntry, other: ActionEntry): boolean {
  return scopesOverlap(one.scope, other.scope)
    || (one.scope === 'panel' && panelHears(other)) || (other.scope === 'panel' && panelHears(one))
    || (one.scope === 'diff' && diffHears(other)) || (other.scope === 'diff' && diffHears(one));
}

// Which heading the help dialog and the settings screen list it under. Not the same thing as scope:
// help and settings answer from everywhere but belong under their own heading rather than Projects.
export type ActionGroup =
  'app' | 'modes' | 'projects' | 'terminals' | 'board' | 'notes' | 'manager' | 'log' | 'queues' | 'feedback' | 'pages' | 'more' | 'claude' | 'sections'
  | 'browser' | 'files' | 'diff';

export type ActionEntry = {
  // It is the key in settings.json, so renaming one is renaming a line in the user's file. A rename
  // needs a row in settings.ts's RENAMED_ACTIONS in the same change, or the key they bound stops
  // working and the shipped default takes over with nothing on screen saying so.
  name: string;
  // The sentence the help dialog prints, written for someone who has not been told.
  description: string;
  group: ActionGroup;
  scope: ActionScope;
  action: Action;
  // What it ships with, per platform. null means it ships unbound.
  mac: string | null;
  other: string | null;
  // The rows the help dialog may print as one, and the sentence it prints for them. Only the numbered
  // runs have these: nine rows saying "Jump to tab 4" is not a help dialog, it is a list.
  family?: string;
  familyDescription?: string;
  // Heard with Shift held as well, when no row has that keystroke: Cmd+= is also Cmd+Plus, the same
  // key with Shift on a US keyboard. Only for a row whose Shift spelling means the same thing.
  shiftToo?: true;
  // A terminals key that works in main with no workers beside it: the line, the zoom, the letters on its
  // file links, the move to the view. The others do nothing there (lookup.ts's isIdle).
  besideViews?: true;
};

const DIRECTIONS: Direction[] = ['left', 'down', 'up', 'right'];
// Option+H/J/K/L, the vim directions, in the same order as DIRECTIONS above.
const VIM_KEYS: Record<Direction, string> = { left: 'H', down: 'J', up: 'K', right: 'L' };

function range(count: number): number[] {
  return Array.from({ length: count }, (_value, index) => index + 1);
}

// A flat list of rows. It is data, so its length is not a design smell — the file-size rule already
// says so — and every consumer reads it rather than writing its own copy.
//
// One thing to know before picking a mac default: Ctrl with an arrow belongs to macOS. Ctrl+Up is
// Mission Control and Ctrl+Down is Application windows, both on out of the box, and the system takes
// them before the app is told. A row that ships one on the mac side ships a key that does nothing
// until the person finds the settings screen. Cmd with an arrow is free.
//
// Ctrl with a digit is the same shortcut one setting away. macOS ships Switch to Desktop 1..9, and the
// project-jump rows below sit on those keys. `defaults read com.apple.symbolichotkeys` holds them as
// ids 118 upwards — but the plist on the machine this was checked on has been edited: ids 118..122
// carry modifier 1048576, which is Cmd, not the 262144 that means Ctrl, and only desktops 1 to 5 have
// an entry at all. Every one of them is off there, so nothing takes the keystroke on this machine, and
// the file cannot say what a stock mac does with Ctrl+1. Treat the clash as open. Tick Switch to
// Desktop in System Settings > Keyboard Shortcuts > Mission Control and that digit may slide the
// screen to another desktop instead of jumping to the tab, with nothing in the app to blame. The
// escape is the settings screen, which rebinds the row; the swap the arrows made is not available,
// because Cmd with a digit is already terminal-focus here.
export const ACTIONS: readonly ActionEntry[] = [
  {
    name: 'project-picker', description: 'Open the project list', group: 'projects', scope: 'global',
    action: { kind: 'project-picker' }, mac: 'Ctrl+S', other: 'Ctrl+S',
  },
  {
    name: 'project-last', description: 'Back to the last tab', group: 'projects', scope: 'global',
    action: { kind: 'project-last' }, mac: 'Ctrl+O', other: 'Ctrl+O',
  },
  {
    name: 'project-next', description: 'Next tab', group: 'projects', scope: 'global',
    action: { kind: 'project-next' }, mac: 'Cmd+]', other: 'Ctrl+]',
  },
  {
    name: 'project-previous', description: 'Previous tab', group: 'projects', scope: 'global',
    action: { kind: 'project-previous' }, mac: 'Cmd+[', other: 'Ctrl+[',
  },
  ...range(9).map((number): ActionEntry => ({
    // Counted the way the tab strip is, where tab 1 is the manager rather than a project.
    name: `project-jump-${number}`, description: `Jump to tab ${number}`,
    group: 'projects', scope: 'global',
    action: { kind: 'project-jump', index: number - 1 },
    mac: `Ctrl+${number}`, other: `Ctrl+${number}`,
    family: 'project-jump', familyDescription: 'Jump to a tab',
  })),
  ...range(9).map((number): ActionEntry => {
    const index = number - 1;
    return {
      name: `project-move-${number}`,
      // Where the key actually lands it, asked of the same function the move itself asks: the manager
      // owns tab 1, so the first two keys both land a project in tab 2 and both say so.
      description: `Move this project to tab ${projectPosition(index) + 1}`,
      group: 'projects', scope: 'global',
      action: { kind: 'project-move', index },
      mac: `Ctrl+Shift+${number}`, other: `Ctrl+Shift+${number}`,
      family: 'project-move', familyDescription: 'Move this project to that tab',
    };
  }),
  // Global, so it closes the project you are looking at — the page under the key, without going to a
  // list to point at it first.
  // Ctrl+Q on both platforms, rather than the Cmd+W every application closes a window with: this closes
  // a project, not the window, and the two are worth keeping apart.
  // The cost of taking it: Ctrl+Q is XON in a terminal, the key that starts output again after an XOFF,
  // and flow control is live in every pane here — `stty -a` inside one prints `ixon`, `stop = ^S`,
  // `start = ^Q`. You cannot type the stop key, because Ctrl+S is the project picker, but typing is not
  // the only way in: paste a block carrying a literal ^S — a copied terminal log, anything half-binary —
  // and it reaches the pty and stops the output, with the key that would start it again now closing the
  // project instead.
  // What makes that cheap rather than a wedged pane is `ixany`, on in that same line: any key resumes a
  // stopped pane, so it costs one keystroke. `ixany` is a macOS default and not a universal one, so a
  // platform that ships `-ixany` needs a different key here rather than the same `other: 'Ctrl+Q'`.
  {
    name: 'project-close', description: 'Close this project: its page and its shells',
    group: 'projects', scope: 'global',
    action: { kind: 'project-close' }, mac: 'Ctrl+Q', other: 'Ctrl+Q',
  },
  ...DRAWER_ACTIONS,
  ...PANEL_ACTIONS,
  // Global, so Ctrl+P opens the box from a focused shell or nvim too, at the cost of their own Ctrl+P:
  // the shell's previous command (Up does the same) and nvim's up a line and previous completion (k and
  // Up). keys-decision-6 says why the box wins.
  {
    name: 'quick-open', description: "Find one of this project's files by name and open it",
    group: 'projects', scope: 'global',
    action: { kind: 'quick-open' }, mac: 'Ctrl+P', other: 'Ctrl+P',
  },
  {
    name: 'help', description: 'Open this dialog', group: 'app', scope: 'global',
    action: { kind: 'help' }, mac: 'Ctrl+H', other: 'Ctrl+H',
  },
  {
    name: 'settings', description: 'Open the settings screen', group: 'app', scope: 'global',
    action: { kind: 'settings' }, mac: 'Ctrl+,', other: 'Ctrl+,',
  },
  // Shift on purpose. Bare Ctrl+W is backward-kill-word in bash, zsh and vim's insert mode, and this
  // is global scope, so binding it would take a key every pane uses all day. matchesBinding compares
  // every modifier, so the bare one matches nothing here and falls through to the shell.
  {
    name: 'worktrees', description: 'List the worktrees cards were shipped into',
    group: 'app', scope: 'global',
    action: { kind: 'worktrees' }, mac: 'Ctrl+Shift+W', other: 'Ctrl+Shift+W',
  },
  // Shift for the reason worktrees above gives. L for the list of what changed; the popup opens on
  // its own after an update, and this brings it back.
  {
    name: 'whats-new', description: "Show what changed in this build: the pull requests merged into it",
    group: 'app', scope: 'global',
    action: { kind: 'whats-new' }, mac: 'Ctrl+Shift+L', other: 'Ctrl+Shift+L',
  },
  // Shift for the reason worktrees above gives. I for introduction; Settings has a row for it too.
  {
    name: 'welcome', description: 'Walk through the first steps again: agent, project, freedom, workers and look',
    group: 'app', scope: 'global',
    action: { kind: 'welcome' }, mac: 'Ctrl+Shift+I', other: 'Ctrl+Shift+I',
  },
  // Shift for the reason worktrees above gives. J for jump: the next thing waiting on you, in any
  // open project, from wherever you are; the pane the top-right notice names first, while one is up.
  {
    name: 'needs-you-next', description: 'Go to the asking pane the top-right notice names, else the next thing waiting on you',
    group: 'app', scope: 'global',
    action: { kind: 'needs-you-next' }, mac: 'Ctrl+Shift+J', other: 'Ctrl+Shift+J',
  },
  // Shift for the reason worktrees above gives. G for get: U is IBus's Unicode entry on Linux, and the
  // dialog checks for a newer release when it opens, whatever the settings row says (docs/updates).
  {
    name: 'updates', description: 'Check for a newer release now, and update to it',
    group: 'app', scope: 'global',
    action: { kind: 'updates' }, mac: 'Ctrl+Shift+G', other: 'Ctrl+Shift+G',
  },
  ...WINDOW_ZOOM_ACTIONS,
  {
    name: 'mode-terminals', description: 'Terminals mode', group: 'modes', scope: 'global',
    action: { kind: 'mode-set', mode: 'terminals' }, mac: 'Ctrl+T', other: 'Ctrl+T',
  },
  {
    name: 'mode-nvim', description: 'nvim mode', group: 'modes', scope: 'global',
    action: { kind: 'mode-set', mode: 'nvim' }, mac: 'Ctrl+N', other: 'Ctrl+N',
  },
  {
    name: 'mode-board', description: 'Board mode', group: 'modes', scope: 'global',
    action: { kind: 'mode-set', mode: 'board' }, mac: 'Ctrl+B', other: 'Ctrl+B',
  },
  // Shift on purpose, and the same reasoning as worktrees above read the other way round. N is the
  // letter that names this mode, and Ctrl+N is nvim's — both the mode key and, once you are in nvim,
  // its autocomplete. Shift keeps the letter without taking either.
  //
  // It costs the pane nothing. xterm makes a control character for Ctrl with A-Z and refuses the
  // moment any other modifier is held, so Ctrl+Shift with a letter has always reached a pane as no
  // bytes at all — there is nothing here for this row to take away.
  {
    name: 'mode-notes', description: 'Notes mode', group: 'modes', scope: 'global',
    action: { kind: 'mode-set', mode: 'notes' }, mac: 'Ctrl+Shift+N', other: 'Ctrl+Shift+N',
  },
  // Shift for the reason mode-notes gives: Ctrl+B is the board's. B for browser.
  {
    name: 'mode-browser', description: 'Browser mode', group: 'modes', scope: 'global',
    action: { kind: 'mode-set', mode: 'browser' }, mac: 'Ctrl+Shift+B', other: 'Ctrl+Shift+B',
  },
  // Shift for the reason mode-notes gives, and O for open: F is Explorer's, the drawer tool that opens
  // a file here.
  {
    name: 'mode-files', description: 'Files mode', group: 'modes', scope: 'global',
    action: { kind: 'mode-set', mode: 'files' }, mac: 'Ctrl+Shift+O', other: 'Ctrl+Shift+O',
  },
  // Space, the widest key, for the move made most. It costs the pane nothing: xterm sends Ctrl+Space as a
  // null byte, and with Shift the same one, which nothing asks for by that name.
  {
    name: 'mode-other-side', description: 'Between main and the view beside it', group: 'modes', scope: 'global',
    action: { kind: 'side-switch' }, mac: 'Ctrl+Shift+Space', other: 'Ctrl+Shift+Space',
  },
  // Shift, as Ctrl+\ alone is the shell's quit signal.
  {
    name: 'mode-collapse-main', description: 'Collapse main, or bring it back', group: 'modes', scope: 'global',
    action: { kind: 'main-collapse' }, mac: 'Ctrl+Shift+\\', other: 'Ctrl+Shift+\\',
  },
  // The first is main and the rest count down the worker list, so 2 is the top worker whatever its
  // number; pane-layout.ts says why a position rather than a pane number. Past the eighth worker,
  // Alt+J/K walks the list.
  //
  // Ctrl+1..9 belongs to the projects on every platform, so off macOS these sit on Alt with a digit.
  // What that costs a pane is the shell's digit-argument, the count readline and zsh take before a
  // command, which almost nobody types on purpose.
  ...range(9).map((number): ActionEntry => ({
    name: `terminal-focus-${number}`,
    description: number === 1 ? 'Focus the main session' : `Focus worker ${number - 1} in the list`,
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-focus', index: number - 1 },
    mac: `Cmd+${number}`, other: `Alt+${number}`,
    family: 'terminal-focus', familyDescription: 'Focus main, then a worker by its place in the list',
  })),
  // A fresh worker pane, a shell in the project, or a Claude screen or an agent of yours there, at the
  // end of the list: the parts of the button above it. Shift for the reason mode-notes gives: Ctrl+Shift with
  // a letter reaches a pane as no bytes, so the keys cost the shell nothing.
  {
    name: 'terminal-add', description: 'Open a new terminal in a worker pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-add', pane: 'terminal' }, mac: 'Ctrl+Shift+T', other: 'Ctrl+Shift+T',
  },
  {
    name: 'terminal-add-claude', description: 'Open a new Claude screen in a worker pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-add', pane: 'claude' }, mac: 'Ctrl+Shift+A', other: 'Ctrl+Shift+A',
  },
  {
    name: 'terminal-add-agent', description: 'Open a new agent in a worker pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-add', pane: 'agent' }, mac: 'Ctrl+Shift+Y', other: 'Ctrl+Shift+Y',
  },
  {
    name: 'terminal-close', description: 'Close this worker pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-close' }, mac: 'Ctrl+Shift+X', other: 'Ctrl+Shift+X',
  },
  // Folded to its name, so the workers left open share its room. Alt+Z, in the Alt family with the
  // other pane keys; the cost in the pane is whatever the shell does with Esc Z, the same cost Alt+F,
  // Alt+N and Alt+O already pay.
  {
    name: 'terminal-fold', description: 'Fold this worker pane to its name, or open it again', group: 'terminals',
    scope: 'terminals', action: { kind: 'terminal-fold' }, mac: 'Alt+Z', other: 'Alt+Z',
  },
  ...PANE_LAYOUT_ACTIONS,
  {
    name: 'terminal-next', description: 'Next terminal', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-next' }, mac: 'Cmd+Right', other: 'Ctrl+Right',
  },
  {
    name: 'terminal-previous', description: 'Previous terminal', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-previous' }, mac: 'Cmd+Left', other: 'Ctrl+Left',
  },
  ...DIRECTIONS.map((direction): ActionEntry => ({
    name: `terminal-move-${direction}`, description: `Move to the pane ${direction}`,
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-move', direction },
    mac: `Alt+${VIM_KEYS[direction]}`, other: `Alt+${VIM_KEYS[direction]}`,
    ...(direction === 'right' ? { besideViews: true } : {}),
  })),
  // Ghostty sends Ctrl+U for Cmd+Backspace, so zsh kills the whole line. xterm.js sends a plain
  // backspace, which eats one character. Elsewhere Ctrl+U already reaches the shell on its own, so
  // there is nothing to stand in for and this ships unbound.
  {
    name: 'terminal-clear-line', description: "Clear the shell's current line",
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-input', data: '\x15' }, mac: 'Cmd+Backspace', other: null,
  },
  // Off a mac the page hears Ctrl+C before the Edit menu does, xterm sends it to the shell as ^C, and
  // the menu's copy never fires. Ctrl+Shift with a letter reaches a pane as no bytes (see mode-notes
  // above), so these are free to take. On a mac Cmd+C and Cmd+V already reach the menu first, and ship unbound here.
  {
    name: 'terminal-copy', description: "Copy the pane's selection", group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-copy' }, mac: null, other: 'Ctrl+Shift+C',
  },
  {
    name: 'terminal-paste', description: 'Paste into the pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-paste' }, mac: null, other: 'Ctrl+Shift+V',
  },
  // Ctrl+` costs the pane nothing, which is why it is a Ctrl key in a group of Alt ones. xterm makes a
  // control character for A-Z, space, 3-8 and the three bracket keys and for nothing else, so Ctrl with
  // a backquote already reaches the shell as no bytes at all — unlike Alt with a letter, which arrives
  // as an escape sequence something in the pane may want. macOS does not want it either: the only
  // system hotkey on that key is Cmd+`, which moves between an app's windows.
  // Alt+N, in the Alt family the other pane keys live in. Ctrl+N is nvim's mode key and its
  // autocomplete besides, so it cannot be taken. The cost in the pane is whatever the shell does with
  // Esc N, which is the same cost Alt+H/J/K/L and Alt+F already pay.
  {
    name: 'terminal-name', description: 'Name this pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-name' }, mac: 'Alt+N', other: 'Alt+N',
  },
  {
    name: 'terminal-scrollback', description: "Open this pane's scrollback in nvim",
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-scrollback' }, mac: 'Ctrl+`', other: 'Ctrl+`',
  },
  // Alt+O, for open, in the Alt family with the other pane keys. The cost in the pane is whatever the
  // shell does with Esc O, the same cost Alt+F and Alt+N already pay.
  {
    name: 'terminal-file-hints', description: 'Open a file path on the pane, or a file link on a Claude screen, where Settings has files open',
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-file-hints' }, mac: 'Alt+O', other: 'Alt+O', besideViews: true,
  },
  ...BOARD_ACTIONS,
  // The manager's board is its own board and every open project's stacked, and these say which of them the rest of
  // the keys reach. Board scope, because that screen is a board and hears what a board hears — so a
  // project's own board hears them too and has nowhere to go, the way a mode key does nothing on a
  // page with no such view.
  {
    name: 'cards-project-previous', description: 'The board above, on the manager',
    group: 'board', scope: 'board', action: { kind: 'cards-project', direction: 'previous' },
    mac: 'Cmd+Up', other: 'Ctrl+Up',
  },
  {
    name: 'cards-project-next', description: 'The board below, on the manager',
    group: 'board', scope: 'board', action: { kind: 'cards-project', direction: 'next' },
    mac: 'Cmd+Down', other: 'Ctrl+Down',
  },
  // The way back off the manager's board, which is the one board with a list behind it. Grouped with
  // the board keys rather than the mode keys so it is only printed on a board — the modes group is
  // printed on every screen, and Escape is not heard on any of the others.
  {
    name: 'mode-manager', description: "Back to the manager's list, from its board",
    group: 'board', scope: 'board', action: { kind: 'mode-set', mode: 'manager' },
    mac: 'Escape', other: 'Escape',
  },
  ...MANAGER_ACTIONS,
  ...NOTES_ACTIONS,
  // The strip along the top of the manager page. manager-page scope, because they have to work on all
  // its tabs and two of its screens — board and browser — are modes every project also has, and a
  // project's own must not hear these.
  //
  // Alt+H and Alt+L are the vim directions, the same two letters terminal-move already uses for left
  // and right. That is not a clash: those are terminals scope, where these are not heard, and on
  // the manager a move past the last pane steps along the strip itself (leavingTerminals).
  // The arrows are deliberately not bound here. On the board they move between cards, and a pair of
  // keys that works on half the screens is worse to learn than one pair that always works.
  // Their own group, not the manager's: the help dialog prints a screen's keys from the group named
  // after that screen, so in the manager group these two would be listed on the overview and
  // nowhere else. helpSections prints this group on every one of the manager's screens instead.
  {
    name: 'section-previous', description: 'The tab to the left along the top, or back to More from a section it lists',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'section-move', direction: 'previous' }, mac: 'Alt+H', other: 'Alt+H',
  },
  {
    name: 'section-next', description: 'The tab to the right along the top',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'section-move', direction: 'next' }, mac: 'Alt+L', other: 'Alt+L',
  },
  // The date, weather and prices along the foot are on screen in every section, so their keys are
  // heard in every section too, and listed with the strip's for helpSections' reason above.
  {
    name: 'section-refresh-markets', description: 'Read the date, weather and prices along the foot again',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'markets-refresh' }, mac: 'Alt+R', other: 'Alt+R',
  },
  {
    name: 'section-expand-markets', description: 'Show or hide each price\'s week, month and year along the foot',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'markets-expand' }, mac: 'Alt+E', other: 'Alt+E',
  },
  // The log section. Bare arrows, a bare Enter and Escape, heard on this screen only. No bare letter at
  // all: the filter box holds the keyboard and takes every letter, so the copy key is the Claude screen's Alt+C. The entry's popup hears it too.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `log-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'log', scope: 'log', action: { kind: 'log-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'log-open', description: 'Open the entry in a popup, formatted',
    group: 'log', scope: 'log', action: { kind: 'log-open' }, mac: 'Enter', other: 'Enter',
  },
  {
    name: 'log-copy', description: 'Copy the entry as JSON',
    group: 'log', scope: 'log', action: { kind: 'log-copy' }, mac: 'Alt+C', other: 'Alt+C',
  },
  {
    name: 'log-filter-reset', description: 'Empty the filter',
    group: 'log', scope: 'log', action: { kind: 'log-filter-reset' }, mac: 'Escape', other: 'Escape',
  },
  // The queues and feedback sections, in a file of their own (list-section-actions.ts).
  ...LIST_SECTION_ACTIONS,
  // The Claude screen. The prompt box holds the keyboard there, so every key a box types with — the
  // arrows, Enter, a bare letter — has to reach it, and these are Alt keys. The selection walks on
  // Alt+Up and Down, not the vim Alt+K and J: main and every worker are Claude screens, so sharing
  // those with terminal-move would leave no key that moves between panes from one. The cost is on
  // macOS, where Option+Up and Down move the box's caret to the paragraph's start and end; Cmd+Up
  // and Down still reach the box's start and end. Escape and Shift+Tab are what the Claude Code
  // terminal uses for the same two things.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `claude-select-${direction}`, description: `Move the selection ${direction} the conversation`,
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: `select-${direction}` },
    mac: `Alt+${ARROW_KEYS[direction]}`, other: `Alt+${ARROW_KEYS[direction]}`,
  })),
  // Alt+Shift+O, not Alt+O: main and every worker are Claude screens, so sharing the file letters' key
  // would leave no key that puts them up over one.
  {
    name: 'claude-unfold', description: 'Unfold the selected tool call or message, or fold it again; open what the live line names',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'unfold' }, mac: 'Alt+Shift+O', other: 'Alt+Shift+O',
  },
  // Alt+V, for view: the summary view folds each turn's work into one row (chat-decision-23).
  {
    name: 'claude-summary', description: 'Switch between the summary view, a row per turn\'s work, and the full transcript',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'summary' }, mac: 'Alt+V', other: 'Alt+V',
  },
  {
    name: 'claude-image', description: 'Show the selected entry\'s next diagram, image or PDF full size, or the first image attached; in a subagent\'s conversation with nothing selected, the next of them all',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'image' }, mac: 'Alt+I', other: 'Alt+I',
  },
  {
    name: 'claude-copy', description: 'Copy the selected entry\'s next code block; in a subagent\'s conversation with nothing selected, the next of them all',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'copy' }, mac: 'Alt+C', other: 'Alt+C',
  },
  // Shift on the copy key copies the selected message's next paste box, a part written for pasting
  // elsewhere; M for markdown (chat-decision-20).
  {
    name: 'claude-copy-rich', description: 'Copy the selected message\'s next paste box as rich text, for Jira',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'copy-rich' }, mac: 'Alt+Shift+C', other: 'Alt+Shift+C',
  },
  {
    name: 'claude-copy-markdown', description: 'Copy the selected message\'s next paste box as markdown, for Notion and Slack',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'copy-markdown' }, mac: 'Alt+Shift+M', other: 'Alt+Shift+M',
  },
  // Alt+G, for go. Alt+L would read better, but this screen also hears the terminals' Alt+L to the workers.
  {
    name: 'claude-link', description: 'Follow the selected entry\'s next link: a pane link lands on the pane, a file link opens where Settings has files open, a web link opens in the browser',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'link' }, mac: 'Alt+G', other: 'Alt+G',
  },
  {
    name: 'claude-link-menu', description: 'Choose where to open the selected entry\'s next web or file link, or copy it',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'link-menu' }, mac: 'Alt+Shift+G', other: 'Alt+Shift+G',
  },
  {
    name: 'claude-interrupt', description: 'Stop the turn, declining anything it is asking',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'interrupt' }, mac: 'Escape', other: 'Escape',
  },
  {
    name: 'claude-model', description: 'Next model',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'model' }, mac: 'Alt+M', other: 'Alt+M',
  },
  {
    name: 'claude-permission-mode', description: 'Ask before edits, accept them, plan first, or auto mode',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'permission-mode' },
    mac: 'Shift+Tab', other: 'Shift+Tab',
  },
  // Alt+Shift+F, for fast. Not Alt+F: main and every worker are Claude screens, so sharing the pane
  // zoom's key would leave no key that zooms one.
  {
    name: 'claude-fast', description: 'Turn fast mode on or off',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'fast' }, mac: 'Alt+Shift+F', other: 'Alt+Shift+F',
  },
  // Tab, as in Claude Code. It also fills the box from the open command list, so the list keeps the key.
  {
    name: 'claude-accept-suggestion', description: 'Fill the empty box with the suggested prompt, or with the command picked in the list',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'suggestion' }, mac: 'Tab', other: 'Tab',
  },
  // Ctrl+R, as in Claude Code: reverse search through what was sent before.
  {
    name: 'claude-history', description: 'Search the prompts sent in this project\'s recent conversations',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'history' }, mac: 'Ctrl+R', other: 'Ctrl+R',
  },
  // Alt+D, for delete: the arrows walk the images attached to the prompt and Delete takes one off.
  {
    name: 'claude-attachments', description: 'Select the images attached to the prompt, again for the diff comments: the arrows walk them, Delete or Backspace removes one, Enter shows it, Escape goes back',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'attachments' }, mac: 'Alt+D', other: 'Alt+D',
  },
  // Alt+Shift+Y, for you: Alt+Y is the box's yank-pop.
  {
    name: 'claude-needs', description: 'Pick the next row of the strip over main (Needs you, To check, Running), where the arrows walk and Enter goes to it; none after the last',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'needs' }, mac: 'Alt+Shift+Y', other: 'Alt+Shift+Y',
  },
  // Alt+Shift+Z: Alt+Z folds a worker.
  {
    name: 'claude-needs-fold', description: 'Fold the strip over main to one line that counts what is in it, or open it again',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'needs-fold' }, mac: 'Alt+Shift+Z', other: 'Alt+Shift+Z',
  },
  // The task panel's keys. Ctrl+B, the terminal's background key, is the board's mode key here (chat-decision-5).
  {
    name: 'claude-task-select', description: 'Pick the next row in the task panel, where the arrows walk and Enter opens; none after the last',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'task-select' }, mac: 'Alt+T', other: 'Alt+T',
  },
  {
    name: 'claude-task-stop', description: 'Stop the task picked in the task panel',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'task-stop' }, mac: 'Alt+X', other: 'Alt+X',
  },
  {
    name: 'claude-task-background', description: 'Send the picked task to the background, or every foreground task with none picked',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'task-background' }, mac: 'Alt+B', other: 'Alt+B',
  },
  {
    name: 'claude-agents', description: 'List the agents and background tasks running and finished this conversation; Enter opens one\'s conversation or output',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'agents' }, mac: 'Alt+A', other: 'Alt+A',
  },
  {
    name: 'claude-workflow', description: 'Show the picked workflow\'s phases and agents, or the first one running; Enter on its last row stops it',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'workflow' }, mac: 'Alt+P', other: 'Alt+P',
  },
  // Ctrl+S, the terminal's stash key, opens the project picker here (chat-decision-9).
  {
    name: 'claude-stash', description: 'Stash the draft in the box and empty it; Up brings it back',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'stash' }, mac: 'Alt+S', other: 'Alt+S',
  },
  // The readline keys the Claude Code terminal's box has, on whichever of the screen's boxes has the
  // keyboard. Ctrl+Y was redo on Linux and Windows; Ctrl+Shift+Z still is.
  ...([
    ['kill-word', 'Delete the word before the caret, keeping it for Ctrl+Y', 'Ctrl+W'],
    ['kill-line-start', 'Delete back to the start of the line, keeping it for Ctrl+Y', 'Ctrl+U'],
    ['kill-line-end', 'Delete on to the end of the line, keeping it for Ctrl+Y', 'Ctrl+K'],
    ['yank', 'Put back the last text deleted with Ctrl+W, Ctrl+U or Ctrl+K', 'Ctrl+Y'],
    ['yank-pop', 'Straight after Ctrl+Y, swap what it put back for the text deleted before that', 'Alt+Y'],
  ] as const).map(([edit, description, key]): ActionEntry => ({
    name: `claude-${edit}`, description, group: 'claude', scope: 'claude', action: { kind: 'chat-edit', edit }, mac: key, other: key,
  })),
  // Alt+Shift+N, not Alt+N: main and every worker are Claude screens, so sharing the pane name's key
  // would leave no key that names one.
  {
    name: 'claude-new', description: 'Start a new conversation',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'new' }, mac: 'Alt+Shift+N', other: 'Alt+Shift+N',
  },
  {
    name: 'claude-workers', description: 'List the workers this session dispatched; Enter goes to one',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'workers' }, mac: 'Alt+W', other: 'Alt+W',
  },
  // D, as the worktrees dialog removes a row. Heard only in that popup (the `workers` scope).
  {
    name: 'claude-workers-withdraw', description: 'In the workers popup, withdraw the queued start highlighted, as pane unqueue does',
    group: 'claude', scope: 'workers', action: { kind: 'chat', command: 'workers-withdraw' }, mac: 'D', other: 'D',
  },
  // Alt+U, for usage: what fills the context window, as /context shows it.
  {
    name: 'claude-context', description: 'Show what fills the context window; Enter opens what is behind a row',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'context' }, mac: 'Alt+U', other: 'Alt+U',
  },
  // Alt+Q, for quota: Alt+U already lists the context. Every limit window, the budget and the tokens.
  {
    name: 'claude-usage', description: 'Show every plan usage window, the budget and the tokens counted by project',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'usage' }, mac: 'Alt+Q', other: 'Alt+Q',
  },
  // Shift on the context key: the meters it opens from, read again now rather than after the next turn.
  {
    name: 'claude-refresh-usage', description: 'Read the context and plan usage meters again now',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'refresh-usage' }, mac: 'Alt+Shift+U', other: 'Alt+Shift+U',
  },
  // Ctrl+G, as in Claude Code, which opens the prompt in $EDITOR. Here the editor is the page's nvim.
  {
    name: 'claude-editor', description: 'Edit the prompt in nvim; save and come back to take it',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'editor' }, mac: 'Ctrl+G', other: 'Ctrl+G',
  },
  ...BROWSER_ACTIONS,
  ...FILES_ACTIONS,
  ...DIFF_ACTIONS,
];

export function defaultBinding(entry: ActionEntry, isMac: boolean): string | null {
  return isMac ? entry.mac : entry.other;
}

export function actionByName(name: string): ActionEntry | undefined {
  return ACTIONS.find((entry) => entry.name === name);
}
