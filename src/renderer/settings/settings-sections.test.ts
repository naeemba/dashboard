import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings } from '../../shared/settings/settings';
import { settingKey, shownValue } from './settings-rows';
import { resetSection, rowsOf, SECTION_TITLES, settingsSections, shippedValues } from './settings-sections';

const settings = defaultSettings(true);

describe('settingsSections', () => {
  it('lists the sections in the side list\'s order, Theme first', () => {
    const sections = settingsSections(settings, 'darwin');
    expect(sections.map(({ title }) => title)).toEqual([...SECTION_TITLES]);
    expect(rowsOf(sections)[0].kind).toBe('theme');
  });

  it('ends each section with its own reset, and Advanced with everything\'s', () => {
    for (const section of settingsSections(settings, 'darwin')) {
      const last = section.groups.at(-1)!.rows;
      expect(last[0]).toMatchObject({ kind: 'reset-section', section: section.title });
      expect(last.some(({ kind }) => kind === 'reset-all')).toBe(section.title === 'Advanced');
    }
  });
});

describe('resetSection', () => {
  const changed = parseSettings({
    appearance: { v3: true }, theme: 'catppuccin-mocha', keys: { help: null, 'project-picker': 'F9' }, font: { size: 20 },
    budget: { limit: 'none', weeklyCap: 40 }, host: { port: 7777, token: 'abc' }, workers: { stallMinutes: 5, cap: 1 },
  }, true);

  it('puts back every row of the section and nothing else', () => {
    expect(resetSection(changed, 'Keys', 'darwin')).toEqual({ ...changed, keys: settings.keys });
    expect(resetSection(changed, 'Budget', 'darwin')).toEqual({ ...changed, budget: settings.budget });
    expect(resetSection(changed, 'Appearance', 'darwin')).toEqual({ ...changed, appearance: settings.appearance, theme: settings.theme });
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
      .toEqual(['not listening', 'the weekly cap', '2', 'Default', settings.keys.settings]);
    expect(shipped.has('host.token')).toBe(false);
  });

  it('has the look\'s own theme, and the colours only under a map of your own', () => {
    expect(shippedValues(parseSettings({ appearance: { v3: true } }, true), 'darwin').get('theme')).toBe('Near Black');
    expect(shippedValues(parseSettings({ theme: 'catppuccin-mocha' }, true), 'darwin').has('theme.red')).toBe(false);
    expect(shippedValues(parseSettings({ theme: { red: '#123456' } }, true), 'darwin').get('theme.red')).toBe(settings.theme.red);
  });

  it('differs from no row of a fresh install, on either system', () => {
    for (const platform of ['darwin', 'linux']) {
      const fresh = defaultSettings(platform === 'darwin');
      const shipped = shippedValues(fresh, platform);
      const changed = rowsOf(settingsSections(fresh, platform)).filter((row) => {
        const usual = shipped.get(settingKey(row) ?? '');
        return usual !== undefined && usual !== shownValue(row);
      });
      expect(changed).toEqual([]);
    }
  });
});
