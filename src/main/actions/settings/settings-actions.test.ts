import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../../shared/settings/settings';
import type { Channels } from '../../app/channels';
import { writeSettings } from '../../settings/settings-store';
import { temporaryFolder } from '../../testing/temporary-folder';
import { posixModesOnly } from '../../testing/windows-skips';
import { settingsActions } from './settings-actions';

describe('settingsActions', () => {
  // Every door that writes settings.json: the screen's channel answers the refusal, and the saves
  // nobody watches (the host token, a joined screen's address) warn with it.
  posixModesOnly('answers or warns a refused write, never saved', async () => {
    const folder = temporaryFolder('settings-actions-');
    const file = join(folder, 'settings.json');
    symlinkSync(join(folder, 'gone', 'settings.json'), file);
    const handlers = new Map<string, (screen: unknown, settings: unknown) => Promise<unknown>>();
    const table = { handle: (channel: string, handler: never) => { handlers.set(channel, handler); } } as unknown as Channels;
    const warned: string[] = [];
    const told: unknown[] = [];
    const doors = settingsActions(table, {
      file, isMac: false, current: () => defaultSettings(false), warn: (message) => { warned.push(message); },
      writeFile: (next) => writeSettings(file, next, false), pickShell: () => 'zsh', keep: () => {},
      tell: (settings) => { told.push(settings); },
    });
    const refused = `${file} not written: it links to ${join(folder, 'gone', 'settings.json')}, whose folder is not there`;

    await expect(handlers.get('settings:write')!(null, defaultSettings(false)))
      .resolves.toEqual({ refused: `${refused}; the change holds until the file changes or the app restarts` });
    doors.save(defaultSettings(false));
    await new Promise((resolve) => setImmediate(resolve));
    expect(warned).toEqual([`${refused}; the change holds until the file changes or the app restarts`]);
    // Refused, it still holds in this run, so the window's copy follows it.
    expect(told).toEqual([defaultSettings(false)]);
  });

  // A joined screen's address is saved by main, not the window: untold, the window's next save (a zoom
  // key) would write the host it joined before back over it.
  it('tells the window what main saved on its own', async () => {
    const folder = temporaryFolder('settings-actions-');
    const table = { handle: () => {} } as unknown as Channels;
    const told: Array<[unknown, string]> = [];
    const doors = settingsActions(table, {
      file: join(folder, 'settings.json'), isMac: false, current: () => defaultSettings(false), warn: () => {},
      writeFile: () => undefined, pickShell: () => 'zsh', keep: () => {},
      tell: (settings, shell) => { told.push([settings, shell]); },
    });
    const joined = { ...defaultSettings(false), remote: { address: 'host-b:7000', token: 'secret' } };

    doors.save(joined);
    await new Promise((resolve) => setImmediate(resolve));
    expect(told).toEqual([[joined, 'zsh']]);
  });
});
