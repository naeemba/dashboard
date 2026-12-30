import { describe, expect, it } from 'vitest';
import { boxKeeps, caselessKey, chatShadow, chatShadowPartner, hears, isBareCharacter, mapShortcut, pressesWalkedToButton } from './shortcuts';
import { ACTIONS, actionByName, isSelfMatched, defaultBinding } from '../../shared/keys/actions';
import { parseBinding } from '../../shared/keys/binding';
import { bindKey, defaultSettings, parseSettings } from '../../shared/settings/settings';
import { MODES, type Mode } from '../../shared/keys/modes';
import { key, keyScreen } from '../../shared/keys/test-key';
import { matchesShiftToo } from '../../shared/keys/lookup';
import { DRAWER_ACTIONS } from '../../shared/keys/drawer-actions';

const mac = defaultSettings(true).keys;
const other = defaultSettings(false).keys;

describe('mapShortcut', () => {
  it('zooms in on Cmd+= and on Cmd+Plus, the same key with Shift, but only zoom in takes Shift', () => {
    const zoomIn = { kind: 'window-zoom', direction: 'in' };
    expect(mapShortcut(key({ code: 'Equal', metaKey: true }), keyScreen(mac))).toEqual(zoomIn);
    expect(mapShortcut(key({ code: 'Equal', metaKey: true, shiftKey: true }), keyScreen(mac))).toEqual(zoomIn);
    expect(mapShortcut(key({ code: 'Minus', metaKey: true, shiftKey: true }), keyScreen(mac))).toBeNull();
  });

  it('grows a pane on Alt+Shift+= given a keystroke whose fields live on its prototype, as a KeyboardEvent has them', () => {
    const fields = key({ code: 'Equal', altKey: true, shiftKey: true });
    expect(mapShortcut(Object.create(fields) as typeof fields, keyScreen(mac))).toEqual({ kind: 'terminal-resize', step: 1 });
  });

  it('leaves a Shift keystroke to a row bound to it before the Shift-tolerant one', () => {
    const keys = { ...mac, help: 'Cmd+Shift+=' };
    expect(mapShortcut(key({ code: 'Equal', metaKey: true, shiftKey: true }), keyScreen(keys))).toEqual({ kind: 'help' });
  });

  it('cycles projects, with the platform its own default decided', () => {
    expect(mapShortcut(key({ code: 'BracketRight', metaKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'project-next' });
    expect(mapShortcut(key({ code: 'BracketLeft', ctrlKey: true }), keyScreen(other)))
      .toEqual({ kind: 'project-previous' });
    // The other platform's key is not bound here, so it does nothing rather than doing both.
    expect(mapShortcut(key({ code: 'BracketRight', ctrlKey: true }), keyScreen(mac))).toBeNull();
  });

  it('reads the physical digit, whatever character Shift made of it', () => {
    expect(mapShortcut(key({ code: 'Digit3', key: '3', ctrlKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'project-jump', index: 2 });
    expect(mapShortcut(key({ code: 'Digit3', key: '#', ctrlKey: true, shiftKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'project-move', index: 2 });
  });

  it('focuses a pane by number on macOS only, and only in terminals mode', () => {
    expect(mapShortcut(key({ code: 'Digit1', metaKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'terminal-focus', index: 0 });
    expect(mapShortcut(key({ code: 'Digit1', metaKey: true }), keyScreen(mac, { mode: 'board' }))).toBeNull();
    expect(mapShortcut(key({ code: 'Digit1', metaKey: true }), keyScreen(other))).toBeNull();
  });

  it('moves between panes on Option+HJKL, whatever character Option made of the key', () => {
    expect(mapShortcut(key({ code: 'KeyH', key: '˙', altKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'terminal-move', direction: 'left' });
    expect(mapShortcut(key({ code: 'KeyH', key: '˙', altKey: true }), keyScreen(mac, { mode: 'nvim' }))).toBeNull();
  });

  // The screen whose keys you cannot remember is the screen you are looking at.
  it('opens help and settings from every mode', () => {
    for (const mode of MODES) {
      expect(mapShortcut(key({ code: 'KeyH', ctrlKey: true }), keyScreen(mac, { mode }))).toEqual({ kind: 'help' });
      expect(mapShortcut(key({ code: 'Comma', ctrlKey: true }), keyScreen(mac, { mode }))).toEqual({ kind: 'settings' });
    }
  });

  // Ctrl+W is backward-kill-word in bash, zsh and vim's insert mode, and the worktree list is global
  // scope, so binding the bare key would take it from every pane on every screen.
  it('leaves the bare Ctrl+W to the shell and opens the worktree list on Shift', () => {
    expect(mapShortcut(key({ code: 'KeyW', ctrlKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyW', ctrlKey: true }), keyScreen(other))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyW', ctrlKey: true, shiftKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'worktrees' });
  });

  // Ctrl+N is nvim's autocomplete and Ctrl+T is the shell's transpose. You leave a mode by naming a
  // different one.
  it('passes the mode key you are already on through to the screen', () => {
    expect(mapShortcut(key({ code: 'KeyN', ctrlKey: true }), keyScreen(mac, { mode: 'nvim' }))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyN', ctrlKey: true }), keyScreen(mac, { mode: 'board' })))
      .toEqual({ kind: 'mode-set', mode: 'nvim' });
    // Shift is what keeps Ctrl+Shift+N off nvim's autocomplete, so it is a different binding from the
    // one above and passes through on its own screen rather than on nvim's.
    expect(mapShortcut(key({ code: 'KeyN', ctrlKey: true, shiftKey: true }), keyScreen(mac, { mode: 'board' })))
      .toEqual({ kind: 'mode-set', mode: 'notes' });
    expect(mapShortcut(key({ code: 'KeyN', ctrlKey: true, shiftKey: true }), keyScreen(mac, { mode: 'notes' }))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyN', ctrlKey: true }), keyScreen(mac, { mode: 'notes' })))
      .toEqual({ kind: 'mode-set', mode: 'nvim' });
  });

  it('keeps the board keys on the board, so a bare D never reaches a shell', () => {
    expect(mapShortcut(key({ code: 'KeyD' }), keyScreen(mac, { mode: 'board' }))).toEqual({ kind: 'board-delete' });
    expect(mapShortcut(key({ code: 'KeyD' }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'ArrowUp' }), keyScreen(mac, { mode: 'board' })))
      .toEqual({ kind: 'board-select', direction: 'up' });
    expect(mapShortcut(key({ code: 'ArrowUp', shiftKey: true }), keyScreen(mac, { mode: 'board' })))
      .toEqual({ kind: 'board-move', direction: 'up' });
    expect(mapShortcut(key({ code: 'ArrowUp' }), keyScreen(mac))).toBeNull();
  });

  it('opens the filter on F and clears it on Shift+F, on the board only', () => {
    expect(mapShortcut(key({ code: 'KeyF' }), keyScreen(mac, { mode: 'board' }))).toEqual({ kind: 'board-filter' });
    expect(mapShortcut(key({ code: 'KeyF', shiftKey: true }), keyScreen(mac, { mode: 'board' }))).toEqual({ kind: 'board-filter-reset' });
    expect(mapShortcut(key({ code: 'KeyF' }), keyScreen(mac))).toBeNull();
  });

  it('follows a rebinding, and the pass-through rule follows it too', () => {
    const rebound = bindKey(defaultSettings(true), 'mode-nvim', 'Ctrl+J').keys;
    expect(mapShortcut(key({ code: 'KeyN', ctrlKey: true }), keyScreen(rebound, { mode: 'board' }))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyJ', ctrlKey: true }), keyScreen(rebound, { mode: 'board' })))
      .toEqual({ kind: 'mode-set', mode: 'nvim' });
    expect(mapShortcut(key({ code: 'KeyJ', ctrlKey: true }), keyScreen(rebound, { mode: 'nvim' }))).toBeNull();
  });

  it('never fires an action with no key', () => {
    const unbound = bindKey(defaultSettings(true), 'help', null).keys;
    expect(mapShortcut(key({ code: 'KeyH', ctrlKey: true }), keyScreen(unbound, { mode: 'board' }))).toBeNull();
  });

  // A binding names an exact keystroke. Loosen it and a modifier held along the way fires the same
  // action as the plain keystroke, which is another way of saying two shortcuts can never share a key.
  it('requires the exact modifiers a binding names, with none extra', () => {
    expect(mapShortcut(key({ code: 'Backspace', metaKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'terminal-input', data: '\x15' });
    expect(mapShortcut(key({ code: 'Backspace', metaKey: true, ctrlKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyS', ctrlKey: true }), keyScreen(mac))).toEqual({ kind: 'project-picker' });
    expect(mapShortcut(key({ code: 'KeyS', ctrlKey: true, altKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyS', ctrlKey: true, metaKey: true }), keyScreen(mac))).toBeNull();
  });

  it('leaves an unbound combination alone, so copy, paste and the window switcher still work', () => {
    expect(mapShortcut(key({ code: 'KeyC', metaKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyV', metaKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'BracketRight', metaKey: true, altKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyH', ctrlKey: true, shiftKey: true }), keyScreen(mac))).toBeNull();
    expect(mapShortcut(key({ code: 'KeyB', altKey: true }), keyScreen(mac))).toBeNull();
  });

  it('opens the project list and goes back to the last project from every mode', () => {
    for (const mode of MODES) {
      expect(mapShortcut(key({ code: 'KeyS', ctrlKey: true }), keyScreen(mac, { mode }))).toEqual({ kind: 'project-picker' });
      expect(mapShortcut(key({ code: 'KeyO', ctrlKey: true }), keyScreen(mac, { mode }))).toEqual({ kind: 'project-last' });
    }
  });

  it('keeps terminal-scoped actions off the screens that have no panes', () => {
    for (const mode of MODES.filter((mode) => mode !== 'terminals')) {
      expect(mapShortcut(key({ code: 'ArrowRight', metaKey: true }), keyScreen(mac, { mode }))).toBeNull();
      expect(mapShortcut(key({ code: 'ArrowLeft', metaKey: true }), keyScreen(mac, { mode }))).toBeNull();
      expect(mapShortcut(key({ code: 'Backspace', metaKey: true }), keyScreen(mac, { mode }))).toBeNull();
    }
  });
});

describe('matchesShiftToo', () => {
  const [wider, narrower] = DRAWER_ACTIONS.filter((entry) => entry.action.kind === 'drawer-resize');

  it('hears a Shift-too row with Shift held, and only that row', () => {
    expect(matchesShiftToo(wider, key({ code: 'Equal', altKey: true, shiftKey: true }), 'Alt+=')).toBe(true);
    expect(matchesShiftToo(wider, key({ code: 'Equal', altKey: true }), 'Alt+=')).toBe(false);
    expect(matchesShiftToo(narrower, key({ code: 'Minus', altKey: true, shiftKey: true }), 'Alt+-')).toBe(false);
  });

  it('reads a keystroke whose fields live on its prototype, as a KeyboardEvent has them', () => {
    const fields = key({ code: 'Equal', altKey: true, shiftKey: true });
    expect(matchesShiftToo(wider, Object.create(fields) as typeof fields, 'Alt+=')).toBe(true);
  });
});

describe('hears, over the action table', () => {
  it('ships no two actions on the same key, on any screen', () => {
    // Asked screen by screen, of the same function the handler asks. Two keys only clash if one screen
    // hears them both, which is what lets the board's Up and the manager's Up ship as they are — and
    // what would catch a new scope heard on a screen that already has that key.
    for (const isMac of [true, false]) {
      for (const mode of MODES) {
        const taken = new Map<string, string>();
        for (const entry of ACTIONS) {
          // The handwriting page showing, which hears the most keys a screen can: the notes' own, the ink
          // keys and the manager's, all at once.
          if (!hears(entry.scope, mode, true, false, true)) continue;
          const binding = defaultBinding(entry, isMac);
          if (binding === null) continue;
          expect(taken.get(binding), `${entry.name} and ${taken.get(binding)} both ship on ${binding} in ${mode}`)
            .toBeUndefined();
          taken.set(binding, entry.name);
        }
      }
    }
  });
});

describe('hears, on the manager page', () => {
  it('hears a manager-page key on every section the manager has', () => {
    expect(hears('manager-page', 'manager', true)).toBe(true);
    expect(hears('manager-page', 'board', true)).toBe(true);
    expect(hears('manager-page', 'log', true)).toBe(true);
  });

  it('does not hear it on a project, including on a project board', () => {
    expect(hears('manager-page', 'board', false)).toBe(false);
    expect(hears('manager-page', 'terminals', false)).toBe(false);
  });

  it('leaves every other scope deciding by mode alone', () => {
    expect(hears('board', 'board', false)).toBe(true);
    expect(hears('board', 'manager', true)).toBe(false);
    expect(hears('global', 'terminals', false)).toBe(true);
  });
});

describe('every shipped default reaches its own action', () => {
  // Every screen-scoped key, driven from its own scope: the board, whose keys used to live in a
  // switch, and every screen added since. A default typed as a key name the parser does not know is
  // otherwise green everywhere — unique name, non-empty description, no clash — until you press it.
  it('holds for every key that belongs to one screen', () => {
    for (const isMac of [true, false]) {
      const keys = defaultSettings(isMac).keys;
      for (const entry of ACTIONS) {
        const binding = keys[entry.name];
        // Unbound on this platform, so there is no key to press.
        if (entry.scope === 'global' || binding === null) continue;
        const stroke = parseBinding(binding)!;
        const pressed = key({
          code: stroke.code,
          ctrlKey: stroke.ctrl,
          metaKey: stroke.meta,
          altKey: stroke.alt,
          shiftKey: stroke.shift,
        });
        // The workers popup and the drawer's Explorer match their own keys; the window's lookup never
        // hears them, so a bare D still types into the Claude screen's prompt.
        if (isSelfMatched(entry.scope)) {
          expect(mapShortcut(pressed, keyScreen(keys, { chatFocused: true })), entry.name).not.toEqual(entry.action);
          continue;
        }
        // manager-page is not a mode: it is every section of the manager. Driven from its first section,
        // with the flag the renderer passes when the page you are on is the manager.
        // claude is the main session's screen beside the terminals, heard while it has the keyboard.
        // ink is the notes' handwriting page, heard in notes mode while that page is showing.
        const mode = entry.scope === 'manager-page' ? 'manager'
          : entry.scope === 'claude' || entry.scope === 'panel' || entry.scope === 'diff' ? 'terminals' : entry.scope === 'ink' ? 'notes' : entry.scope;
        const onManagerPage = entry.scope === 'manager-page';
        expect(mapShortcut(pressed, keyScreen(keys, { mode, onManagerPage, chatFocused: entry.scope === 'claude', inkShowing: entry.scope === 'ink', panelFocused: entry.scope === 'panel', diffFocused: entry.scope === 'diff' })), entry.name)
          .toEqual(entry.action);
      }
    }
  });
});

describe('the terminal panel with the keyboard', () => {
  const shipped = defaultSettings(false).keys;
  const typed = (mode: Mode, input: Parameters<typeof key>[0], keys = shipped) =>
    mapShortcut(key(input), keyScreen(keys, { mode, panelFocused: true, chatFocused: mode === 'terminals', onManagerPage: mode === 'manager' }));

  it('hears no key of the screen under it, on any screen', () => {
    for (const isMac of [true, false]) {
      const keys = defaultSettings(isMac).keys;
      for (const entry of ACTIONS) {
        const stroke = parseBinding(keys[entry.name] ?? '');
        if (stroke === null || entry.scope === 'global' || entry.scope === 'panel') continue;
        if (['terminal-copy', 'terminal-paste', 'terminal-input'].includes(entry.action.kind)) continue;
        for (const mode of MODES) {
          const input = { code: stroke.code, ctrlKey: stroke.ctrl, metaKey: stroke.meta, altKey: stroke.alt, shiftKey: stroke.shift };
          expect(typed(mode, input, keys), `${entry.name} on ${mode}`).not.toEqual(entry.action);
        }
      }
    }
  });

  it('leaves Escape and a bare letter to the shell', () => {
    for (const mode of MODES) {
      expect(typed(mode, { code: 'Escape', key: 'Escape' }), mode).toBeNull();
      expect(typed(mode, { code: 'KeyD', key: 'd' }), mode).toBeNull();
    }
  });

  it('still hears the global keys, its own, and copy and paste', () => {
    expect(typed('board', { code: 'Backquote', ctrlKey: true, shiftKey: true })).toEqual({ kind: 'panel-toggle' });
    expect(typed('board', { code: 'KeyJ', metaKey: true }, defaultSettings(true).keys)).toEqual({ kind: 'panel-toggle' });
    expect(typed('board', { code: 'KeyS', ctrlKey: true })).toEqual({ kind: 'project-picker' });
    expect(typed('terminals', { code: 'Equal', altKey: true })).toEqual({ kind: 'panel-resize', step: 1 });
    expect(typed('terminals', { code: 'Minus', altKey: true })).toEqual({ kind: 'panel-resize', step: -1 });
    expect(typed('board', { code: 'KeyV', ctrlKey: true, shiftKey: true })).toEqual({ kind: 'terminal-paste' });
  });

  it('leaves Ctrl+J to the shell off a mac, where it is a line feed', () => {
    expect(typed('terminals', { code: 'KeyJ', ctrlKey: true })).toBeNull();
  });
});

describe('the diff panel with the keyboard', () => {
  const shipped = defaultSettings(true).keys;
  const typed = (input: Parameters<typeof key>[0], boxTyping = false) => mapShortcut(key(input), keyScreen(shipped, { chatFocused: false, diffFocused: true, boxTyping }));

  it('hears its own keys, the global ones and the numbered pane keys, and nothing else of the terminals view', () => {
    expect(typed({ code: 'KeyD', metaKey: true })).toEqual({ kind: 'diff', command: 'toggle' });
    expect(typed({ code: 'KeyV', altKey: true })).toEqual({ kind: 'diff', command: 'code' });
    expect(typed({ code: 'KeyH', altKey: true })).toEqual({ kind: 'diff', command: 'leave' });
    expect(typed({ code: 'Equal', altKey: true, shiftKey: true })).toEqual({ kind: 'diff', command: 'wider' });
    expect(typed({ code: 'KeyJ', metaKey: true })).toEqual({ kind: 'panel-toggle' });
    expect(typed({ code: 'Digit2', metaKey: true })).toEqual({ kind: 'terminal-focus', index: 1 });
    expect(typed({ code: 'KeyZ', altKey: true })).toBeNull();
  });

  // Escape closes a comment box there; the Claude screen beside it would stop its turn on it.
  it('leaves Escape and the bare letters to the panel', () => {
    for (const code of ['Escape', 'KeyC', 'KeyN', 'KeyD']) expect(typed({ code }), code).toBeNull();
  });

  it('is opened from a Claude screen, whose own Alt+V stays the summary view', () => {
    const chat = keyScreen(shipped, { chatFocused: true });
    expect(mapShortcut(key({ code: 'KeyD', metaKey: true }), chat)).toEqual({ kind: 'diff', command: 'toggle' });
    expect(mapShortcut(key({ code: 'KeyV', altKey: true }), chat)).toEqual({ kind: 'chat', command: 'summary' });
  });

  it('leaves the caret keys to a comment being typed', () => {
    const rebound = { ...shipped, 'project-next': 'Cmd+Right' };
    const pressed = key({ code: 'ArrowRight', metaKey: true });
    expect(mapShortcut(pressed, keyScreen(rebound, { diffFocused: true, boxTyping: true }))).toBeNull();
    expect(mapShortcut(pressed, keyScreen(rebound, { diffFocused: true }))).toEqual({ kind: 'project-next' });
  });
});

describe('the handwriting page', () => {
  const p = key({ key: 'P', code: 'KeyP' });
  const toggle = key({ key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true });

  it('hears its keys in notes mode, only while the handwriting page is the one showing', () => {
    expect(mapShortcut(p, keyScreen(other, { mode: 'notes', inkShowing: true }))).toEqual({ kind: 'ink', command: 'pen' });
    expect(mapShortcut(p, keyScreen(other, { mode: 'notes' }))).toBeNull();
  });

  it('never hears them on another screen, whatever the page says', () => {
    for (const mode of MODES.filter((each) => each !== 'notes')) {
      expect(hears('ink', mode, false, false, true), mode).toBe(false);
      expect(hears('ink', mode, true, false, true), mode).toBe(false);
    }
  });

  it('hears the toggle on both pages of the notes, and nowhere else', () => {
    expect(mapShortcut(toggle, keyScreen(other, { mode: 'notes' }))).toEqual({ kind: 'notes-ink-toggle' });
    expect(mapShortcut(toggle, keyScreen(other, { mode: 'notes', inkShowing: true }))).toEqual({ kind: 'notes-ink-toggle' });
    expect(mapShortcut(toggle, keyScreen(other, { mode: 'board' }))).toBeNull();
  });
});

describe('isBareCharacter', () => {
  it('is the letter, digit or symbol somebody typed', () => {
    expect(isBareCharacter(key({ key: '1', code: 'Digit1' }))).toBe(true);
    expect(isBareCharacter(key({ key: 'y', code: 'KeyY' }))).toBe(true);
    expect(isBareCharacter(key({ key: ' ', code: 'Space' }))).toBe(true);
  });

  // The keys that mean something wherever they are pressed, and the ones a shell would run as a word.
  it('is not a key with a name', () => {
    expect(isBareCharacter(key({ key: 'Enter', code: 'Enter' }))).toBe(false);
    expect(isBareCharacter(key({ key: 'Escape', code: 'Escape' }))).toBe(false);
    expect(isBareCharacter(key({ key: 'ArrowDown', code: 'ArrowDown' }))).toBe(false);
  });

  it('is not a keystroke on its way to whoever owns that modifier', () => {
    expect(isBareCharacter(key({ key: 'n', code: 'KeyN', ctrlKey: true }))).toBe(false);
    expect(isBareCharacter(key({ key: 'y', code: 'KeyY', metaKey: true }))).toBe(false);
    expect(isBareCharacter(key({ key: 'y', code: 'KeyY', altKey: true }))).toBe(false);
  });

  // Shift is how a capital is typed, so `Continue? [Y/n]` can be answered the way it asks.
  it('is the capital a prompt asks for', () => {
    expect(isBareCharacter(key({ key: 'Y', code: 'KeyY', shiftKey: true }))).toBe(true);
  });
});

describe('the Claude screen in the terminals view', () => {
  const keys = defaultSettings(false).keys;
  // None ships, so a shadow is one a rebind makes.
  const shadowed = bindKey(defaultSettings(false), 'claude-new', 'Alt+N').keys;
  const alt = (code: string) => key({ code, altKey: true });

  it('answers a key it shares with the terminals while it has the keyboard, and leaves it to them otherwise', () => {
    expect(mapShortcut(alt('KeyN'), keyScreen(shadowed, { chatFocused: true }))).toEqual({ kind: 'chat', command: 'new' });
    expect(mapShortcut(alt('KeyN'), keyScreen(shadowed))).toEqual({ kind: 'terminal-name' });
  });

  // Main and every worker are Claude screens, so a shipped shadow leaves a pane key no pane hears.
  it('ships no key that hides a terminals key', () => {
    for (const shipped of [mac, other]) {
      expect(ACTIONS.filter((entry) => chatShadow(entry, shipped) !== undefined).map((entry) => entry.name)).toEqual([]);
    }
  });

  it('names the pane on Alt+N from it, and starts a new conversation on Alt+Shift+N', () => {
    expect(mapShortcut(alt('KeyN'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'terminal-name' });
    expect(mapShortcut(key({ code: 'KeyN', altKey: true, shiftKey: true }), keyScreen(keys, { chatFocused: true })))
      .toEqual({ kind: 'chat', command: 'new' });
  });

  it('puts the file letters up on Alt+O from it, and unfolds the selection on Alt+Shift+O', () => {
    expect(mapShortcut(alt('KeyO'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'terminal-file-hints' });
    expect(mapShortcut(key({ code: 'KeyO', altKey: true, shiftKey: true }), keyScreen(keys, { chatFocused: true })))
      .toEqual({ kind: 'chat', command: 'unfold' });
  });

  it('follows a link on Alt+G from it, and opens the menu beside the link on Alt+Shift+G', () => {
    expect(mapShortcut(alt('KeyG'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'chat', command: 'link' });
    expect(mapShortcut(key({ code: 'KeyG', altKey: true, shiftKey: true }), keyScreen(keys, { chatFocused: true })))
      .toEqual({ kind: 'chat', command: 'link-menu' });
  });

  it('still moves to the workers from it', () => {
    expect(mapShortcut(alt('KeyL'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'terminal-move', direction: 'right' });
  });

  // Main and every worker are Claude screens, so a shadow on Alt+J/K left no key to the pane below.
  it('moves between panes on Alt+J and K from it, and walks the conversation on Alt+Up and Down', () => {
    expect(mapShortcut(alt('KeyJ'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'terminal-move', direction: 'down' });
    expect(mapShortcut(alt('KeyK'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'terminal-move', direction: 'up' });
    expect(mapShortcut(alt('ArrowDown'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'chat', command: 'select-down' });
    expect(mapShortcut(alt('ArrowUp'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'chat', command: 'select-up' });
    expect(chatShadowPartner('terminal-move-down', keys)).toBeUndefined();
  });

  // Main and every worker are Claude screens, so a Claude key on Alt+F would leave no key that zooms one.
  it('zooms the pane on Alt+F from it, and turns fast mode on or off on Alt+Shift+F', () => {
    expect(mapShortcut(alt('KeyF'), keyScreen(keys, { chatFocused: true }))).toEqual({ kind: 'terminal-zoom' });
    expect(mapShortcut(key({ code: 'KeyF', altKey: true, shiftKey: true }), keyScreen(keys, { chatFocused: true })))
      .toEqual({ kind: 'chat', command: 'fast' });
    expect(chatShadowPartner('terminal-zoom', keys)).toBeUndefined();
  });

  it('keeps a selection key the settings file rebound', () => {
    const written = parseSettings({ keys: { 'claude-select-down': 'Alt+J' } }, false).keys;
    expect(written['claude-select-down']).toBe('Alt+J');
    expect(mapShortcut(alt('KeyJ'), keyScreen(written, { chatFocused: true }))).toEqual({ kind: 'chat', command: 'select-down' });
  });

  it('names the other half of a shadow from either side, and nothing where there is none', () => {
    expect(chatShadowPartner('terminal-name', shadowed)?.name).toBe('claude-new');
    expect(chatShadowPartner('claude-new', shadowed)?.name).toBe('terminal-name');
    expect(chatShadowPartner('claude-model', shadowed)).toBeUndefined();
  });

  // The box is a text box: Cmd+Left on a mac and Ctrl+Left elsewhere move its caret by a line and a
  // word.
  it('leaves every caret key to the box being typed in, on a mac and off one', () => {
    const codes = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Backspace'];
    const held = [{}, { metaKey: true }, { ctrlKey: true }, { altKey: true }];
    for (const shipped of [mac, other]) {
      for (const code of codes) {
        for (const modifier of held) {
          for (const shiftKey of [false, true]) {
            const action = mapShortcut(key({ code, shiftKey, ...modifier }), keyScreen(shipped, { chatFocused: true, boxTyping: true }));
            expect(action === null || action.kind === 'chat', `${code} ${JSON.stringify(modifier)} shift ${shiftKey}`).toBe(true);
          }
        }
      }
    }
  });

  it('still switches terminals on Cmd+Left and Right, and Ctrl off a mac, from a shell', () => {
    expect(mapShortcut(key({ code: 'ArrowRight', metaKey: true }), keyScreen(mac))).toEqual({ kind: 'terminal-next' });
    expect(mapShortcut(key({ code: 'ArrowLeft', ctrlKey: true }), keyScreen(other))).toEqual({ kind: 'terminal-previous' });
    expect(mapShortcut(key({ code: 'Backspace', metaKey: true }), keyScreen(mac)))
      .toEqual({ kind: 'terminal-input', data: '\x15' });
  });

  // An attachment thumbnail or a question's choices can hold the keyboard with no box being typed
  // in: there no caret moves, so the key is the pane's again.
  it('switches terminals from a Claude screen whose box is not being typed in', () => {
    expect(mapShortcut(key({ code: 'ArrowRight', metaKey: true }), keyScreen(mac, { chatFocused: true }))).toEqual({ kind: 'terminal-next' });
  });

  it('says the box keeps a caret key a terminals or global row is bound to, and nothing for any other scope', () => {
    expect(boxKeeps(actionByName('terminal-next')!, mac)).toBe(true);
    expect(boxKeeps(actionByName('terminal-next')!, other)).toBe(true);
    expect(boxKeeps(actionByName('terminal-move-down')!, mac)).toBe(false);
    expect(boxKeeps(actionByName('claude-select-down')!, mac)).toBe(false);
    expect(boxKeeps(actionByName('cards-project-previous')!, mac)).toBe(false);
  });

  it('does not hear what the agent on the screen lacks, nor lets it hide a terminals key', () => {
    const lacking = { chatFocused: true, agentLacks: new Set(['model' as const]) };
    expect(mapShortcut(alt('KeyM'), keyScreen(other, lacking))).toBeNull();
    expect(mapShortcut(alt('KeyV'), keyScreen(other, lacking))).toEqual({ kind: 'chat', command: 'summary' });
    const rebound = bindKey(defaultSettings(false), 'terminal-add', 'Alt+M').keys;
    expect(mapShortcut(alt('KeyM'), keyScreen(rebound, lacking))).toEqual({ kind: 'terminal-add', pane: 'terminal' });
  });

  it('finds the shadow a rebind makes', () => {
    const rebound = bindKey(defaultSettings(false), 'terminal-add', 'Alt+M').keys;
    expect(chatShadowPartner('terminal-add', rebound)?.name).toBe('claude-model');
    expect(mapShortcut(alt('KeyM'), keyScreen(rebound, { chatFocused: true }))).toEqual({ kind: 'chat', command: 'model' });
  });
});

describe('main with the keyboard beside another view', () => {
  const inMain = (mode: Mode, onManagerPage = false) => keyScreen(mac, { mode, onManagerPage, mainFocused: true, chatFocused: true });
  const alt = (code: string) => key({ code, altKey: true });

  it('hears the Claude screen\'s keys and none of the view\'s, so a D typed to main deletes no card', () => {
    expect(mapShortcut(alt('KeyV'), inMain('board'))).toEqual({ kind: 'chat', command: 'summary' });
    expect(mapShortcut(key({ code: 'KeyD' }), inMain('board'))).toBeNull();
  });

  it('goes to the view on the key naming it, which only the manager\'s main passes through', () => {
    expect(mapShortcut(key({ code: 'KeyB', ctrlKey: true }), inMain('board'))).toEqual({ kind: 'mode-set', mode: 'board' });
    expect(mapShortcut(key({ code: 'KeyT', ctrlKey: true }), inMain('terminals'))).toEqual({ kind: 'mode-set', mode: 'terminals' });
    expect(mapShortcut(key({ code: 'KeyT', ctrlKey: true }), inMain('terminals', true))).toBeNull();
  });

  it('resizes, zooms, puts the file letters up and moves right to the view', () => {
    expect(mapShortcut(alt('Equal'), inMain('board'))).toEqual({ kind: 'terminal-resize', step: 1 });
    expect(mapShortcut(alt('KeyF'), inMain('board'))).toEqual({ kind: 'terminal-zoom' });
    expect(mapShortcut(alt('KeyO'), inMain('board'))).toEqual({ kind: 'terminal-file-hints' });
    expect(mapShortcut(alt('KeyL'), inMain('board'))).toEqual({ kind: 'terminal-move', direction: 'right' });
  });

  // Swallowed rather than left to the box, where Option+J on a mac types a character.
  it('swallows the keys that need a worker, which act again beside the workers', () => {
    expect(mapShortcut(alt('KeyJ'), inMain('board'))).toEqual({ kind: 'idle' });
    expect(mapShortcut(alt('KeyZ'), inMain('board'))).toEqual({ kind: 'idle' });
    expect(mapShortcut(alt('KeyJ'), inMain('terminals'))).toEqual({ kind: 'terminal-move', direction: 'down' });
  });

  it('switches sides on Ctrl+Shift+Space from either one', () => {
    const space = key({ code: 'Space', ctrlKey: true, shiftKey: true });
    expect(mapShortcut(space, inMain('board'))).toEqual({ kind: 'side-switch' });
    expect(mapShortcut(space, keyScreen(mac, { mode: 'board' }))).toEqual({ kind: 'side-switch' });
  });

  it('collapses main on Ctrl+Shift+\\ from either side', () => {
    const backslash = key({ code: 'Backslash', ctrlKey: true, shiftKey: true });
    expect(mapShortcut(backslash, inMain('board'))).toEqual({ kind: 'main-collapse' });
    expect(mapShortcut(backslash, keyScreen(mac, { mode: 'browser' }))).toEqual({ kind: 'main-collapse' });
  });
});

describe('pressesWalkedToButton', () => {
  it('leaves a bare Enter or Space to a button Tab walked to', () => {
    expect(pressesWalkedToButton(key({ key: 'Enter' }), true)).toBe(true);
    expect(pressesWalkedToButton(key({ key: ' ' }), true)).toBe(true);
  });

  it('keeps every other key, a modified Enter, and any key away from a button that was not walked to', () => {
    expect(pressesWalkedToButton(key({ key: 'a' }), true)).toBe(false);
    expect(pressesWalkedToButton(key({ key: 'Enter', altKey: true }), true)).toBe(false);
    expect(pressesWalkedToButton(key({ key: 'Enter' }), false)).toBe(false);
  });
});

describe('caselessKey', () => {
  it('reads a Caps Lock capital as its letter and leaves a named key alone', () => {
    expect(['A', 'a', 'Enter', 'ArrowDown', '1'].map(caselessKey)).toEqual(['a', 'a', 'Enter', 'ArrowDown', '1']);
  });
});
