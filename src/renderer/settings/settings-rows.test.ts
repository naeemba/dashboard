import { describe, expect, it } from 'vitest';
import {
  canReset, controlOf, drawingOf, editedSettings, resetRow, settingKey, shownValue, toggled, withBudgetPercentage, withWorkerCap, type EditableRow, type SettingsRow,
} from './settings-rows';
import { rowsOf, settingsSections } from './settings-sections';
import { THEME } from '../../shared/app/theme';
import { bindKey, DEFAULT_FONT, DEFAULT_WEATHER_PLACE, defaultSettings, isOn, parseSettings, withoutShipped, type Settings } from '../../shared/settings/settings';
import { namedThemeColours, storedTheme } from '../../shared/settings/theme-choice';

const rowsListed = (from: Settings, platform: string): SettingsRow[] => rowsOf(settingsSections(from, platform));
const settings = defaultSettings(true);
const rows = rowsListed(settings, 'linux');

describe('withWorkerCap', () => {
  it('takes a whole number from 1, or empty for no cap', () => {
    const settings = parseSettings({ workers: { stallMinutes: 5 } }, false);
    expect(withWorkerCap(settings, 'cap', '2')?.workers).toEqual({ cap: 2, totalCap: 8, stallMinutes: 5, languageServers: false, extras: false, model: null, effort: null, everyModel: null });
    expect(withWorkerCap(settings, 'totalCap', '')?.workers).toEqual({ cap: 4, totalCap: null, stallMinutes: 5, languageServers: false, extras: false, model: null, effort: null, everyModel: null });
    expect(['0', '2.5', 'lots'].map((text) => withWorkerCap(settings, 'cap', text))).toEqual([null, null, null]);
  });
});

describe('withBudgetPercentage', () => {
  it('picks the limit a typed figure belongs to, and leaves it when the row is emptied', () => {
    const settings = parseSettings({ budget: { limit: 'none', weeklyCap: 74 } }, false);
    expect(withBudgetPercentage(settings, 'weeklyCap', 60).budget).toMatchObject({ limit: 'cap', weeklyCap: 60 });
    expect(withBudgetPercentage(settings, 'dailyShare', 15).budget).toMatchObject({ limit: 'pace', dailyShare: 15 });
    expect(withBudgetPercentage(settings, 'weeklyCap', null).budget).toMatchObject({ limit: 'none', weeklyCap: null });
  });
});

describe('toggled', () => {
  it('lists the way back to the welcome screen, with nothing to reset', () => {
    const [row] = rowsListed(settings, 'linux').filter(({ kind }) => kind === 'welcome');
    expect(row).toMatchObject({ label: 'First steps' });
    expect(canReset(settings, row)).toBe(false);
  });

  it('turns one on/off setting over and leaves the others', () => {
    const off = toggled(settings, 'errors');
    expect(off.errors).toEqual({ notify: false });
    expect(off.updates).toEqual(settings.updates);
    expect(isOn(toggled(off, 'errors'), 'errors')).toBe(true);
    expect(rowsListed(off, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'errors', value: 'off' }));
  });

  it('turns the notice sound off from its own row', () => {
    const off = toggled(settings, 'sound');
    expect(off.notices).toEqual({ sound: false });
    expect(rowsListed(off, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'sound', value: 'off' }));
  });

  it('turns pre-releases on from its own row, leaving the check on', () => {
    expect(rowsListed(settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'preReleases', value: 'off' }));
    expect(toggled(settings, 'preReleases').updates).toEqual({ check: true, preReleases: true });
  });

  // A toggle in the workers section keeps the caps beside it.
  it('turns workers\' language servers on and keeps the caps', () => {
    expect(rowsListed(settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'languageServers', value: 'off' }));
    const on = toggled(settings, 'languageServers');
    expect(on.workers).toEqual({ ...settings.workers, languageServers: true });
  });

  it('turns workers\' extras on beside their language servers', () => {
    expect(rowsListed(settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'extras', value: 'off' }));
    expect(toggled(settings, 'extras').workers).toEqual({ ...settings.workers, extras: true });
  });

  // Two toggles share the updates section, so turning one over must keep the other.
  it('turns over a toggle that shares its section with another', () => {
    expect(toggled(settings, 'preReleases').updates).toEqual({ check: settings.updates.check, preReleases: !settings.updates.preReleases });
  });
});

describe('editedSettings', () => {
  const stored = parseSettings({ font: { name: 'Fira Code' }, weatherPlace: 'Oslo', host: { port: 7777 }, budget: { limit: 'cap', weeklyCap: 74 } }, true);
  const storedRows = rowsListed(stored, 'linux');
  const rowOf = <Kind extends EditableRow['kind']>(kind: Kind, field?: string): Extract<EditableRow, { kind: Kind }> =>
    storedRows.find((row): row is Extract<EditableRow, { kind: Kind }> => row.kind === kind && (field === undefined || ('field' in row && row.field === field)))!;
  const edited = (row: EditableRow, text: string) => editedSettings(stored, row, text);

  it('reads an empty box as the shipped place, no port and no figure', () => {
    expect(edited(rowOf('weather-place'), '')).toMatchObject({ settings: { weatherPlace: DEFAULT_WEATHER_PLACE } });
    expect(edited(rowOf('host-port'), '')).toMatchObject({ settings: { host: { port: null } } });
    expect(edited(rowOf('budget-percentage', 'weeklyCap'), '')).toMatchObject({ settings: { budget: { limit: 'cap', weeklyCap: null } } });
    expect(edited(rowOf('shell'), '')).toMatchObject({ settings: { shellCommand: '' } });
  });

  it('takes a value in range into its field', () => {
    const colour = rowOf('color');
    expect(edited(colour, '#123456')).toMatchObject({ settings: { theme: { [colour.name]: '#123456' } } });
    expect(edited(rowOf('font-size'), '14')).toMatchObject({ settings: { font: { name: 'Fira Code', size: 14 } } });
    expect(edited(rowOf('host-port'), '8080')).toMatchObject({ settings: { host: { port: 8080 } } });
    expect(edited(rowOf('budget-percentage', 'dailyShare'), '15')).toMatchObject({ settings: { budget: { limit: 'pace', dailyShare: 15 } } });
    expect(edited(rowOf('worker-cap', 'cap'), '2')).toMatchObject({ settings: { workers: { cap: 2 } } });
    expect(edited(rowOf('weather-place'), 'Bergen')).toMatchObject({ settings: { weatherPlace: 'Bergen' } });
    expect(edited(rowOf('shell'), '/bin/zsh -l')).toMatchObject({ settings: { shellCommand: '/bin/zsh -l' } });
  });

  it('trims the box before reading it', () => {
    expect(edited(rowOf('weather-place'), '  Bergen ')).toMatchObject({ settings: { weatherPlace: 'Bergen' } });
    const colour = rowOf('color');
    expect(edited(colour, ' #123456')).toMatchObject({ settings: { theme: { [colour.name]: '#123456' } } });
  });

  it('refuses a value out of range with the sentence the screen shows', () => {
    expect([
      edited(rowOf('color'), 'red'),
      edited(rowOf('font-size'), '100'),
      edited(rowOf('host-port'), '70000'),
      edited(rowOf('budget-percentage', 'weeklyCap'), '0'),
      edited(rowOf('budget-percentage', 'dailyShare'), 'lots'),
      edited(rowOf('worker-cap', 'totalCap'), '0'),
    ]).toEqual([
      { refused: '"red" is not a colour. Write it as #cc6666.' },
      { refused: '"100" is not a font size. Anything from 6 to 72.' },
      { refused: '"70000" is not a port. Anything from 1 to 65535, or empty to stop listening.' },
      { refused: '"0" is not a cap: a percentage above 0 and at most 100, or empty for not set.' },
      { refused: '"lots" is not a daily share: a percentage above 0 and at most 100, or empty for a seventh of the week.' },
      { refused: '"0" is not a number of workers: a whole number from 1, or empty for no cap.' },
    ]);
    expect(edited(rowOf('font-size'), '')).toEqual({ refused: '"" is not a font size. Anything from 6 to 72.' });
  });
  // The job queue's gate: read at its next look, so a change holds or frees the next start at once.
  it('sets a job gate figure, empty for its default, and refuses one out of range', () => {
    expect(storedRows.filter((row) => row.kind === 'job-setting').map((row) => [row.label, row.value])).toEqual([
      ['Jobs at once', '2'],
      ['Load per core', '1'],
      ['Free memory, in gigabytes', '6'],
      ['Longest job, in minutes', '60'],
    ]);
    expect(edited(rowOf('job-setting', 'slots'), '3')).toMatchObject({ settings: { jobs: { slots: 3, loadPerCore: 1, memoryGigabytes: 6, ceilingMinutes: 60 } } });
    expect(edited(rowOf('job-setting', 'loadPerCore'), '0.75')).toMatchObject({ settings: { jobs: { loadPerCore: 0.75 } } });
    expect(edited(rowOf('job-setting', 'memoryGigabytes'), '')).toMatchObject({ settings: { jobs: { memoryGigabytes: 6 } } });
    expect(edited(rowOf('job-setting', 'slots'), '1.5')).toEqual({ refused: '"1.5" is not a whole number from 1, or empty for the default.' });
    expect(edited(rowOf('job-setting', 'memoryGigabytes'), 'lots')).toEqual({ refused: '"lots" is not a number of gigabytes above 0, or empty for the default.' });
  });
  it('sets the limit of messages between two sessions, 0 for none and empty for its default, and refuses any other text', () => {
    expect(rowOf('exchange-limit')).toMatchObject({ label: 'Messages between two sessions', value: '10' });
    expect(rowsListed(parseSettings({ messages: { exchangeLimit: 25 } }, true), 'linux')).toContainEqual(expect.objectContaining({ kind: 'exchange-limit', value: '25' }));
    expect(['25', '0', ''].map((text) => edited(rowOf('exchange-limit'), text)))
      .toMatchObject([25, 0, 10].map((exchangeLimit) => ({ settings: { messages: { exchangeLimit } } })));
    for (const text of ['-1', '2.5', 'lots']) {
      expect(edited(rowOf('exchange-limit'), text)).toEqual({ refused: `"${text}" is not a number of messages: a whole number from 1, 0 for no limit, or empty for the default.` });
    }
  });
  // An agent's scope caps: read when a scope starts, so a change reaches the next agent started.
  it('sets an agent cap, empty for its default, and refuses one out of range', () => {
    expect(storedRows.filter((row) => row.kind === 'agent-cap').map((row) => [row.label, row.value])).toEqual([
      ['Memory of an agent, in gigabytes', '4'],
      ['Processes of an agent', '1024'],
    ]);
    expect(edited(rowOf('agent-cap', 'memoryMaxGigabytes'), '5.5')).toMatchObject({ settings: { agents: { memoryMaxGigabytes: 5.5, tasksMax: 1024 } } });
    expect(edited(rowOf('agent-cap', 'tasksMax'), '')).toMatchObject({ settings: { agents: { tasksMax: 1024 } } });
    expect(edited(rowOf('agent-cap', 'tasksMax'), '10.5')).toEqual({ refused: '"10.5" is not a whole number from 1, or empty for the default.' });
    expect(edited(rowOf('agent-cap', 'memoryMaxGigabytes'), '0')).toEqual({ refused: '"0" is not a number of gigabytes above 0, or empty for the default.' });
    // settings.json written before the scopes lost their high mark still reads, its old field dropped.
    expect(parseSettings({ agents: { memoryHighGigabytes: 5, memoryMaxGigabytes: 6 } }, true).agents).toEqual({ memoryMaxGigabytes: 6, tasksMax: 1024 });
  });
});

describe('settingKey', () => {
  // The line a row names is the line its default is read from and searched by, so a wrong one would
  // reset something else.
  it('names a setting that exists for every row that has one, and none twice', () => {
    const keys = rows.map(settingKey).filter((key) => key !== null);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      const value = key.split('.').reduce<unknown>((from, field) => (from as Record<string, unknown>)[field], settings);
      expect(value, key).not.toBeUndefined();
    }
  });
});

describe('shownValue', () => {
  it('says an empty value in words', () => {
    const empty = rowsListed(parseSettings({ workers: { cap: 'none' }, keys: { help: null } }, true), 'linux');
    const shown = (key: string) => shownValue(empty.find((row) => settingKey(row) === key)!);
    expect(['host.port', 'budget.weeklyCap', 'budget.dailyShare', 'workers.cap', 'shellCommand', 'keys.help', 'font.size'].map(shown))
      .toEqual(['not listening', 'not set', 'a seventh of the week', 'no cap', 'from the environment', 'unbound', '13']);
    expect(shownValue(empty.find((row) => row.kind === 'reset-all')!)).toBe('Enter');
  });
});

describe('resetRow', () => {
  const rowAt = (from: Settings, key: string) => rowsListed(from, 'linux').find((row) => settingKey(row) === key)!;

  it('puts one setting back and leaves the one beside it', () => {
    const changed = parseSettings({ font: { name: 'Fira Code', size: 20 }, shellCommand: '/bin/fish', updates: { check: false, preReleases: true } }, true);
    expect(resetRow(changed, rowAt(changed, 'font.size'), true).font).toEqual({ name: 'Fira Code', size: DEFAULT_FONT.size });
    expect(resetRow(changed, rowAt(changed, 'shellCommand'), true).shellCommand).toBe('');
    expect(resetRow(changed, rowAt(changed, 'updates.preReleases'), true).updates).toEqual({ check: false, preReleases: false });
    expect(resetRow(settings, rowAt(settings, 'updates.preReleases'), true)).toBe(settings);
  });

  it('puts the editor files open in back to nvim', () => {
    const code = toggled(settings, 'filesInCode');
    expect(resetRow(code, rowAt(code, 'editor.code'), true).editor).toEqual({ code: false });
  });

  it('puts a key back on its own platform\'s default', () => {
    const changed = bindKey(settings, 'help', 'F9');
    expect(resetRow(changed, rowAt(changed, 'keys.help'), true).keys).toEqual(settings.keys);
  });

  it('takes Near Black back, and a colour only in a map of your own', () => {
    const mocha = parseSettings({ theme: 'catppuccin-mocha' }, true);
    expect(rowsListed(resetRow(mocha, rowAt(mocha, 'theme'), true), 'linux')).toContainEqual(expect.objectContaining({ kind: 'theme', value: 'Near Black' }));
    expect(resetRow(mocha, rowAt(mocha, 'theme.red'), true)).toBe(mocha);
    expect(canReset(mocha, rowAt(mocha, 'theme.red'))).toBe(false);
    const own = parseSettings({ theme: { red: '#123456', blue: '#abcdef' } }, true);
    expect(resetRow(own, rowAt(own, 'theme.red'), true).theme).toEqual({ ...THEME, blue: '#abcdef' });
  });

  it.each(['near-black', 'catppuccin-mocha'])('gives an edited %s its own colour back', (id) => {
    const theme = namedThemeColours(id)!;
    const edited = { ...settings, theme: { ...theme, red: '#123456' } };
    expect(resetRow(edited, rowAt(edited, 'theme.red'), true).theme).toEqual(theme);
  });

  it('leaves the other edited colour of a theme, after a save and a reopen too', () => {
    const edited = { ...settings, theme: { ...settings.theme, red: '#123456', blue: '#abcdef' } };
    const reopened = parseSettings(withoutShipped({ ...edited, theme: storedTheme(edited.theme) }, true), true);
    for (const from of [edited, reopened]) {
      expect(resetRow(from, rowAt(from, 'theme.red'), true).theme).toEqual({ ...settings.theme, blue: '#abcdef' });
    }
  });

  it('leaves the host token, and has nothing to put back on a row that only does something', () => {
    const hosted = parseSettings({ host: { token: 'abc' } }, true);
    expect(canReset(hosted, rowAt(hosted, 'host.token'))).toBe(false);
    expect(resetRow(hosted, rowAt(hosted, 'host.token'), true)).toBe(hosted);
    expect(canReset(hosted, { kind: 'reset-all', label: '' })).toBe(false);
  });
});

describe('controlOf', () => {
  const controls = (kind: string) => [...new Set(rows.filter((row) => row.kind === kind).map(controlOf))];

  it('draws what Enter does: turns over, lists, takes a key or a value, copies, opens or resets', () => {
    expect(controls('toggle')).toEqual(['switch']);
    expect(['theme', 'font-name', 'budget-limit', 'editor', 'new-chat'].flatMap(controls)).toEqual(['list', 'list', 'list', 'list', 'list']);
    expect(controls('key')).toEqual(['key']);
    expect(['color', 'font-size', 'shell', 'worker-cap'].flatMap(controls)).toEqual(['value', 'value', 'value', 'value']);
    expect(controls('host-token')).toEqual(['copy']);
    expect(['base-parts', 'welcome'].flatMap(controls)).toEqual(['open', 'open']);
    expect(['reset-section', 'reset-all'].flatMap(controls)).toEqual(['reset', 'reset']);
  });
});

describe('drawingOf', () => {
  it('says how a row is drawn: a switch by its state, a key by its binding, a colour with its swatch', () => {
    const drawn = (key: string) => drawingOf(rows.find((row) => settingKey(row) === key)!);
    expect(drawn('errors.notify')).toMatchObject({ control: 'switch', isOn: true });
    expect(drawn('keys.board-add')).toMatchObject({ control: 'key', binding: 'N', text: 'N' });
    expect(drawingOf({ kind: 'color', label: 'Blue', name: 'blue', value: '#0000ff' })).toMatchObject({ control: 'value', swatch: '#0000ff' });
    expect(drawn('host.port')).toMatchObject({ control: 'value', text: 'not listening', isUnset: true });
  });
});
