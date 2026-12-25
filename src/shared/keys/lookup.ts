import { ACTIONS, actionByName, type Action, type ActionEntry, type ActionScope, type ChatCommand } from './actions';
import { matchesBinding, type KeyInput } from './binding';
import { isActionOn } from '../features/features';
import { isSection } from '../manager/manager-sections';
import { editsText } from './text-edit-keys';
import type { Mode } from './modes';
import type { Settings } from '../settings/settings';

// Which action a keystroke is, on which screen. Moved out of the renderer's shortcuts.ts, which
// re-exports it, so main asks the same lookup about a key pressed inside the browser view
// (browser-keys.ts): one table decides a key whether the window or a web page had it.

// The screen a key is pressed on, and what has the keyboard there. Every field is required, so a new
// one is a type error wherever a key is looked up.
export type KeyScreen = {
  keys: Settings['keys'];
  mode: Mode;
  onManagerPage: boolean;
  // The project in front, whose features answer; null where nothing knows it (is-feature-on.ts).
  project: string | null;
  chatFocused: boolean;
  inkShowing: boolean;
  // What the agent whose screen has the keyboard does not offer: those keys are not heard, and the help
  // lists them. Null for the Claude screen, which has every one.
  agentLacks: ReadonlySet<ChatCommand> | null;
  // The terminal panel has the keyboard, over whatever `mode` names.
  panelFocused: boolean;
  // A box of the Claude screen is being typed in, so it keeps its caret keys (boxKeeps).
  boxTyping: boolean;
};

// `global` is heard on every screen, including while a shell has the keyboard. A scope named after a
// mode is heard only on that screen, which is what lets the board keep a bare D that a terminal never
// sees. `manager-page` is the exception that needs more than the mode: the manager shows screens
// of its own and two — board and browser — that are modes every project also has, so the page has to say
// whether it is the manager. The renderer knows — the manager is the page holding MANAGER_SLOT.
//
// `claude` is not a mode either: it is the main session's Claude screen, in the terminals view's left
// column, and its keys are heard while it holds the keyboard there, alongside the terminals keys.
//
// `ink` is the notes screen's handwriting page: heard in notes mode while that page, and not the text box,
// is the one showing. Which one that is belongs to the page, so the renderer says, as it does for chat.
export function hears(
  scope: ActionScope, mode: Mode, onManagerPage: boolean, chatFocused = false, inkShowing = false,
): boolean {
  if (scope === 'global') return true;
  if (scope === 'manager-page') return onManagerPage && isSection(mode);
  if (scope === 'claude') return chatFocused && mode === 'terminals';
  if (scope === 'ink') return inkShowing && mode === 'notes';
  return scope === mode;
}

// The Claude screen key that hides this terminals key while the screen has the keyboard: the two are
// heard together then, and where a rebind makes them share a key the screen answers it. None ship
// that way: main and every worker are Claude screens, so a shipped one leaves a pane key no pane
// hears. scopesOverlap says the two scopes never meet on purpose, or bindKey would unbind a
// rebound pair. This is the one place the shadow is decided: the lookup skips the hidden key, the
// which-key strip leaves its row out, and the settings screen warns when a rebind makes a new one.
export function chatShadow(entry: ActionEntry, keys: Settings['keys']): ActionEntry | undefined {
  const binding = keys[entry.name] ?? null;
  if (entry.scope !== 'terminals' || binding === null) return undefined;
  return ACTIONS.find((other) => other.scope === 'claude' && keys[other.name] === binding);
}

// The other half of a shadow the named action is in: the Claude key hiding it, or the terminals key
// it hides. What the settings screen names after a rebind.
export function chatShadowPartner(name: string, keys: Settings['keys']): ActionEntry | undefined {
  const entry = actionByName(name);
  if (entry === undefined) return undefined;
  if (entry.scope === 'claude') return ACTIONS.find((other) => chatShadow(other, keys) === entry);
  return chatShadow(entry, keys);
}

// The box is a text box, so its caret keys beat the terminals and global rows heard beside it
// (keys-rule-3). The screen's own keys are its choice and keep theirs.
export function boxKeeps(entry: ActionEntry, keys: Settings['keys']): boolean {
  return (entry.scope === 'terminals' || entry.scope === 'global') && editsText(keys[entry.name] ?? null);
}

// Whether a row heard alongside the Claude screen keeps quiet while the screen has the keyboard: the
// screen's own key has the key, or, while one of its boxes is being typed in, the box does.
function hiddenOnChat(entry: ActionEntry, screen: KeyScreen): boolean {
  const { keys, boxTyping, project } = screen;
  const shadow = chatShadow(entry, keys);
  return (shadow !== undefined && isActionOn(shadow, project) && !isLacked(shadow, screen)) || (boxTyping && boxKeeps(entry, keys));
}

// Whether the row is of the agent's screen, and its agent does not offer it.
export function isLacked({ action }: ActionEntry, { agentLacks }: Pick<KeyScreen, 'agentLacks'>): boolean {
  return action.kind === 'chat' && agentLacks?.has(action.command) === true;
}

// The key naming the mode you are already in belongs to whatever runs there: Ctrl+N completes a word
// in nvim, Ctrl+T transposes characters in the shell. You leave a mode by naming a different one.
// Asked about the action rather than the key, so it holds whatever the mode has been rebound to.
//
// Exported because shortcut-rows.ts asks it too, so the file that decides a key does nothing and the
// one row builder that prints both the help dialog's list and the which-key panel's cannot come to
// disagree about which keys those are.
export function passesThrough(entry: ActionEntry, mode: Mode): boolean {
  return entry.action.kind === 'mode-set' && entry.action.mode === mode;
}

// Whether a row that takes Shift too (shiftToo) hears `input` with its Shift dropped. The Shift-less
// keystroke is built field by field: a KeyboardEvent's fields are getters on its prototype, which a
// spread does not copy.
export function matchesShiftToo(entry: ActionEntry, input: KeyInput, binding: string | null): boolean {
  return entry.shiftToo === true && input.shiftKey
    && matchesBinding({ key: input.key, code: input.code, metaKey: input.metaKey, ctrlKey: input.ctrlKey, altKey: input.altKey, shiftKey: false }, binding);
}

// What the terminal panel hears while it has the keyboard: its own keys, the global ones, and the three
// terminals keys that are about the shell typed in rather than the view. Never the screen under it: the
// board's bare D would delete a card, and Escape stop the Claude turn, while you type in the shell.
const SHELL_KEYS: ReadonlySet<Action['kind']> = new Set<Action['kind']>(['terminal-copy', 'terminal-paste', 'terminal-input']);
const panelHears = ({ scope, action }: ActionEntry): boolean => scope === 'global' || scope === 'panel' || SHELL_KEYS.has(action.kind);

// Whether the screen you are on answers this row's key. The lookup and the which-key strip both ask it,
// so the strip never offers a key that would not fire.
export function heardOn(entry: ActionEntry, screen: KeyScreen): boolean {
  if (screen.panelFocused) return panelHears(entry) && isActionOn(entry, screen.project);
  return hears(entry.scope, screen.mode, screen.onManagerPage, screen.chatFocused, screen.inkShowing)
    && !(screen.chatFocused && hiddenOnChat(entry, screen))
    && !isLacked(entry, screen)
    && isActionOn(entry, screen.project);
}

export function mapShortcut(input: KeyInput, screen: KeyScreen): Action | null {
  const { keys, mode } = screen;
  // The table order decides a tie. Two actions can only share a key if the file was hand-edited into
  // it — bindKey never leaves two on one — and then the first row wins rather than both firing.
  // A row that takes Shift too (shiftToo) is asked only when nothing has the key as pressed.
  const entry = ACTIONS.find((each) => heardOn(each, screen) && matchesBinding(input, keys[each.name] ?? null))
    ?? ACTIONS.find((each) => heardOn(each, screen) && matchesShiftToo(each, input, keys[each.name] ?? null));
  if (entry === undefined || passesThrough(entry, mode)) return null;
  return entry.action;
}
