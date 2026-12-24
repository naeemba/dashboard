import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { hasEveryWord } from '../../shared/app/fuzzy';
import { settingKey, type SettingsRow } from './settings-rows';
import { rowsOf, SECTION_TITLES, type SectionTitle, type SettingsSection } from './settings-sections';

// Where the settings screen is: what is typed in its box, the section open while nothing is, and the
// row selected, counted over the rows shown. Kept apart from the view so the walking is testable
// without a browser.
export type Place = { query: string; section: SectionTitle; row: number };

export const isSearch = (query: string): boolean => query.trim() !== '';

// What a search finds a row by: its name, its sentence, the line it writes in settings.json and the
// titles over it. A reset by its name alone, or its sentence would put it first for `section` or `default`.
function searchText(section: SectionTitle, group: string, row: SettingsRow): string {
  if (row.kind === 'reset-section' || row.kind === 'reset-all') return row.label;
  return [section, group, row.label, row.about ?? '', settingKey(row) ?? ''].join(' ');
}

// The sections on screen: the open one, or with something typed every section with a row that matches,
// each keeping only those.
export function sectionsShown(sections: SettingsSection[], { query, section }: Place): SettingsSection[] {
  if (!isSearch(query)) return sections.filter(({ title }) => title === section);
  return sections.map(({ title, groups }) => ({
    title,
    groups: groups.map((group) => ({
      ...group,
      rows: group.rows.filter((row) => hasEveryWord(searchText(title, group.title, row), query)),
    })).filter(({ rows }) => rows.length > 0),
  })).filter(({ groups }) => groups.length > 0);
}

export const rowsShown = (sections: SettingsSection[], place: Place): SettingsRow[] => rowsOf(sectionsShown(sections, place));

// What the side list lists: every section, or the ones a search found something in.
export const titlesShown = (sections: SettingsSection[], place: Place): SectionTitle[] => (
  isSearch(place.query) ? sectionsShown(sections, place).map(({ title }) => title) : [...SECTION_TITLES]);

// The section the selected row is in, which a search moves without opening it.
export function sectionAt(sections: SettingsSection[], place: Place): SectionTitle {
  let before = 0;
  for (const section of sectionsShown(sections, place)) {
    before += rowsOf([section]).length;
    if (place.row < before) return section.title;
  }
  return place.section;
}

const rowKey = (row: SettingsRow | undefined): string | undefined => row && `${row.kind} ${settingKey(row) ?? row.label}`;

// The place on that row, wherever it is now among the rows shown; gone, on the nearest to where it was.
export function onRow(sections: SettingsSection[], place: Place, row: SettingsRow | undefined): Place {
  return { ...place, row: heldIndex(rowsShown(sections, place).map(rowKey), rowKey(row), place.row) };
}

export function stepRow(sections: SettingsSection[], place: Place, step: number): Place {
  return { ...place, row: clampIndex(place.row + step, rowsShown(sections, place).length - 1) };
}

// That section open on its first row, or in a search its first match selected.
export function openSection(sections: SettingsSection[], place: Place, title: SectionTitle): Place {
  if (!isSearch(place.query)) return { ...place, section: title, row: 0 };
  const shown = sectionsShown(sections, place);
  return { ...place, row: rowsOf(shown.slice(0, shown.findIndex((section) => section.title === title))).length };
}

export function stepSection(sections: SettingsSection[], place: Place, step: number): Place {
  const titles = titlesShown(sections, place);
  if (titles.length === 0) return place;
  return openSection(sections, place, titles[clampIndex(titles.indexOf(sectionAt(sections, place)) + step, titles.length - 1)]);
}

// Something else typed. Each new search selects its first match and leaves the open section alone: the
// first letters match rows nobody was looking for, and deleting them all goes back to that section.
export const searched = (place: Place, query: string): Place => ({ ...place, query, row: 0 });

// The search put away, on the row it had selected in that row's own section, so a search is a way to get
// somewhere. One that found nothing goes back to the section that was open.
export function putAway(sections: SettingsSection[], place: Place): Place {
  return onRow(sections, { ...place, query: '', section: sectionAt(sections, place) }, rowsShown(sections, place)[place.row]);
}

// Where the keyboard is.
export type Zone = 'box' | 'sections' | 'rows';

export type KeyStep = 'close' | 'clear' | 'activate' | 'unbind' | 'reset' | { to: Zone } | { step: number };

const STEPS = new Map([['ArrowDown', 1], ['ArrowUp', -1], ['PageDown', 10], ['PageUp', -10]]);

// What a bare key does, by where the keyboard is; null leaves it to the browser, so the box types it.
// `first` is whether the selection is at the top of its list, where Up goes on to the box over it, and
// `empty` whether the search found nothing, which leaves nowhere to go down to.
export function keyStep(key: string, zone: Zone, { query, first, empty }: { query: string; first: boolean; empty: boolean }): KeyStep | null {
  if (key === 'Escape') return query === '' ? 'close' : 'clear';
  if (zone === 'box') {
    if (key !== 'ArrowDown' && key !== 'Enter') return null;
    return empty ? null : { to: isSearch(query) ? 'rows' : 'sections' };
  }
  if (key === '/' || (key === 'ArrowUp' && first)) return { to: 'box' };
  const step = STEPS.get(key);
  if (step !== undefined) return { step };
  if (zone === 'sections') return key === 'ArrowRight' || key === 'Enter' ? { to: 'rows' } : null;
  switch (key) {
    case 'ArrowLeft': return { to: 'sections' };
    case 'Enter': return 'activate';
    case 'x': return 'unbind';
    case 'r': return 'reset';
    default: return null;
  }
}

const HINTS: Record<Zone, string> = {
  box: 'Type to search every setting. Enter or Down goes on to the list. Escape clears the search, then closes.',
  sections: 'Up and Down open a section, Enter or Right goes to its rows. / searches, Escape closes.',
  rows: 'Enter changes the row. Left goes to the sections, / searches, Escape closes.',
};

// The keys line: what works where the keyboard is, and on a row its line in the file and its default.
export function keysLine(zone: Zone, row: SettingsRow | undefined, shipped: ReadonlyMap<string, string>): string {
  if (zone !== 'rows' || row === undefined) return `${HINTS[zone]} Kept in ~/.config/dashboard/settings.json.`;
  const key = settingKey(row);
  const named = key === null ? '' : `${key}${shipped.has(key) ? `, default ${shipped.get(key)}` : ''}. `;
  return `${named}${row.kind === 'key' ? 'x unbinds the key. ' : ''}${key !== null && shipped.has(key) ? 'r puts its default back. ' : ''}${HINTS.rows}`;
}
