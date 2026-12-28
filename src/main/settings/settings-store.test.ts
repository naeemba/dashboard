import { existsSync, lstatSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adoptedSettings, configFolder, readSettings, settingsFilePath, tidySettingsFile, writeSettings, writeSettingsSection } from './settings-store';
import { bindKey, defaultSettings } from '../../shared/settings/settings';
import { namedThemeColours } from '../../shared/settings/theme-choice';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';

function file(): string {
  return join(temporaryFolder('dashboard-settings-'), 'settings.json');
}

describe('settingsFilePath', () => {
  it('sits in configFolder, the dashboard folder the packaged .env is read from', () => {
    expect(configFolder({ XDG_CONFIG_HOME: '/elsewhere/config' }, '/home/me')).toBe(join('/elsewhere/config', 'dashboard'));
    expect(settingsFilePath({ XDG_CONFIG_HOME: '/elsewhere/config' }, '/home/me'))
      .toBe(join('/elsewhere/config', 'dashboard', 'settings.json'));
  });
});

describe('readSettings', () => {
  it('gives the defaults for a file that is not there', () => {
    expect(readSettings(file(), true)).toEqual(defaultSettings(true));
  });

  it('gives the defaults for a file that is not json', () => {
    const path = file();
    writeFileSync(path, '{ this is not json');
    expect(readSettings(path, true)).toEqual(defaultSettings(true));
  });

  it('reads what is there and defaults the rest', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ shellCommand: '/bin/fish' }));
    const settings = readSettings(path, true);
    expect(settings.shellCommand).toBe('/bin/fish');
    expect(settings.keys.help).toBe('Ctrl+H');
  });
});

describe('writeSettings', () => {
  it('makes the directory and writes something readable back', () => {
    const path = join(temporaryFolder('dashboard-settings-'), 'nested', 'settings.json');
    const settings = { ...defaultSettings(true), shellCommand: '/bin/fish' };
    writeSettings(path, settings, true);
    expect(readSettings(path, true)).toEqual(settings);
    // Indented, because the whole point of this file is that a person opens it.
    expect(readFileSync(path, 'utf8')).toContain('\n  "shellCommand"');
  });

  it('writes a built-in theme by its name and a colour of its own as a colour', () => {
    const path = file();
    const mocha = { ...defaultSettings(true), theme: namedThemeColours('catppuccin-mocha')! };
    writeSettings(path, mocha, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).theme).toBe('catppuccin-mocha');
    expect(readSettings(path, true)).toEqual(mocha);
    writeSettings(path, { ...mocha, theme: { ...mocha.theme, red: '#ff0000' } }, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).theme.red).toBe('#ff0000');
    // The shipped theme is the default, so choosing it leaves no colour in the file.
    writeSettings(path, defaultSettings(true), true);
    expect(JSON.parse(readFileSync(path, 'utf8')).theme).toEqual({});
  });

  it('keeps the file\'s own browser.proxy as typed, even one that does not parse', () => {
    const path = file();
    const proxy = { server: 'sock5://127.0.0.1:1080', hosts: ['*.instacoins.travel', 'test-*.internal'] };
    writeFileSync(path, JSON.stringify({ browser: { proxy } }));
    writeSettings(path, { ...defaultSettings(true), font: { name: 'Menlo', size: 14 } }, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).browser.proxy).toEqual(proxy);
  });

  it('keeps the file\'s own profiles and rules, over what the app read before', () => {
    const path = file();
    const own = { profiles: { quick: { agent: 'one', level: 'yolo' } }, rules: { worker: 'quick' }, projects: { '/crm': { rules: { main: 'quick' } } } };
    writeFileSync(path, JSON.stringify(own));
    writeSettings(path, { ...defaultSettings(true), profiles: { old: {} }, rules: {} }, true);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject(own);
    expect(JSON.parse(readFileSync(path, 'utf8')).profiles.old).toBeUndefined();
  });

  // Whoever is correcting the file has all of it still in there.
  it('refuses to write over a file that does not read, and leaves its bytes', () => {
    for (const text of ['{\n  "font": { "size": 14 },\n}\n', '', '[1]']) {
      const path = file();
      writeFileSync(path, text);
      expect(writeSettings(path, { ...defaultSettings(true), shellCommand: '/bin/fish' }, true)?.refused).toContain(path);
      expect(readFileSync(path, 'utf8')).toBe(text);
    }
  });

  it('keeps the file\'s $schema line, first, through a save and the launch tidy', () => {
    const path = file();
    const font = { name: 'Menlo', size: 14 };
    writeFileSync(path, JSON.stringify({ $schema: './settings.schema.json', font, zoom: 1 }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ $schema: './settings.schema.json', font });
    writeSettings(path, { ...defaultSettings(true), font }, true);
    expect(Object.entries(JSON.parse(readFileSync(path, 'utf8')))[0]).toEqual(['$schema', './settings.schema.json']);
  });

  it('puts a deleted file back with the profiles and rules the app read from it', () => {
    const path = file();
    const own = { profiles: { quick: { agent: 'one' } }, rules: { worker: 'quick' } };
    writeSettings(path, { ...defaultSettings(true), ...own }, true);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject(own);
  });

  it('writes no browser.proxy the file does not hold', () => {
    const path = file();
    writeFileSync(path, '{}');
    const proxy = { server: 'socks5://127.0.0.1:1080', hosts: ['*.instacoins.travel'] };
    writeSettings(path, { ...defaultSettings(true), browser: { idleMinutes: 30, proxy } }, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).browser?.proxy).toBeUndefined();
  });

  it('swallows a write it cannot do, the way the session file does', () => {
    expect(() => writeSettings('/', defaultSettings(true), true)).not.toThrow();
  });

  // The bug this guards: change one thing on the settings screen and the whole of everything else was
  // written as if you had picked it, so a default we later have to move never reaches you again.
  it('writes only what you chose', () => {
    const path = file();
    writeSettings(path, { ...defaultSettings(true), font: { name: 'Menlo', size: 14 } }, true);
    expect(JSON.parse(readFileSync(path, 'utf8')))
      .toEqual({ font: { name: 'Menlo', size: 14 }, theme: {}, keys: {}, host: {}, remote: {}, review: {}, updates: {}, errors: {}, notices: {}, explorer: {}, editor: {}, budget: {}, browser: {}, workers: {}, main: {}, jobs: {}, agents: {}, appearance: {}, features: {}, profiles: {}, rules: {}, projects: {} });
  });

  it('writes a key you chose, a key you cleared, and a colour you changed', () => {
    const path = file();
    const chosen = bindKey(defaultSettings(true), 'help', 'Ctrl+Shift+K');
    const settings = { ...bindKey(chosen, 'terminal-clear-line', null), theme: { ...chosen.theme, background: '#101010' } };
    writeSettings(path, settings, true);
    const written = JSON.parse(readFileSync(path, 'utf8'));
    expect(written.keys).toEqual({ help: 'Ctrl+Shift+K', 'terminal-clear-line': null });
    expect(written.theme).toEqual({ background: '#101010' });
    expect(readSettings(path, true)).toEqual(settings);
  });

  // Only what the file names survives a change to the shipped default. Anything it left out follows it —
  // here the mac build had asked for Cmd+Right and nobody chose either, so Linux gets Ctrl+Right.
  it('follows the shipped default the next time it changes', () => {
    const path = file();
    writeSettings(path, bindKey(defaultSettings(true), 'help', 'Ctrl+Shift+K'), true);
    expect(readSettings(path, false).keys)
      .toEqual({ ...defaultSettings(false).keys, help: 'Ctrl+Shift+K' });
  });

  posixModesOnly('answers a link whose end folder is not there as refused, naming the end, and makes no folder', () => {
    const end = join(temporaryFolder('dashboard-settings-'), 'gone', 'settings.json');
    const link = file();
    symlinkSync(end, link);
    const refused = { refused: `${link} not written: it links to ${end}, whose folder is not there` };
    expect(writeSettings(link, { ...defaultSettings(false), shellCommand: '/bin/fish' }, false)).toEqual(refused);
    expect(existsSync(dirname(end))).toBe(false);
  });
});

describe('tidySettingsFile', () => {
  // The file an older build wrote: every shipped key and colour spelled out as if you had picked them,
  // which is what stopped a default we later moved from ever reaching these people.
  it('takes out the lines that match what this build ships', () => {
    const path = file();
    const shipped = defaultSettings(true);
    writeFileSync(path, JSON.stringify({ ...shipped, font: { name: 'Menlo', size: shipped.font.size } }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8')))
      .toEqual({ font: { name: 'Menlo' }, theme: {}, keys: {}, host: {}, remote: {}, review: {}, updates: {}, errors: {}, notices: {}, explorer: {}, editor: {}, budget: {}, browser: {}, workers: {}, main: {}, jobs: {}, agents: {}, appearance: {}, features: {}, profiles: {}, rules: {}, projects: {} });
  });

  it('keeps the theme on screen when a map thins to nothing, on either look', () => {
    const tidied = (theme: unknown, v3: boolean): unknown => {
      const path = file();
      writeFileSync(path, JSON.stringify({ theme, appearance: { v3 } }));
      const before = readSettings(path, true).theme;
      tidySettingsFile(path, true);
      expect(readSettings(path, true).theme).toEqual(before);
      return JSON.parse(readFileSync(path, 'utf8')).theme;
    };
    const { background } = defaultSettings(true).theme;
    expect(tidied({ background }, true)).toBe('default');
    expect(tidied({ background }, false)).toEqual({});
    expect(tidied({}, true)).toEqual({});
  });

  // The rule is "this is what we ship, so leave it out", not "this line is called shellCommand". Nothing
  // here names a setting, so the setting somebody adds next is covered the day they add it — otherwise
  // its shipped value is written into everyone's file and frozen there, which is the whole failure this
  // function exists to stop, and every test would still be green.
  it('takes out any top-level line that matches, whatever it is called', () => {
    const path = file();
    const shipped: Record<string, unknown> = { ...defaultSettings(true) };
    const scalars = Object.entries(shipped).filter(([, value]) => typeof value !== 'object');
    expect(scalars.length).toBeGreaterThan(0);
    writeFileSync(path, JSON.stringify({ ...Object.fromEntries(scalars), mine: 'kept' }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ mine: 'kept' });
  });

  // You meant 13.0 and typed 130, and #fff instead of #ffffff. Both are refused when the file is read,
  // so the panes come up shipped-size and shipped-colour and you open the file to find the mistake. It
  // has to still be there.
  it('leaves a line it cannot read exactly where you typed it', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ font: { size: 130 }, theme: { background: '#fff' } }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8')))
      .toEqual({ font: { size: 130 }, theme: { background: '#fff' } });
  });

  // "theme" is a group here and a word there. Somebody reaching for a theme by name has to be able to
  // open the file and see what they typed, not an empty object where their word used to be.
  it('leaves a group the file gave a value instead of an object', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ theme: 'dark' }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ theme: 'dark' });
  });

  // Valid JSON, but not an object. There is nothing here to take a line out of, and turning the whole
  // file into one leaves nothing to fix.
  it('leaves a file that is json but not an object', () => {
    for (const text of ['null', '[1, 2]', '"hello"']) {
      const path = file();
      writeFileSync(path, text);
      tidySettingsFile(path, true);
      expect(readFileSync(path, 'utf8')).toBe(text);
    }
  });

  // Two actions on one key: reading the file takes the key off the loser, and writing that back would
  // say in the file that you asked for no key there. Then you fix the clash and it still does nothing.
  it('keeps both sides of a clash, so fixing one gives the other its key back', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ keys: { help: 'Ctrl+J', 'board-open': 'Ctrl+J' } }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).keys)
      .toEqual({ help: 'Ctrl+J', 'board-open': 'Ctrl+J' });
  });

  // The tidy keeps it; a save does not, because a save writes the settings parseSettings read and the
  // field was never in them. Both halves are pinned here so the first is not read as a promise.
  it('keeps a field this build knows nothing about, which a save then drops', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ somethingLater: 'mine' }));
    tidySettingsFile(path, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).somethingLater).toBe('mine');
    writeSettings(path, { ...defaultSettings(true), font: { name: 'Menlo', size: 14 } }, true);
    expect(JSON.parse(readFileSync(path, 'utf8')).somethingLater).toBe(undefined);
  });

  // A launch that takes nothing out must not touch the file, or a settings.json tracked in a dotfiles
  // repo shows up as changed after every start.
  it('does not rewrite a file it has nothing to take out of', () => {
    const path = file();
    writeSettings(path, { ...defaultSettings(true), font: { name: 'Menlo', size: 14 } }, true);
    const before = readFileSync(path, 'utf8');
    tidySettingsFile(path, true);
    expect(readFileSync(path, 'utf8')).toBe(before);
  });

  it('leaves a damaged file and a missing one alone', () => {
    const path = file();
    writeFileSync(path, '{ this is not json');
    tidySettingsFile(path, true);
    expect(readFileSync(path, 'utf8')).toBe('{ this is not json');
    const missing = file();
    tidySettingsFile(missing, true);
    expect(existsSync(missing)).toBe(false);
  });
});

describe('writeSettingsSection', () => {
  it('sets the cap and leaves every other line as it was', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ font: { size: 130 }, budget: { other: 1 } }));
    writeSettingsSection(path, 'budget', { limit: 'cap', weeklyCap: 74 });
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ font: { size: 130 }, budget: { other: 1, limit: 'cap', weeklyCap: 74 } });
  });

  it('writes the workers section the same way', () => {
    const path = file();
    writeFileSync(path, JSON.stringify({ workers: { cap: 2 } }));
    writeSettingsSection(path, 'workers', { everyModel: 'fable' });
    expect(readSettings(path, false).workers).toMatchObject({ cap: 2, everyModel: 'fable' });
  });

  it('makes the file when there is none', () => {
    const path = join(temporaryFolder('dashboard-settings-'), 'dashboard', 'settings.json');
    writeSettingsSection(path, 'budget', { weeklyCap: 50 });
    expect(readSettings(path, false).budget).toEqual({ limit: 'cap', weeklyCap: 50, dailyShare: null });
  });

  posixModesOnly('writes through a link chain whose target does not exist yet, leaving every link in place', () => {
    const target = file();
    const middle = file();
    const link = file();
    symlinkSync(target, middle);
    symlinkSync(middle, link);
    writeSettingsSection(link, 'budget', { weeklyCap: 40 });
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(lstatSync(middle).isSymbolicLink()).toBe(true);
    expect(readSettings(target, false).budget).toEqual({ limit: 'cap', weeklyCap: 40, dailyShare: null });
  });

  posixModesOnly('refuses a link whose end folder is not there, naming the end, and makes no folder', () => {
    const end = join(temporaryFolder('dashboard-settings-'), 'gone', 'settings.json');
    const link = file();
    symlinkSync(end, link);
    expect(() => writeSettingsSection(link, 'budget', { weeklyCap: 40 })).toThrow(`${link} not written: it links to ${end}, whose folder is not there`);
    expect(existsSync(dirname(end))).toBe(false);
  });

  it('refuses a file that is not a JSON object, and leaves it alone', () => {
    for (const text of ['{ "font": ', '[1]']) {
      const path = file();
      writeFileSync(path, text);
      expect(() => writeSettingsSection(path, 'budget', { weeklyCap: 74 })).toThrow('fix it, then try again');
      expect(readFileSync(path, 'utf8')).toBe(text);
    }
  });
});

// Every writer of the file, each through a symlink: the link stays a link, and its target is replaced by
// a rename, not rewritten in place, so a reader never meets half a file. A new writer goes in this list.
describe('every settings.json writer', () => {
  const writers: [string, (link: string) => void][] = [
    ['writeSettings', (link) => writeSettings(link, { ...defaultSettings(false), shellCommand: '/bin/fish' }, false)],
    ['tidySettingsFile', (link) => tidySettingsFile(link, false)],
    ['writeSettingsSection', (link) => writeSettingsSection(link, 'budget', { weeklyCap: 60 })],
  ];
  for (const [name, write] of writers) {
    posixModesOnly(`${name} replaces the link chain's target whole and leaves every link in place`, () => {
      const target = file();
      // The font line is the shipped one, so the tidy has something to take out.
      const original = JSON.stringify({ shellCommand: '/bin/zsh', font: defaultSettings(false).font });
      writeFileSync(target, original, { mode: 0o644 });
      const before = statSync(target);
      // Two hops, as a dotfiles folder that is itself a link into a repo makes.
      const middle = file();
      symlinkSync(target, middle);
      const link = file();
      symlinkSync(middle, link);
      write(link);
      const after = statSync(target);
      expect(lstatSync(link).isSymbolicLink()).toBe(true);
      expect(lstatSync(middle).isSymbolicLink()).toBe(true);
      expect(after.ino).not.toBe(before.ino);
      expect(after.mode & 0o777).toBe(0o600);
      expect(readFileSync(target, 'utf8')).not.toBe(original);
    });
  }
});

describe('adoptedSettings', () => {
  it('takes a file that says something new, and nothing from one that says what the app holds', () => {
    const path = file();
    const current = defaultSettings(false);
    writeFileSync(path, JSON.stringify({ budget: { weeklyCap: 74 } }));
    expect(adoptedSettings(path, current, false)?.budget).toEqual({ limit: 'cap', weeklyCap: 74, dailyShare: null });
    writeSettings(path, current, false);
    expect(adoptedSettings(path, current, false)).toBeNull();
  });

  it('keeps the live host token when the file has none', () => {
    const path = file();
    const current = { ...defaultSettings(false), host: { ...defaultSettings(false).host, token: 'secret' } };
    writeFileSync(path, '{}');
    expect(adoptedSettings(path, current, false)).toBeNull();
    writeFileSync(path, JSON.stringify({ budget: { weeklyCap: 74 } }));
    expect(adoptedSettings(path, current, false)?.host.token).toBe('secret');
  });

  it('takes nothing from a file that is gone or half-saved', () => {
    const path = file();
    expect(adoptedSettings(path, defaultSettings(false), false)).toBeNull();
    // A list would otherwise read as the defaults, and put every setting back.
    for (const text of ['{ "budget": ', '[]', 'null']) {
      writeFileSync(path, text);
      expect(adoptedSettings(path, { ...defaultSettings(false), zoom: 1.5 }, false)).toBeNull();
    }
  });
});
