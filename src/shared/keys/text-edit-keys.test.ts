import { describe, expect, it } from 'vitest';
import { editsText } from './text-edit-keys';

describe('editsText', () => {
  it('is every key a text box moves its caret or selects with, on a mac and off one', () => {
    for (const binding of [
      'Left', 'Up', 'Shift+Down',
      'Cmd+Left', 'Cmd+Right', 'Cmd+Up', 'Cmd+Shift+Down',
      'Alt+Left', 'Alt+Shift+Right', 'Alt+Up',
      'Ctrl+Left', 'Ctrl+Right', 'Ctrl+Shift+Left', 'Ctrl+Down',
    ]) expect(editsText(binding), binding).toBe(true);
  });

  it('is every key a text box deletes a word or a line with', () => {
    for (const binding of ['Backspace', 'Cmd+Backspace', 'Alt+Backspace', 'Ctrl+Backspace']) {
      expect(editsText(binding), binding).toBe(true);
    }
  });

  // Two of Ctrl, Cmd and Alt together move no caret on any of the three systems, so a pane key may
  // live there: iTerm2 and Warp put theirs on Cmd+Alt with an arrow.
  it('leaves an arrow with two of Ctrl, Cmd and Alt, and every other key, to the shortcuts', () => {
    for (const binding of ['Cmd+Alt+Left', 'Ctrl+Alt+Right', 'Ctrl+Cmd+Up', 'Alt+J', 'Cmd+K', 'Ctrl+W', 'Enter']) {
      expect(editsText(binding), binding).toBe(false);
    }
  });

  it('is no key for an unbound action or a binding it cannot read', () => {
    expect(editsText(null)).toBe(false);
    expect(editsText('Hyper+Left')).toBe(false);
  });
});
