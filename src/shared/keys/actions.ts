import { projectPosition } from '../manager/manager';
import { SECTIONS } from '../manager/manager-sections';
import type { Mode } from './modes';
import type { Direction } from '../panes/terminals';
import { BROWSER_ACTIONS, type BrowserCommand } from './browser-actions';
import { ARROW_KEYS, LIST_SECTION_ACTIONS } from './list-section-actions';
import type { ZoomDirection } from '../app/zoom';
import { WINDOW_ZOOM_ACTIONS } from './window-zoom-actions';
import { PANE_LAYOUT_ACTIONS } from './pane-layout-actions';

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
  | { kind: 'project-drawer' }
  | { kind: 'help' }
  | { kind: 'settings' }
  | { kind: 'worktrees' }
  | { kind: 'whats-new' }
  | { kind: 'updates' }
  | { kind: 'window-zoom'; direction: ZoomDirection }
| { kind: 'needs-you-next' }
  | { kind: 'mode-set'; mode: Mode }
  | { kind: 'terminal-focus'; index: number }
  | { kind: 'terminal-next' }
  | { kind: 'terminal-previous' }
  | { kind: 'terminal-move'; direction: Direction }
  | { kind: 'terminal-input'; data: string }
  | { kind: 'terminal-copy' }
  | { kind: 'terminal-paste' }
  | { kind: 'terminal-zoom' }
  | { kind: 'terminal-add' }
  | { kind: 'terminal-add-claude' }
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
  | { kind: 'board-edit'; field: 'title' | 'notes' | 'branch' | 'pullRequest' | 'comment' }
  | { kind: 'board-open' }
  | { kind: 'board-search' }
  | { kind: 'board-add' }
  | { kind: 'board-delete' }
  | { kind: 'board-priority' }
  | { kind: 'board-sort' }
  | { kind: 'board-filter' }
  | { kind: 'board-filter-reset' }
  | { kind: 'board-undo' }
  | { kind: 'cards-project'; direction: 'previous' | 'next' }
  | { kind: 'manager-select'; direction: 'up' | 'down' }
  | { kind: 'manager-open' }
  | { kind: 'manager-remove' }
  | { kind: 'project-close' }
  | { kind: 'section-move'; direction: 'previous' | 'next' }
  | { kind: 'markets-refresh' }
  | { kind: 'command-select'; direction: 'up' | 'down' }
  | { kind: 'command-open' }
  | { kind: 'command-run-in-panes' }
  | { kind: 'command-cancel' }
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
  | { kind: 'notes-ink-toggle' }
  | { kind: 'ink'; command: InkCommand }
  | { kind: 'chat'; command: ChatCommand }
  | { kind: 'chat-edit'; edit: LineEdit }
  | { kind: 'browser'; command: BrowserCommand };

// What the handwriting page's own keys ask of it. One action kind for all of them, answered by the ink
// view, so the renderer passes them on without a case each.
export type InkCommand = 'pen' | 'eraser' | 'color' | 'width' | 'undo' | 'clear';

// What the Claude screen's own keys ask of it. One action kind for all of them, answered by the chat
// view, so the renderer passes them on without a case each.
export type ChatCommand = 'select-up' | 'select-down' | 'unfold' | 'image' | 'copy' | 'copy-rich' | 'copy-markdown' | 'link' | 'interrupt' | 'model' | 'permission-mode' | 'new' | 'suggestion' | 'task-select' | 'task-stop' | 'task-background' | 'agents' | 'workflow' | 'history' | 'editor' | 'stash' | 'fast' | 'workers' | 'workers-withdraw' | 'context' | 'usage' | 'refresh-usage' | 'attachments';

// Which screens hear the key. `global` is heard everywhere, including while a shell has the keyboard.
// `terminals`, `board`, `manager`, `command`, `log`, `queues` and `feedback` are each heard only on
// their own screen, so the board's bare `D` never reaches a terminal.
//
// `manager-page` is the one that is not a mode: it means any section of the manager, whichever of its
// seven views is showing. The strip keys need it, because they have to work on all seven and an action
// may name only one scope — two rows sharing a binding is what this app already treats as a
// hand-edited settings file. It cannot be answered from the mode alone, because `board` is a mode the
// manager shares with every project, so `hears` is told which page you are on.
//
// `notes` is a mode, heard on the notes screen of a project and of the manager alike. `ink` is not: it
// is the handwriting page of that screen, heard only while that page is the one showing, which only the
// renderer knows — the same way it alone knows whether the Claude screen holds the keyboard.
//
// `workers` is the Claude screen's workers popup. The window's lookup never hears it, as no mode is
// called that: the popup owns the keyboard while it is up and matches its own row itself, so its key
// may be a bare letter a prompt would otherwise type.
export type ActionScope =
  'global' | 'terminals' | 'board' | 'manager' | 'command' | 'log' | 'queues' | 'feedback' | 'notes' | 'claude' | 'manager-page' | 'ink' | 'browser'
  | 'workers';

// Whether two actions can be heard at the same moment, which is the whole of what "these two want the
// same key" means. Exported because two places ask it and they must not each hold their own idea of
// it: `hears` decides whether a key fires, and the settings screen decides whether to warn you that
// something else already has it. Let those drift and the screen offers you a key that silently loses
// to another one — or warns about a clash that cannot happen.
//
// Scopes are not a flat list of equals: `global` is heard everywhere, and `manager-page` covers the
// seven modes the manager shows.
export function scopesOverlap(one: ActionScope, other: ActionScope): boolean {
  if (one === 'global' || other === 'global' || one === other) return true;
  // The handwriting page is part of the notes screen, which the manager shows as a section too, so it
  // is heard beside a notes key and a manager-page key, and beside no other screen's.
  if (one === 'ink' || other === 'ink') {
    const rest = one === 'ink' ? other : one;
    return rest === 'notes' || rest === 'manager-page';
  }
  // Asked of SECTIONS rather than through isSection, which takes a Mode: a scope is not a mode, and a
  // cast between the two sets would answer `false` by luck for the next scope that is neither.
  const covers = (scope: ActionScope): boolean => SECTIONS.some((section) => section.mode === scope);
  if (one === 'manager-page') return covers(other);
  if (other === 'manager-page') return covers(one);
  return false;
}

// Which heading the help dialog and the settings screen list it under. Not the same thing as scope:
// help and settings answer from everywhere but belong under their own heading rather than Projects.
export type ActionGroup =
  'app' | 'modes' | 'projects' | 'terminals' | 'board' | 'notes' | 'manager' | 'command' | 'log' | 'queues' | 'feedback' | 'claude' | 'sections'
  | 'browser';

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
  // Shift for the reason worktrees below gives: bare Ctrl+D is end-of-file in every shell.
  {
    name: 'project-drawer', description: "Open or close the drawer of this page's docs and Claude sessions",
    group: 'projects', scope: 'global',
    action: { kind: 'project-drawer' }, mac: 'Ctrl+Shift+D', other: 'Ctrl+Shift+D',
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
  // Shift for the reason worktrees above gives. J for jump: the next thing waiting on you, in any
  // open project, from wherever you are.
  {
    name: 'needs-you-next', description: 'Go to the next thing waiting on you',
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
  // A fresh worker pane, a shell in the project or a Claude screen of yours there, at the end of the
  // list: the two halves of the button above it. Shift for the reason mode-notes gives: Ctrl+Shift with
  // a letter reaches a pane as no bytes, so the keys cost the shell nothing.
  {
    name: 'terminal-add', description: 'Open a new terminal in a worker pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-add' }, mac: 'Ctrl+Shift+T', other: 'Ctrl+Shift+T',
  },
  {
    name: 'terminal-add-claude', description: 'Open a new Claude screen in a worker pane', group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-add-claude' }, mac: 'Ctrl+Shift+A', other: 'Ctrl+Shift+A',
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
    name: 'terminal-file-hints', description: 'Open a file path on the pane in nvim',
    group: 'terminals', scope: 'terminals',
    action: { kind: 'terminal-file-hints' }, mac: 'Alt+O', other: 'Alt+O',
  },
  ...DIRECTIONS.map((direction): ActionEntry => ({
    name: `board-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'board', scope: 'board',
    action: { kind: 'board-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  ...DIRECTIONS.map((direction): ActionEntry => ({
    name: `board-move-${direction}`, description: `Move the card ${direction}`,
    group: 'board', scope: 'board',
    action: { kind: 'board-move', direction },
    mac: `Shift+${ARROW_KEYS[direction]}`, other: `Shift+${ARROW_KEYS[direction]}`,
  })),
  {
    name: 'board-attach', description: 'Make this card a subtask of the one above',
    group: 'board', scope: 'board', action: { kind: 'board-attach' }, mac: 'Tab', other: 'Tab',
  },
  {
    name: 'board-detach', description: 'Cut this card loose from its parent',
    group: 'board', scope: 'board', action: { kind: 'board-detach' }, mac: 'Shift+Tab', other: 'Shift+Tab',
  },
  {
    name: 'board-open', description: 'Open the card: its notes, its parent, its subtasks, its comments',
    group: 'board', scope: 'board', action: { kind: 'board-open' }, mac: 'Enter', other: 'Enter',
  },
  // Not Enter, which a click shares (conventions-rule-1): a title box that opened from a click came up
  // selected, and the next key typed replaced the title (board-decision-10).
  {
    name: 'board-edit-title', description: "Edit the card's title",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'title' }, mac: 'T', other: 'T',
  },
  {
    name: 'board-edit-notes', description: "Edit the card's description",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'notes' }, mac: 'E', other: 'E',
  },
  {
    name: 'board-edit-branch', description: "Edit the card's branch",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'branch' }, mac: 'B', other: 'B',
  },
  {
    name: 'board-edit-pull-request', description: "Edit the card's pull request number",
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'pullRequest' }, mac: 'R', other: 'R',
  },
  {
    name: 'board-comment', description: 'Add a comment to the card',
    group: 'board', scope: 'board', action: { kind: 'board-edit', field: 'comment' }, mac: 'C', other: 'C',
  },
  {
    name: 'board-search', description: 'Find a card by its title, or by something written on it',
    group: 'board', scope: 'board', action: { kind: 'board-search' }, mac: '/', other: '/',
  },
  {
    name: 'board-add', description: 'Add a card',
    group: 'board', scope: 'board', action: { kind: 'board-add' }, mac: 'N', other: 'N',
  },
  {
    name: 'board-delete', description: 'Move the card to Cancelled; in Cancelled, delete it and its subtasks after a confirmation',
    group: 'board', scope: 'board', action: { kind: 'board-delete' }, mac: 'D', other: 'D',
  },
  {
    name: 'board-priority', description: "Cycle the card's priority",
    group: 'board', scope: 'board', action: { kind: 'board-priority' }, mac: 'P', other: 'P',
  },
  {
    name: 'board-sort', description: 'Sort the column, urgent first',
    group: 'board', scope: 'board', action: { kind: 'board-sort' }, mac: 'S', other: 'S',
  },
  {
    name: 'board-filter', description: 'Filter the cards by any of their fields',
    group: 'board', scope: 'board', action: { kind: 'board-filter' }, mac: 'F', other: 'F',
  },
  {
    name: 'board-filter-reset', description: 'Clear the filter and show every card',
    group: 'board', scope: 'board', action: { kind: 'board-filter-reset' }, mac: 'Shift+F', other: 'Shift+F',
  },
  {
    name: 'board-undo', description: 'Undo the last board change',
    group: 'board', scope: 'board', action: { kind: 'board-undo' }, mac: 'U', other: 'U',
  },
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
  // Bare arrows and a bare Enter, which only this screen hears. The manager does take typing — a
  // character on a waiting row goes to that pane's shell — and these keys are safe from it because the
  // window's one lookup matches them first and stops them here. A bare key added to this group is a
  // key the manager can no longer send, so add one only if it should never reach a pane.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `manager-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'manager', scope: 'manager',
    action: { kind: 'manager-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'manager-open', description: "Show a project's panes, or go to the pane or worktree",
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
  // The notes screen's two pages. The toggle is heard on the text page and the handwriting page alike,
  // which is why it is `notes` scope and not `ink`: a box you are typing into has to be able to leave
  // for the other page. Shift for the reason mode-notes gives, and H for handwriting because D is the
  // drawer's. Their own group, so the help dialog and the settings screen list them under Notes.
  {
    name: 'notes-ink-toggle', description: 'Switch the notes between the text page and the handwriting page',
    group: 'notes', scope: 'notes', action: { kind: 'notes-ink-toggle' },
    mac: 'Ctrl+Shift+H', other: 'Ctrl+Shift+H',
  },
  // Drawing is pointer input by nature, the way typing is keys (notes-decision-3), and everything around
  // it is a key: the tool, the colour, the width, undo and clear. Bare keys, because the handwriting page
  // has no box that takes characters — and `ink` scope, heard only while that page is showing, so none
  // of them reach the text page, where P and E are letters in a sentence.
  {
    name: 'ink-pen', description: 'Draw with the pen',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'pen' }, mac: 'P', other: 'P',
  },
  {
    name: 'ink-eraser', description: 'Erase whole strokes',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'eraser' }, mac: 'E', other: 'E',
  },
  {
    name: 'ink-color', description: 'Next ink colour',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'color' }, mac: 'C', other: 'C',
  },
  {
    name: 'ink-width', description: 'Next pen width',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'width' }, mac: 'W', other: 'W',
  },
  {
    name: 'ink-undo', description: 'Undo the last stroke, erase or clear',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'undo' }, mac: 'Z', other: 'Z',
  },
  // Shift so that it is not one slip of the finger from a page of writing — and a plain key at all
  // only because clear is a step undo takes back (ink-history.ts).
  {
    name: 'ink-clear', description: 'Clear the page (undo brings it back)',
    group: 'notes', scope: 'ink', action: { kind: 'ink', command: 'clear' }, mac: 'Shift+X', other: 'Shift+X',
  },
  // The strip along the top of the manager page. manager-page scope, because they have to work on all
  // seven sections and two of those — board and notes — are modes every project also has, and a
  // project's own board or notes must not hear these.
  //
  // Alt+H and Alt+L are the vim directions, the same two letters terminal-move already uses for left
  // and right. That is not a clash: those are terminals scope and the manager has no terminals.
  // The arrows are deliberately not bound here. On the board they move between cards and in the notes
  // they move the caret, and a pair of keys that works on half the sections is worse to learn than one
  // pair that always works.
  // Their own group, not the manager's: the help dialog prints a screen's keys from the group named
  // after that screen, so in the manager group these two would be listed on the general list and
  // nowhere else — invisible on the board, the command screen and the notes, which are the places you
  // most need to know how to get out. helpSections prints this group on all seven sections instead.
  {
    name: 'section-previous', description: 'The section to the left, along the top',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'section-move', direction: 'previous' }, mac: 'Alt+H', other: 'Alt+H',
  },
  {
    name: 'section-next', description: 'The section to the right, along the top',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'section-move', direction: 'next' }, mac: 'Alt+L', other: 'Alt+L',
  },
  // The four cards above the strip are on screen in every section, so their key is heard in every
  // section too, and listed with the strip's for helpSections' reason above. Each card's own button
  // reads that card alone; this reads all four.
  {
    name: 'section-refresh-markets', description: 'Read the four cards along the top again',
    group: 'sections', scope: 'manager-page',
    action: { kind: 'markets-refresh' }, mac: 'Alt+R', other: 'Alt+R',
  },
  // The command screen. Bare arrows, a bare Enter and Escape, heard on this screen only. Nothing here
  // is forwarded to a pane — this is not the manager's list — so a bare key costs nothing.
  // Space is deliberately absent: it has to reach the command box as a space, and the view sends it to
  // a mark only when the selection has left that box. help.ts lists it under UNBOUND_SHORTCUTS.
  ...(['up', 'down'] as const).map((direction): ActionEntry => ({
    name: `command-select-${direction}`, description: `Move the selection ${direction}`,
    group: 'command', scope: 'command',
    action: { kind: 'command-select', direction },
    mac: ARROW_KEYS[direction], other: ARROW_KEYS[direction],
  })),
  {
    name: 'command-open', description: 'Run it, or show what a project printed',
    group: 'command', scope: 'command', action: { kind: 'command-open' }, mac: 'Enter', other: 'Enter',
  },
  // The second way to run it. A modifier rather than a bare key, because every bare key that is not an
  // arrow or Enter has to reach the command box as a character — this one is pressed with the box
  // holding the keyboard, which is where you have just finished typing the command.
  {
    name: 'command-run-in-panes', description: 'Run it in a free or new worker of each marked project',
    group: 'command', scope: 'command', action: { kind: 'command-run-in-panes' },
    mac: 'Cmd+Enter', other: 'Ctrl+Enter',
  },
  {
    name: 'command-cancel', description: 'Stop a run',
    group: 'command', scope: 'command', action: { kind: 'command-cancel' },
    mac: 'Escape', other: 'Escape',
  },
  // The log section. Bare arrows, a bare Enter and Escape, heard on this screen only, for the command
  // screen's reason. No bare letter at all: the filter box holds the keyboard and takes every letter,
  // so the copy key is the Claude screen's Alt+C. The entry's popup hears it too.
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
  // arrows, Enter, a bare letter — has to reach it, and these are Alt keys, the vim directions to walk
  // the conversation like the terminal keys walk panes. Escape and Shift+Tab are what the Claude Code
  // terminal uses for the same two things.
  ...([['up', 'K'], ['down', 'J']] as const).map(([direction, key]): ActionEntry => ({
    name: `claude-select-${direction}`, description: `Move the selection ${direction} the conversation`,
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: `select-${direction}` },
    mac: `Alt+${key}`, other: `Alt+${key}`,
  })),
  {
    name: 'claude-unfold', description: 'Unfold the selected tool call or message, or fold it again',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'unfold' }, mac: 'Alt+O', other: 'Alt+O',
  },
  {
    name: 'claude-image', description: 'Show the selected entry\'s image or PDF full size, or the first image attached',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'image' }, mac: 'Alt+I', other: 'Alt+I',
  },
  {
    name: 'claude-copy', description: 'Copy the selected entry\'s next code block',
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
    name: 'claude-link', description: 'Follow the selected entry\'s next link: a pane link lands on the pane, a web link opens in the browser',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'link' }, mac: 'Alt+G', other: 'Alt+G',
  },
  {
    name: 'claude-interrupt', description: 'Stop Claude, declining anything it is asking',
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
  // Alt+F, for fast; Claude Code's Alt+O is the unfold key here. Alt+F zooms a pane only on the terminals screen.
  {
    name: 'claude-fast', description: 'Turn fast mode on or off',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'fast' }, mac: 'Alt+F', other: 'Alt+F',
  },
  // Tab, as in Claude Code. It also fills the box from the open command list, so the list keeps the key.
  {
    name: 'claude-accept-suggestion', description: 'Fill the empty box with the prompt Claude suggests, or with the command picked in the list',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'suggestion' }, mac: 'Tab', other: 'Tab',
  },
  // Ctrl+R, as in Claude Code: reverse search through what was sent before.
  {
    name: 'claude-history', description: 'Search the prompts sent in this project\'s recent conversations',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'history' }, mac: 'Ctrl+R', other: 'Ctrl+R',
  },
  // Alt+D, for delete: the arrows walk the images attached to the prompt and Delete takes one off.
  {
    name: 'claude-attachments', description: 'Select the images attached to the prompt: the arrows walk them, Delete or Backspace removes one, Enter shows it, Escape goes back',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'attachments' }, mac: 'Alt+D', other: 'Alt+D',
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
  {
    name: 'claude-new', description: 'Start a new conversation',
    group: 'claude', scope: 'claude', action: { kind: 'chat', command: 'new' }, mac: 'Alt+N', other: 'Alt+N',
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
];

export function defaultBinding(entry: ActionEntry, isMac: boolean): string | null {
  return isMac ? entry.mac : entry.other;
}

export function actionByName(name: string): ActionEntry | undefined {
  return ACTIONS.find((entry) => entry.name === name);
}
