import { describe, expect, it } from 'vitest';
import { parseBinding } from '../../shared/keys/binding';
import type { Mode } from '../../shared/keys/modes';
import { PASSED_THROUGH } from './shortcut-rows';
import { bindKey, defaultSettings } from '../../shared/settings/settings';
import { mapShortcut } from './shortcuts';
import { key, keyScreen } from '../../shared/keys/test-key';
import { heldPrefix, whichKeyRows, whichKeyStep, type Held } from './which-key';

const mac = defaultSettings(true).keys;
const ctrl: Held = { ctrl: true, meta: false, alt: false, shift: false };
const ctrlShift: Held = { ...ctrl, shift: true };
const cmd: Held = { ctrl: false, meta: true, alt: false, shift: false };
const alt: Held = { ctrl: false, meta: false, alt: true, shift: false };
const noDialog = () => false;

function rowFor(action: string, held: Held, keys = mac, mode: 'terminals' | 'board' | 'manager' = 'terminals') {
  return whichKeyRows(held, keyScreen(keys, { mode }), true).find((row) => row.action === action);
}

describe('heldPrefix', () => {
  it('answers with what is held while a modifier is pressed on its own', () => {
    expect(heldPrefix(key({ key: 'Control', ctrlKey: true }))).toEqual(ctrl);
    expect(heldPrefix(key({ key: 'Shift', ctrlKey: true, shiftKey: true }))).toEqual(ctrlShift);
  });

  it('says nothing for a key that starts something, so the panel goes when you press one', () => {
    expect(heldPrefix(key({ key: 'b', code: 'KeyB', ctrlKey: true }))).toBeNull();
  });

  it('refuses Shift on its own: a capital is typed with it', () => {
    expect(heldPrefix(key({ key: 'Shift', shiftKey: true }))).toBeNull();
  });

  it('reads a release the same way, so letting go of Shift widens the list back out', () => {
    expect(heldPrefix(key({ key: 'Shift', ctrlKey: true }))).toEqual(ctrl);
    expect(heldPrefix(key({ key: 'Control' }))).toBeNull();
  });
});

describe('whichKeyRows', () => {
  it('lists a key the Claude screen shares with the terminals once, as the screen\'s, while it has the keyboard', () => {
    const rebound = bindKey(defaultSettings(true), 'claude-new', 'Alt+N').keys;
    const rows = whichKeyRows(alt, keyScreen(rebound, { chatFocused: true }), true);
    expect(rows.some((row) => row.action === 'Start a new conversation')).toBe(true);
    expect(rows.some((row) => row.action === 'Name this pane')).toBe(false);
    expect(whichKeyRows(alt, keyScreen(rebound), true).some((row) => row.action === 'Name this pane')).toBe(true);
  });

  it('leaves out a pane key the Claude screen\'s box keeps while it is typed in', () => {
    const offersNext = (boxTyping: boolean): boolean => whichKeyRows(cmd, keyScreen(mac, { chatFocused: true, boxTyping }), true)
      .some((row) => row.action === 'Next terminal');
    expect(offersNext(true)).toBe(false);
    expect(offersNext(false)).toBe(true);
  });

  it('names only what is left to press', () => {
    expect(rowFor('Open the settings screen', ctrl)?.keys).toBe(',');
    expect(rowFor('Notes mode', ctrl)?.keys).toBe('Shift+N');
  });

  it('keeps a binding that wants more modifiers, and drops one that wants fewer', () => {
    expect(rowFor('List the worktrees cards were shipped into', ctrl)).toBeDefined();
    expect(rowFor('Open this dialog', ctrlShift)).toBeUndefined();
  });

  it('offers only what the screen you are on would hear', () => {
    const scrollback = "Open this pane's scrollback in nvim";
    expect(rowFor(scrollback, ctrl, mac, 'terminals')).toBeDefined();
    expect(rowFor(scrollback, ctrl, mac, 'board')).toBeUndefined();
  });

  it('leaves out the worker keys while main has the keyboard beside another view', () => {
    const offered = whichKeyRows(alt, keyScreen(mac, { mode: 'board', mainFocused: true, chatFocused: true }), true).map((row) => row.action);
    expect(offered).toContain('Move to the pane right');
    expect(offered).not.toContain('Move to the pane down');
  });

  it('says so on the key naming the mode you are already on', () => {
    expect(rowFor(PASSED_THROUGH, ctrl, mac, 'terminals')?.keys).toBe('T');
    expect(rowFor(PASSED_THROUGH, ctrl, mac, 'board')?.keys).toBe('B');
  });

  it('prints a numbered run as one row, and spells it out once one of it has moved', () => {
    expect(rowFor('Jump to a tab', ctrl)?.keys).toBe('1…9');
    const moved = bindKey(defaultSettings(true), 'project-jump-4', 'Ctrl+Alt+P').keys;
    expect(rowFor('Jump to a tab', ctrl, moved)).toBeUndefined();
    expect(rowFor('Jump to tab 4', ctrl, moved)?.keys).toBe('Alt+P');
  });

  it('leaves out an action with no key, which is not a key you could press', () => {
    const other = defaultSettings(false).keys;
    // Clearing the line ships unbound off macOS, where Ctrl+U already reaches the shell on its own.
    expect(other['terminal-clear-line']).toBeNull();
    expect(whichKeyRows(cmd, keyScreen(other), false)
      .some((row) => row.action === "Clear the shell's current line")).toBe(false);
  });

  it('comes back empty when nothing on this screen starts with what is held', () => {
    expect(whichKeyRows(alt, keyScreen(mac, { mode: 'board' }), true)).toEqual([]);
  });

  // The same check help.test.ts makes on the dialog, and the strip needs it more: the dialog prints the
  // binding, while this takes the binding apart and prints what is left of it, so a bug in `covers` or
  // in what is subtracted invents a key nobody bound. Put the held modifiers back on the row and the
  // window's own lookup has to answer.
  it('names only keys mapShortcut actually answers to', () => {
    const screens: readonly (readonly [Mode, boolean])[] = [
      ['terminals', false], ['board', false],
      ['manager', true], ['board', true], ['log', true],
    ];
    for (const [mode, onManagerPage] of screens) {
      for (const held of [ctrl, ctrlShift, cmd, alt]) {
        for (const row of whichKeyRows(held, keyScreen(mac, { mode, onManagerPage }), true)) {
          // The mode key you are already on is listed precisely because it does nothing here.
          if (row.action === PASSED_THROUGH) continue;
          // A collapsed family names its first and last key; both ends must work.
          for (const text of row.keys.split('…')) {
            const stroke = parseBinding(text);
            if (stroke === null) throw new Error(`${mode}: the strip printed ${text}, not a key`);
            const pressed = key({
              code: stroke.code,
              ctrlKey: stroke.ctrl || held.ctrl,
              metaKey: stroke.meta || held.meta,
              altKey: stroke.alt || held.alt,
              shiftKey: stroke.shift || held.shift,
            });
            expect(mapShortcut(pressed, keyScreen(mac, { mode, onManagerPage })), `${mode}: ${text}`).not.toBeNull();
          }
        }
      }
    }
  });
});

describe('whichKeyStep', () => {
  it('asks for the strip when a modifier goes down, and once only while it is held', () => {
    const down = key({ key: 'Control', ctrlKey: true });
    expect(whichKeyStep(down, noDialog, null)).toEqual({ kind: 'show', held: ctrl });
    expect(whichKeyStep(down, noDialog, ctrl)).toEqual({ kind: 'unchanged' });
  });

  it('asks again when a second modifier joins, so the list narrows under your hand', () => {
    expect(whichKeyStep(key({ key: 'Shift', ctrlKey: true, shiftKey: true }), noDialog, ctrl))
      .toEqual({ kind: 'show', held: ctrlShift });
  });

  it('takes the strip away when you press a key that starts something', () => {
    expect(whichKeyStep(key({ key: 'b', code: 'KeyB', ctrlKey: true }), noDialog, ctrl))
      .toEqual({ kind: 'hide' });
  });

  // Without this the strip would be told to hide on every character anybody types.
  it('says nothing changed when the strip is already down', () => {
    expect(whichKeyStep(key({ key: 'b', code: 'KeyB' }), noDialog, null)).toEqual({ kind: 'unchanged' });
  });

  it('stays away while a dialog is up, which owns the keyboard', () => {
    expect(whichKeyStep(key({ key: 'Control', ctrlKey: true }), () => true, null)).toEqual({ kind: 'unchanged' });
    expect(whichKeyStep(key({ key: 'Control', ctrlKey: true }), () => true, ctrl)).toEqual({ kind: 'hide' });
  });

  // The cheap question first: a dialog is found by walking a document full of terminal rows, and every
  // character anybody types arrives here.
  it('does not go looking for a dialog for a key that is not a modifier', () => {
    let asked = 0;
    whichKeyStep(key({ key: 'b', code: 'KeyB' }), () => { asked += 1; return false; }, null);
    expect(asked).toBe(0);
  });
});
