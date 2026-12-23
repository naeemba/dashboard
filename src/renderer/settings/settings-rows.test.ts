import { describe, expect, it } from 'vitest';
import {
  editedSettings, heldSelection, nextBudgetLimit, settingsRows, stepSelection, toggled, withBudgetPercentage, withWorkerCap, type EditableRow,
} from './settings-rows';
import { ACTIONS } from '../../shared/keys/actions';
import { bindKey, DEFAULT_FONT, DEFAULT_WEATHER_PLACE, defaultSettings, isOn, parseSettings } from '../../shared/settings/settings';

const settings = defaultSettings(true);
const rows = settingsRows(settings, 'linux');

describe('settingsRows', () => {
  it('lists every action, bound or not, unlike the help dialog', () => {
    const unbound = settingsRows(bindKey(settings, 'help', null), 'linux');
    const keyRows = unbound.filter((row) => row.kind === 'key');
    const named = keyRows.map((row) => row.name);
    // Set, not list: the screen groups its rows in its own order, which is not the table's.
    expect(new Set(named)).toEqual(new Set(ACTIONS.map((entry) => entry.name)));
    expect(named).toHaveLength(ACTIONS.length);
    expect(keyRows.find((row) => row.name === 'help')?.binding).toBeNull();
  });

  it('lists every colour, the font, the shell, the weather place and the two resets', () => {
    const kinds = rows.map((row) => row.kind);
    expect(rows.filter((row) => row.kind === 'color')).toHaveLength(Object.keys(settings.theme).length);
    expect(kinds).toContain('font-name');
    expect(kinds).toContain('font-size');
    expect(kinds).toContain('shell');
    expect(kinds).toContain('weather-place');
    expect(kinds).toContain('reset-keys');
    expect(kinds).toContain('reset-all');
  });

  it('turns the v3 look over with its own theme, and leaves a chosen theme alone', () => {
    const on = toggled(settings, 'v3');
    expect(isOn(on, 'v3')).toBe(true);
    const demoRows = (shown: typeof settings) => settingsRows(shown, 'linux').filter((row) => row.kind === 'base-parts');
    expect([demoRows(settings).length, demoRows(on).length]).toEqual([0, 1]);
    expect(settingsRows(on, 'linux')).toContainEqual({ kind: 'theme', label: 'Theme', value: 'Near Black' });
    expect(toggled(on, 'v3')).toEqual(settings);
    const mocha = parseSettings({ theme: 'catppuccin-mocha' }, true);
    expect(toggled(mocha, 'v3').theme).toEqual(mocha.theme);
  });

  it('keeps the selection on its row when the v3 look brings or takes one, and on a real row when its own goes', () => {
    const on = settingsRows(toggled(settings, 'v3'), 'linux');
    const last = on.length - 1;
    expect(rows[heldSelection(on, last, rows)]).toEqual(on[last]);
    expect(on[heldSelection(rows, rows.length - 1, on)]).toEqual(on[last]);
    const demo = on.findIndex((row) => row.kind === 'base-parts');
    expect(rows[heldSelection(on, demo, rows)].kind).toBe('theme');
  });

  it('heads the colours with the theme\'s name, Custom once a colour is its own', () => {
    expect(rows).toContainEqual({ kind: 'theme', label: 'Theme', value: 'Default' });
    const mocha = parseSettings({ theme: 'catppuccin-mocha' }, true);
    expect(settingsRows(mocha, 'linux')).toContainEqual({ kind: 'theme', label: 'Theme', value: 'Catppuccin Mocha' });
    const edited = editedSettings(mocha, { kind: 'color', name: 'red', label: 'red', value: '' }, '#123456');
    expect('settings' in edited && settingsRows(edited.settings, 'linux')).toContainEqual({ kind: 'theme', label: 'Theme', value: 'Custom' });
  });

  it('lists the host port and token under a Host heading', () => {
    const hosted = settingsRows(parseSettings({ host: { token: 'abc' } }, false), 'linux');
    expect(hosted).toContainEqual({ kind: 'heading', label: 'Host' });
    expect(hosted).toContainEqual({ kind: 'host-port', label: 'Port (next launch)', value: '' });
    expect(hosted).toContainEqual({ kind: 'host-token', label: 'Token', value: 'abc' });
    const listening = settingsRows(parseSettings({ host: { port: 7777 } }, false), 'linux');
    expect(listening).toContainEqual({ kind: 'host-port', label: 'Port (next launch)', value: '7777' });
  });

  it('lists the weekly cap under a Budget heading, empty when none is set', () => {
    const label = 'Weekly cap, % of the 7-day usage';
    const row = { kind: 'budget-percentage', field: 'weeklyCap', noun: 'cap', empty: 'not set', label };
    expect(settingsRows(parseSettings({}, false), 'linux')).toContainEqual({ ...row, value: '' });
    expect(settingsRows(parseSettings({ budget: { weeklyCap: 74 } }, false), 'linux')).toContainEqual({ ...row, value: '74' });
  });

  it('lists the cap per project and the total, empty for none, and takes a whole number from 1 or empty', () => {
    const project = { kind: 'worker-cap', field: 'cap', label: 'Main\'s workers running at once, in one project' };
    const total = { kind: 'worker-cap', field: 'totalCap', label: 'Main\'s workers running at once, across the app' };
    expect(settingsRows(parseSettings({}, false), 'linux')).toEqual(expect.arrayContaining([{ ...project, value: '4' }, { ...total, value: '8' }]));
    expect(settingsRows(parseSettings({ workers: { totalCap: 'none' } }, false), 'linux')).toContainEqual({ ...total, value: '' });
    const settings = parseSettings({ workers: { stallMinutes: 5 } }, false);
    expect(withWorkerCap(settings, 'cap', '2')?.workers).toEqual({ cap: 2, totalCap: 8, stallMinutes: 5, languageServers: false, extras: false, model: null, effort: null, everyModel: null });
    expect(withWorkerCap(settings, 'totalCap', '')?.workers).toEqual({ cap: 4, totalCap: null, stallMinutes: 5, languageServers: false, extras: false, model: null, effort: null, everyModel: null });
    expect(['0', '2.5', 'lots'].map((text) => withWorkerCap(settings, 'cap', text))).toEqual([null, null, null]);
  });

  it('names the limit that applies, and Enter walks the cap, the pace and none in turn', () => {
    const limitRow = (settings: ReturnType<typeof parseSettings>) => settingsRows(settings, 'linux').find((row) => row.kind === 'budget-limit');
    let settings = parseSettings({ budget: { weeklyCap: 74 } }, false);
    expect(limitRow(settings)).toEqual({ kind: 'budget-limit', label: 'Hold the 7-day usage to', value: 'the weekly cap' });
    const walked = [];
    for (let step = 0; step < 3; step += 1) {
      settings = nextBudgetLimit(settings);
      walked.push(settings.budget.limit);
    }
    expect(walked).toEqual(['pace', 'none', 'cap']);
    expect(settings.budget.weeklyCap).toBe(74);
  });

  it('picks the limit a typed figure belongs to, and leaves it when the row is emptied', () => {
    const settings = parseSettings({ budget: { limit: 'none', weeklyCap: 74 } }, false);
    expect(withBudgetPercentage(settings, 'weeklyCap', 60).budget).toMatchObject({ limit: 'cap', weeklyCap: 60 });
    expect(withBudgetPercentage(settings, 'dailyShare', 15).budget).toMatchObject({ limit: 'pace', dailyShare: 15 });
    expect(withBudgetPercentage(settings, 'weeklyCap', null).budget).toMatchObject({ limit: 'none', weeklyCap: null });
  });

  it('opens with a heading, and headings are not selectable', () => {
    expect(rows[0].kind).toBe('heading');
    expect(stepSelection(rows, 0, 0)).toBe(1);
  });
});

describe('stepSelection', () => {
  it('skips a heading in both directions', () => {
    // Found from the rows rather than written as a literal index: the row counts shift the moment
    // anyone adds an action to a group, and a test pinned to "index 4" would stop meaning anything
    // the day that happens without anyone noticing.
    const headingIndex = rows.findIndex((row, index) => (
      row.kind === 'heading' && index > 0 && rows[index - 1].kind !== 'heading'
      && index + 1 < rows.length && rows[index + 1].kind !== 'heading'
    ));
    expect(headingIndex).toBeGreaterThan(-1);
    const before = headingIndex - 1;
    const after = headingIndex + 1;
    expect(stepSelection(rows, before, 1)).toBe(after);
    expect(stepSelection(rows, after, -1)).toBe(before);
  });

  it('never lands on a heading, walking the whole list either way', () => {
    // One hop can pass by luck even with the skip removed, if the row it happens to land on is not a
    // heading anyway. Walking every stop from one end to the other is what actually shows the loop
    // keeps going past a heading rather than landing on it, and that it eventually stops moving.
    function walk(direction: 1 | -1): number[] {
      const start = direction === 1 ? stepSelection(rows, 0, 0) : stepSelection(rows, rows.length - 1, 0);
      const visited = [start];
      let at = start;
      for (;;) {
        const next = stepSelection(rows, at, direction);
        if (next === at) break;
        visited.push(next);
        at = next;
      }
      return visited;
    }

    const forward = walk(1);
    const backward = walk(-1);
    for (const index of forward) expect(rows[index].kind).not.toBe('heading');
    // Walked from the other end, the same stops come back in reverse.
    expect([...backward].reverse()).toEqual(forward);
  });

  it('stops at the ends rather than wrapping, so a long list has a top and a bottom', () => {
    expect(stepSelection(rows, 1, -1)).toBe(1);
    const last = stepSelection(rows, rows.length - 1, 0);
    expect(stepSelection(rows, last, 1)).toBe(last);
  });
});

describe('toggled', () => {
  it('turns one on/off setting over and leaves the others', () => {
    const off = toggled(settings, 'errors');
    expect(off.errors).toEqual({ notify: false });
    expect(off.updates).toEqual(settings.updates);
    expect(isOn(toggled(off, 'errors'), 'errors')).toBe(true);
    expect(settingsRows(off, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'errors', value: 'off' }));
  });

  it('turns the notice sound off from its own row', () => {
    const off = toggled(settings, 'sound');
    expect(off.notices).toEqual({ sound: false });
    expect(settingsRows(off, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'sound', value: 'off' }));
  });

  it('turns pre-releases on from its own row, leaving the check on', () => {
    expect(settingsRows(settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'preReleases', value: 'off' }));
    expect(toggled(settings, 'preReleases').updates).toEqual({ check: true, preReleases: true });
  });

  // A toggle in the workers section keeps the caps beside it.
  it('turns workers\' language servers on and keeps the caps', () => {
    expect(settingsRows(settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'languageServers', value: 'off' }));
    const on = toggled(settings, 'languageServers');
    expect(on.workers).toEqual({ ...settings.workers, languageServers: true });
  });

  it('turns workers\' extras on beside their language servers', () => {
    expect(settingsRows(settings, 'linux')).toContainEqual(expect.objectContaining({ kind: 'toggle', name: 'extras', value: 'off' }));
    expect(toggled(settings, 'extras').workers).toEqual({ ...settings.workers, extras: true });
  });

  // Two toggles share the review section, so turning one over must keep the other.
  it('turns over a toggle that shares its section with another', () => {
    const merging = toggled(settings, 'autoMerge');
    expect(merging.review).toEqual({ autoLoop: settings.review.autoLoop, autoMerge: !settings.review.autoMerge });
  });
});

describe('editedSettings', () => {
  const stored = parseSettings({ font: { name: 'Fira Code' }, weatherPlace: 'Oslo', host: { port: 7777 }, budget: { limit: 'cap', weeklyCap: 74 } }, true);
  const storedRows = settingsRows(stored, 'linux');
  const rowOf = <Kind extends EditableRow['kind']>(kind: Kind, field?: string): Extract<EditableRow, { kind: Kind }> =>
    storedRows.find((row): row is Extract<EditableRow, { kind: Kind }> => row.kind === kind && (field === undefined || ('field' in row && row.field === field)))!;
  const edited = (row: EditableRow, text: string) => editedSettings(stored, row, text);

  it('reads an empty box as the shipped font, the shipped place, no port and no figure', () => {
    expect(edited(rowOf('font-name'), '')).toMatchObject({ settings: { font: { name: DEFAULT_FONT.name } } });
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
    expect(edited(rowOf('font-name'), 'Iosevka')).toMatchObject({ settings: { font: { name: 'Iosevka' } } });
    expect(edited(rowOf('weather-place'), 'Bergen')).toMatchObject({ settings: { weatherPlace: 'Bergen' } });
    expect(edited(rowOf('shell'), '/bin/zsh -l')).toMatchObject({ settings: { shellCommand: '/bin/zsh -l' } });
  });

  it('trims the box before reading it', () => {
    expect(edited(rowOf('font-name'), '  Iosevka ')).toMatchObject({ settings: { font: { name: 'Iosevka' } } });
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
      ['Heavy runs at once on the machine', '2'],
      ['Start another only under this load per core', '1'],
      ['And with this many gigabytes of memory available', '6'],
      ['Stop a job still running after this many minutes', '60'],
    ]);
    expect(edited(rowOf('job-setting', 'slots'), '3')).toMatchObject({ settings: { jobs: { slots: 3, loadPerCore: 1, memoryGigabytes: 6, ceilingMinutes: 60 } } });
    expect(edited(rowOf('job-setting', 'loadPerCore'), '0.75')).toMatchObject({ settings: { jobs: { loadPerCore: 0.75 } } });
    expect(edited(rowOf('job-setting', 'memoryGigabytes'), '')).toMatchObject({ settings: { jobs: { memoryGigabytes: 6 } } });
    expect(edited(rowOf('job-setting', 'slots'), '1.5')).toEqual({ refused: '"1.5" is not a whole number from 1, or empty for the default.' });
    expect(edited(rowOf('job-setting', 'memoryGigabytes'), 'lots')).toEqual({ refused: '"lots" is not a number of gigabytes above 0, or empty for the default.' });
  });
  // An agent's scope caps: read when a scope starts, so a change reaches the next agent started.
  it('sets an agent cap, empty for its default, and refuses one out of range', () => {
    expect(storedRows.filter((row) => row.kind === 'agent-cap').map((row) => [row.label, row.value])).toEqual([
      ['Gigabytes at which its largest process is killed', '4'],
      ['Processes and threads it may run', '1024'],
    ]);
    expect(edited(rowOf('agent-cap', 'memoryMaxGigabytes'), '5.5')).toMatchObject({ settings: { agents: { memoryMaxGigabytes: 5.5, tasksMax: 1024 } } });
    expect(edited(rowOf('agent-cap', 'tasksMax'), '')).toMatchObject({ settings: { agents: { tasksMax: 1024 } } });
    expect(edited(rowOf('agent-cap', 'tasksMax'), '10.5')).toEqual({ refused: '"10.5" is not a whole number from 1, or empty for the default.' });
    expect(edited(rowOf('agent-cap', 'memoryMaxGigabytes'), '0')).toEqual({ refused: '"0" is not a number of gigabytes above 0, or empty for the default.' });
    // settings.json written before the scopes lost their high mark still reads, its old field dropped.
    expect(parseSettings({ agents: { memoryHighGigabytes: 5, memoryMaxGigabytes: 6 } }, true).agents).toEqual({ memoryMaxGigabytes: 6, tasksMax: 1024 });
  });

  it('says off Linux that no cap holds an agent and the job queue is the only limit', () => {
    const elsewhere = settingsRows(stored, 'darwin');
    expect(elsewhere.filter((row) => row.kind === 'agent-cap')).toEqual([]);
    expect(elsewhere).toContainEqual({ kind: 'heading', label: 'Agents: no memory cap on this system; the job queue is the only limit' });
  });
});
