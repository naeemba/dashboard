import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/settings/settings';
import {
  keysLine, keyStep, onRow, openSection, putAway, rowsShown, searched, sectionAt, sectionsShown, stepRow, stepSection, titlesShown, type Place,
} from './settings-place';
import { settingKey, toggled } from './settings-rows';
import { rowsOf, settingsSections, shippedValues } from './settings-sections';

const settings = defaultSettings(true);
const sections = settingsSections(settings, 'darwin');
const start: Place = { query: '', section: 'Appearance', row: 0 };
const search = (query: string): Place => searched(start, query);
// As the box does it: one search a letter.
const typed = (from: Place, text: string): Place => [...text].reduce((place, letter) => searched(place, place.query + letter), from);
const found = (query: string) => rowsShown(sections, search(query)).map(settingKey);

describe('sectionsShown', () => {
  it('shows the open section alone while nothing is typed', () => {
    expect(sectionsShown(sections, { ...start, section: 'Budget' }).map(({ title }) => title)).toEqual(['Budget']);
    expect(sectionsShown(sections, { ...start, query: '  ' })).toHaveLength(1);
  });

  it('finds a row by its name, its sentence, its line in the file and the titles over it', () => {
    expect(found('slanted')).toEqual(['explorer.showHidden']);
    expect(found('dot files')).toEqual(['keys.explorer-show-hidden', 'explorer.showHidden']);
    expect(found('loop CI green')).toEqual(['review.autoMerge']);
    expect(found('jobs.memoryGigabytes')).toEqual(['jobs.memoryGigabytes']);
    expect(found('colours red')).toContain('theme.red');
    expect(found('keys.help')).toContain('keys.help');
  });

  it('finds a reset by its name, not by the sentence every one of them has', () => {
    const resets = (query: string) => rowsShown(sections, search(query)).filter(({ kind }) => kind.startsWith('reset-')).map(({ label }) => label);
    expect([resets('section'), resets('default')]).toEqual([[], []]);
    expect(resets('reset keys')).toEqual(['Reset Keys']);
    expect(resets('reset')).toHaveLength(sections.length + 1);
  });

  it('searches every section and leaves out one with no match', () => {
    const titles = sectionsShown(sections, search('claude')).map(({ title }) => title);
    expect(titles).toContain('Keys');
    expect(titles).toContain('Workers and jobs');
    expect(titles).not.toContain('Budget');
    expect(titlesShown(sections, search('claude'))).toEqual(titles);
    expect(titlesShown(sections, start)).toHaveLength(sections.length);
  });

  it('shows nothing for a search that matches nothing', () => {
    expect(rowsShown(sections, search('zzzz'))).toEqual([]);
    expect(stepSection(sections, search('zzzz'), 1)).toEqual(search('zzzz'));
  });
});

describe('walking', () => {
  it('stops at the ends of the rows', () => {
    const last = rowsShown(sections, start).length - 1;
    expect(stepRow(sections, start, -1).row).toBe(0);
    expect(stepRow(sections, start, 1).row).toBe(1);
    expect(stepRow(sections, { ...start, row: last }, 10).row).toBe(last);
  });

  it('opens the next section on its first row, and stops at the ends', () => {
    expect(stepSection(sections, { ...start, row: 3 }, 1)).toEqual({ query: '', section: 'Features', row: 0 });
    expect(stepSection(sections, start, -1).section).toBe('Appearance');
    expect(stepSection(sections, { ...start, section: 'Advanced' }, 1).section).toBe('Advanced');
  });

  it('goes to a section\'s first match in a search', () => {
    const place = search('claude');
    const next = openSection(sections, place, 'Workers and jobs');
    expect(sectionAt(sections, next)).toBe('Workers and jobs');
    expect(sectionAt(sections, stepRow(sections, next, -1))).not.toBe('Workers and jobs');
    expect(stepSection(sections, place, titlesShown(sections, place).indexOf('Workers and jobs'))).toEqual(next);
  });
});

describe('searched', () => {
  it('selects the first match of each new search', () => {
    expect(searched({ ...start, row: 5 }, 'font').row).toBe(0);
  });

  it('deleted letter by letter, goes back to the section that was open', () => {
    const budget: Place = { ...start, section: 'Budget' };
    const deleted = ['ceilin', 'ceil', 'c', ''].reduce(searched, typed(budget, 'ceiling'));
    expect(deleted).toEqual(budget);
  });
});

describe('putAway', () => {
  it('opens the section of the row it was on, still on it', () => {
    const place = putAway(sections, typed(start, 'ceilingMinutes'));
    expect(place.section).toBe('Workers and jobs');
    expect(settingKey(rowsShown(sections, place)[place.row])).toBe('jobs.ceilingMinutes');
  });

  it('after finding nothing, goes back to the section that was open', () => {
    const budget: Place = { ...start, section: 'Budget' };
    for (const query of ['zzzz', 'opacity']) expect(putAway(sections, typed(budget, query))).toEqual(budget);
  });
});

describe('onRow', () => {
  it('keeps the selection on its row when the v3 look brings or takes one, and near it when its own goes', () => {
    const v3 = settingsSections(toggled(settings, 'v3'), 'darwin');
    const last = rowsShown(v3, start).at(-1);
    const held = onRow(sections, { ...start, row: rowsShown(v3, start).length - 1 }, last);
    expect(rowsShown(sections, held)[held.row]).toEqual(last);
    const demo = rowsShown(v3, start).findIndex((row) => row.kind === 'base-parts');
    const near = onRow(sections, { ...start, row: demo }, rowsShown(v3, start)[demo]);
    expect(rowsShown(sections, near)[near.row].kind).toBe('welcome');
  });
});

describe('keyStep', () => {
  const there = { query: '', first: false, empty: false };

  it('puts a search away before it closes the screen', () => {
    for (const zone of ['box', 'sections', 'rows'] as const) {
      expect(keyStep('Escape', zone, there)).toBe('close');
      expect(keyStep('Escape', zone, { ...there, query: 'font' })).toBe('clear');
    }
  });

  it('leaves the box for the sections, or for what a search found', () => {
    expect(keyStep('ArrowDown', 'box', there)).toEqual({ to: 'sections' });
    expect(keyStep('Enter', 'box', { ...there, query: 'font' })).toEqual({ to: 'rows' });
    expect(keyStep('Enter', 'box', { ...there, query: 'zzzz', empty: true })).toBeNull();
  });

  it('types every letter in the box, those a row reads too', () => {
    expect(['x', 'r', '/', 'ArrowLeft'].map((key) => keyStep(key, 'box', there))).toEqual([null, null, null, null]);
  });

  it('goes up from the top of either list to the box', () => {
    for (const zone of ['sections', 'rows'] as const) {
      expect(keyStep('ArrowUp', zone, { ...there, first: true })).toEqual({ to: 'box' });
      expect(keyStep('ArrowUp', zone, there)).toEqual({ step: -1 });
      expect(keyStep('/', zone, there)).toEqual({ to: 'box' });
      expect(keyStep('PageDown', zone, there)).toEqual({ step: 10 });
    }
  });

  it('crosses between the sections and the rows, and acts only on a row', () => {
    expect(['ArrowRight', 'Enter', 'x', 'r'].map((key) => keyStep(key, 'sections', there))).toEqual([{ to: 'rows' }, { to: 'rows' }, null, null]);
    expect(['ArrowLeft', 'Enter', 'x', 'r', 'q'].map((key) => keyStep(key, 'rows', there))).toEqual([{ to: 'sections' }, 'activate', 'unbind', 'reset', null]);
  });
});

describe('keysLine', () => {
  const shipped = shippedValues(settings, 'darwin');
  const row = (key: string) => rowsOf(sections).find((each) => settingKey(each) === key);

  it('names the selected row\'s line in the file and its default', () => {
    expect(keysLine('rows', row('jobs.slots'), shipped)).toMatch(/^jobs\.slots, default 2\. r puts its default back\. Enter/);
    expect(keysLine('rows', row('keys.help'), shipped)).toContain('x unbinds');
    expect(keysLine('rows', row('theme.red'), shipped)).toMatch(/^theme\.red\. Enter/);
    expect(keysLine('rows', rowsOf(sections).find((each) => each.kind === 'reset-all'), shipped)).toMatch(/^Enter/);
  });

  it('says how to work the box and the sections, and where the settings are kept', () => {
    expect(keysLine('box', row('jobs.slots'), shipped)).toMatch(/^Type to search.*settings\.json\.$/);
    expect(keysLine('sections', row('jobs.slots'), shipped)).toMatch(/^Up and Down open/);
  });
});
