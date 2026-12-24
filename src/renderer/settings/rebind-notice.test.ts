import { describe, expect, it } from 'vitest';
import { bindKey, defaultSettings } from '../../shared/settings/settings';
import { rebindNotice } from './rebind-notice';

const settings = defaultSettings(true);

describe('rebindNotice', () => {
  it('names the Claude key that answers a terminals key it shares', () => {
    const keys = bindKey(settings, 'claude-new', 'Alt+N').keys;
    expect(rebindNotice('terminal-name', 'Alt+N', keys)).toBe('Alt+N is also "Start a new conversation". While the Claude screen has the keyboard, the Claude one answers it.');
  });

  it('says the box keeps a caret key a terminals row was put on', () => {
    const keys = bindKey(settings, 'terminal-add', 'Alt+Left').keys;
    expect(rebindNotice('terminal-add', 'Alt+Left', keys)).toBe("While you type in a Claude screen's box, Alt+Left moves the caret there instead.");
  });

  // The board's rows are never heard beside the Claude screen, so its box takes nothing from them.
  it('says nothing for a caret key on a row the Claude screen is never beside, or a plain rebind', () => {
    expect(rebindNotice('cards-project-previous', 'Cmd+Up', settings.keys)).toBe('');
    expect(rebindNotice('terminal-add', 'Ctrl+Alt+Left', bindKey(settings, 'terminal-add', 'Ctrl+Alt+Left').keys)).toBe('');
  });
});
