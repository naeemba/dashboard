import { describe, expect, it, vi } from 'vitest';
import { THEME } from '../../shared/app/theme';
import { SWITCHED_FEATURES } from '../../shared/features/feature-switches';
import { ACTIONS } from '../../shared/keys/actions';
import { bindKey, defaultSettings, parseSettings, type Settings } from '../../shared/settings/settings';
import { namedThemeColours } from '../../shared/settings/theme-choice';
import { off } from '../../shared/testing/features-off';
import { editedSettings, settingKey, type SettingsRow } from './settings-rows';
import { changedFrom, resetSection, rowsOf, SECTION_TITLES, settingsSections, shippedValues } from './settings-sections';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

const rowsListed = (from: Settings, platform: string): SettingsRow[] => rowsOf(settingsSections(from, platform));
const settings = defaultSettings(true);
const rows = rowsListed(settings, 'linux');

describe('settingsSections', () => {
  it('lists the sections in the side list\'s order, Theme first', () => {
    const sections = settingsSections(settings, 'darwin');
    expect(sections.map(({ title }) => title)).toEqual([...SECTION_TITLES]);
    expect(rowsOf(sections)[0].kind).toBe('theme');
  });

  it('lists the base parts always, and no choice of a look', () => {
    const look = settingsSections(settings, 'linux').flatMap(({ groups }) => groups).find(({ title }) => title === 'Look');
    expect(look?.rows.map(({ label }) => label)).toEqual(['Theme', 'Base parts', 'First steps']);
  });

  it('ends each section with its own reset, and Advanced with everything\'s', () => {
    for (const section of settingsSections(settings, 'darwin')) {
      const last = section.groups.at(-1)!.rows;
      expect(last[0]).toMatchObject({ kind: 'reset-section', section: section.title });
      expect(last.some(({ kind }) => kind === 'reset-all')).toBe(section.title === 'Advanced');
    }
  });

  it('lists every action, bound or not, unlike the help dialog', () => {
    const unbound = rowsListed(bindKey(settings, 'help', null), 'linux');
    const keyRows = unbound.filter((row) => row.kind === 'key');
    const named = keyRows.map((row) => row.name);
    // Set, not list: the screen groups its rows in its own order, which is not the table's.
    expect(new Set(named)).toEqual(new Set(ACTIONS.map((entry) => entry.name)));
    expect(named).toHaveLength(ACTIONS.length);
    expect(keyRows.find((row) => row.name === 'help')?.binding).toBeNull();
  });

  it('lists every colour, the font, the shell, the weather place and the resets', () => {
    const kinds = rows.map((row) => row.kind);
    expect(rows.filter((row) => row.kind === 'color')).toHaveLength(Object.keys(settings.theme).length);
    expect(kinds).toContain('font-name');
    expect(kinds).toContain('font-size');
    expect(kinds).toContain('shell');
    expect(kinds).toContain('weather-place');
    expect(kinds).toContain('reset-section');
    expect(kinds).toContain('reset-all');
  });

  it('names the editor files open in, VS Code alone with nvim turned off', () => {
    const editor = (from: Settings) => rowsListed(from, 'linux').find((row) => settingKey(row) === 'editor.code');
    expect(editor(settings)).toMatchObject({ value: 'nvim' });
    expect(editor(settings)).not.toHaveProperty('fixed');
    expect(editor(parseSettings({ editor: { code: true } }, true))).toMatchObject({ value: 'VS Code' });
    off.add('editor');
    expect(editor(settings)).toMatchObject({ value: 'VS Code', fixed: expect.stringContaining('nvim is turned off') });
    off.clear();
  });

  it('names the theme the colours are, Custom once a colour is its own', () => {
    expect(rows).toContainEqual(expect.objectContaining({ kind: 'theme', value: 'Near Black' }));
    const mocha = parseSettings({ theme: 'catppuccin-mocha' }, true);
    expect(rowsListed(mocha, 'linux')).toContainEqual(expect.objectContaining({ kind: 'theme', value: 'Catppuccin Mocha' }));
    const edited = editedSettings(mocha, { kind: 'color', name: 'red', label: 'red', value: '' }, '#123456');
    expect('settings' in edited && rowsListed(edited.settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'theme', value: 'Custom' }));
  });

  it('lists the host port and token', () => {
    const hosted = rowsListed(parseSettings({ host: { token: 'abc' } }, false), 'linux');
    expect(hosted).toContainEqual(expect.objectContaining({ kind: 'host-port', value: '' }));
    expect(hosted).toContainEqual(expect.objectContaining({ kind: 'host-token', value: 'abc' }));
    const listening = rowsListed(parseSettings({ host: { port: 7777 } }, false), 'linux');
    expect(listening).toContainEqual(expect.objectContaining({ kind: 'host-port', value: '7777' }));
  });

  it('lists the weekly cap, empty when none is set', () => {
    const row = { kind: 'budget-percentage', field: 'weeklyCap', noun: 'cap', empty: 'not set' };
    expect(rowsListed(parseSettings({}, false), 'linux')).toContainEqual(expect.objectContaining({ ...row, value: '' }));
    expect(rowsListed(parseSettings({ budget: { weeklyCap: 74 } }, false), 'linux')).toContainEqual(expect.objectContaining({ ...row, value: '74' }));
  });

  it('lists the cap per project and the total, empty for none', () => {
    const project = { kind: 'worker-cap', field: 'cap' };
    const total = { kind: 'worker-cap', field: 'totalCap' };
    expect(rowsListed(parseSettings({}, false), 'linux')).toEqual(expect.arrayContaining([expect.objectContaining({ ...project, value: '4' }), expect.objectContaining({ ...total, value: '8' })]));
    expect(rowsListed(parseSettings({ workers: { totalCap: 'none' } }, false), 'linux')).toContainEqual(expect.objectContaining({ ...total, value: '' }));
  });

  it('says off Linux that no cap holds an agent and the job queue is the only limit', () => {
    const agents = settingsSections(settings, 'darwin').flatMap(({ groups }) => groups).find(({ title }) => title === 'Agents');
    expect(agents).toEqual({ title: 'Agents', note: 'No memory cap on this system. The job queue is the only limit.', rows: [] });
  });
});

describe('the Features section', () => {
  const rows = (features: Partial<Settings['features']> = {}) => {
    const shipped = defaultSettings(false);
    const section = settingsSections({ ...shipped, features: { ...shipped.features, ...features } }, 'linux').find(({ title }) => title === 'Features');
    return new Map(section?.groups.flatMap((group) => group.rows).flatMap((row) => (row.kind === 'toggle' ? [[row.name as string, row]] : [])));
  };

  it('has a switch for every optional feature, each saying what it is', () => {
    expect([...rows().keys()]).toEqual(SWITCHED_FEATURES);
    for (const [name, row] of rows()) expect(row, name).toMatchObject({ value: 'on', about: expect.stringMatching(/\.$/) });
  });

  it('names what goes off with a feature, and the one a feature is off with', () => {
    expect(rows().get('manager')?.about).toContain('Markets and weather goes with it.');
    expect(rows().get('markets')?.about).not.toContain('Off while');
    expect(rows({ manager: false }).get('markets')).toMatchObject({ value: 'on', about: expect.stringContaining('Off while Manager is.') });
  });
});

describe('resetSection', () => {
  const changed = parseSettings({
    theme: 'catppuccin-mocha', keys: { help: null, 'project-picker': 'F9' }, font: { size: 20 },
    budget: { limit: 'none', weeklyCap: 40 }, host: { port: 7777, token: 'abc' }, workers: { stallMinutes: 5, cap: 1 },
  }, true);

  it('says on Advanced\'s own row that the token stays', () => {
    const about = (section: string) => rows.find((row) => row.kind === 'reset-section' && row.section === section)?.about;
    expect(about('Advanced')).toContain('The host token stays.');
    expect(about('Keys')).not.toContain('token');
  });

  it('puts back every row of the section and nothing else', () => {
    expect(resetSection(changed, 'Keys', 'darwin')).toEqual({ ...changed, keys: settings.keys });
    expect(resetSection(changed, 'Budget', 'darwin')).toEqual({ ...changed, budget: settings.budget });
    expect(resetSection(changed, 'Appearance', 'darwin')).toEqual({ ...changed, theme: settings.theme });
  });

  it('keeps the host token and a line written by hand, which no row shows', () => {
    expect(resetSection(changed, 'Advanced', 'darwin').host).toEqual({ ...settings.host, token: 'abc' });
    expect(resetSection(changed, 'Workers and jobs', 'darwin').workers).toEqual({ ...settings.workers, stallMinutes: 5 });
  });
});

describe('shippedValues', () => {
  it('words each default as its row does', () => {
    const shipped = shippedValues(settings, 'darwin');
    expect(['host.port', 'budget.limit', 'jobs.slots', 'theme', 'keys.settings'].map((key) => shipped.get(key)))
      .toEqual(['not listening', 'the weekly cap', '2', 'Near Black', settings.keys.settings]);
    expect(shipped.has('host.token')).toBe(false);
  });

  it('has the colours only under a map of your own, which is laid over Default', () => {
    expect(shippedValues(parseSettings({ theme: 'catppuccin-mocha' }, true), 'darwin').has('theme.red')).toBe(false);
    expect(shippedValues(parseSettings({ theme: { red: '#123456' } }, true), 'darwin').get('theme.red')).toBe(THEME.red);
  });
});

describe('changedFrom', () => {
  it('is null on every row of a fresh install, on either system', () => {
    for (const platform of ['darwin', 'linux']) {
      const fresh = defaultSettings(platform === 'darwin');
      const shipped = shippedValues(fresh, platform);
      expect(rowsOf(settingsSections(fresh, platform)).filter((row) => changedFrom(row, shipped) !== null)).toEqual([]);
    }
  });

  it.each([['near-black', '#eb5757'], ['catppuccin-mocha', '#f38ba8']])('marks only the edited colour of %s, with that theme\'s own beside it', (id, red) => {
    const edited = { ...settings, theme: { ...namedThemeColours(id)!, red: '#123456' } };
    const shipped = shippedValues(edited, 'darwin');
    const changed = rowsListed(edited, 'darwin').filter((row) => row.kind === 'color' && changedFrom(row, shipped) !== null);
    expect(changed.map((row) => [settingKey(row), changedFrom(row, shipped)])).toEqual([['theme.red', red]]);
  });

  it('is the default of a row that is not as shipped, and null beside it', () => {
    const changed = parseSettings({ font: { size: 20 }, keys: { help: null }, host: { token: 'abc' } }, true);
    const shipped = shippedValues(changed, 'darwin');
    const listed = rowsListed(changed, 'darwin');
    const from = (key: string) => changedFrom(listed.find((row) => settingKey(row) === key)!, shipped);
    expect(['font.size', 'keys.help', 'font.name', 'host.token'].map(from)).toEqual(['13', settings.keys.help, null, null]);
  });
});
