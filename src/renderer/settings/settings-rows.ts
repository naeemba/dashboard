import {
  bindKey, budgetPercentage, budgetPercentageRefusal, DEFAULT_EXCHANGE_LIMIT, DEFAULT_WEATHER_PLACE, defaultSettings, isExchangeLimit, isFontSize,
  isHexColor, isOn, isPort, TOGGLES, workerCap, type Settings, type ToggleName,
} from '../../shared/settings/settings';
import { DEFAULT_JOB_SETTINGS, JOB_SETTING_TAKES, jobSetting, type JobSettingField } from '../../shared/settings/job-settings';
import { builtInThemeOf, startingColours } from '../../shared/settings/theme-choice';
import type { RowControl, RowDrawing } from './settings-look';
import type { SectionTitle } from './settings-sections';
import { AGENT_CAP_TAKES, agentCap, DEFAULT_AGENT_CAPS, type AgentCapField } from '../../shared/settings/agent-caps';

// The settings with one toggle turned over. The section is spread so a field beside the toggle survives.
export function toggled(settings: Settings, name: ToggleName): Settings {
  const [section, field] = TOGGLES[name];
  return { ...settings, [section]: { ...settings[section], [field]: !isOn(settings, name) } };
}

// A figure typed into the weekly cap or the daily pace row. A figure also picks its limit, as
// `budget --cap <n>` and `--pace <n>` do; emptying the row leaves the limit as it was (command-decision-10).
export function withBudgetPercentage(settings: Settings, field: 'weeklyCap' | 'dailyShare', value: number | null): Settings {
  const limit = value === null ? settings.budget.limit : field === 'weeklyCap' ? 'cap' : 'pace';
  return { ...settings, budget: { ...settings.budget, [field]: value, limit } };
}

// A workers row typed into, the cap per project or the total: a whole number from 1, or empty for no
// cap. Null for anything else, which the screen refuses.
export function withWorkerCap(settings: Settings, field: WorkerCapField, text: string): Settings | null {
  const cap = text === '' ? null : workerCap(Number(text));
  return cap === undefined ? null : { ...settings, workers: { ...settings.workers, [field]: cap } };
}

export type WorkerCapField = 'cap' | 'totalCap';

// A row Enter opens a box in. The rest are walked past, armed for a key, turned over or reset.
type EditableKind = 'color' | 'font-size' | 'shell' | 'weather-place' | 'host-port' | 'budget-percentage' | 'worker-cap' | 'job-setting' | 'agent-cap' | 'exchange-limit';

export type EditableRow = Extract<SettingsRow, { kind: EditableKind }>;

// What the text typed into a row's box makes of the settings, or the sentence the screen refuses it
// with.
export function editedSettings(settings: Settings, row: EditableRow, typed: string): { settings: Settings } | { refused: string } {
  const text = typed.trim();
  switch (row.kind) {
    case 'color':
      return isHexColor(text) ? { settings: { ...settings, theme: { ...settings.theme, [row.name]: text } } }
        : { refused: `"${text}" is not a colour. Write it as #cc6666.` };
    case 'font-size':
      return isFontSize(text) ? { settings: { ...settings, font: { ...settings.font, size: Number(text) } } }
        : { refused: `"${text}" is not a font size. Anything from 6 to 72.` };
    case 'weather-place':
      // Blank is not a place the geocoder can find, so it means the one the app ships with.
      return { settings: { ...settings, weatherPlace: text === '' ? DEFAULT_WEATHER_PLACE : text } };
    case 'host-port':
      // Empty means do not listen. The laptop must also be told not to sleep on lid close; that is
      // the operating system's setting, not this one.
      if (text !== '' && !isPort(text)) return { refused: `"${text}" is not a port. Anything from 1 to 65535, or empty to stop listening.` };
      return { settings: { ...settings, host: { ...settings.host, port: text === '' ? null : Number(text) } } };
    case 'budget-percentage': {
      // Empty means no cap, and `dashboard budget` then says it cannot tell; or, for the pace, a
      // seventh of the week a day, 5/7 of 100 on the fifth day since the reset.
      const percentage = budgetPercentage(text);
      if (text !== '' && percentage === null) return { refused: `${budgetPercentageRefusal(text, row.noun, `empty for ${row.empty}`)}.` };
      return { settings: withBudgetPercentage(settings, row.field, percentage) };
    }
    case 'worker-cap': {
      // A lower cap stops nothing running: starts wait until fewer run (workers-decision-11).
      const next = withWorkerCap(settings, row.field, text);
      return next === null ? { refused: `"${text}" is not a number of workers: a whole number from 1, or empty for no cap.` } : { settings: next };
    }
    case 'job-setting': {
      // Read at the queue's next look: a lower figure stops no job running, it holds the next start.
      // Empty is the default.
      const value = text === '' ? DEFAULT_JOB_SETTINGS[row.field] : jobSetting(row.field, Number(text));
      return value === undefined ? { refused: `"${text}" is not ${JOB_SETTING_TAKES[row.field]}, or empty for the default.` } : { settings: { ...settings, jobs: { ...settings.jobs, [row.field]: value } } };
    }
    case 'agent-cap': {
      // Read when an agent's scope starts: one running keeps the caps it started with. Empty is the default.
      const value = text === '' ? DEFAULT_AGENT_CAPS[row.field] : agentCap(row.field, Number(text));
      if (value === undefined) return { refused: `"${text}" is not ${AGENT_CAP_TAKES[row.field]}, or empty for the default.` };
      return { settings: { ...settings, agents: { ...settings.agents, [row.field]: value } } };
    }
    case 'exchange-limit': {
      const exchangeLimit = text === '' ? DEFAULT_EXCHANGE_LIMIT : Number(text);
      return isExchangeLimit(exchangeLimit) ? { settings: { ...settings, messages: { exchangeLimit } } }
        : { refused: `"${text}" is not a number of messages: a whole number from 1, 0 for no limit, or empty for the default.` };
    }
    case 'shell':
      // Empty is the file saying "work it out from the environment", which is a real answer rather
      // than a blank, so there is nothing to refuse.
      return { settings: { ...settings, shellCommand: text } };
  }
}

export const EDITOR_NAMES = ['nvim', 'VS Code'] as const;
export type EditorName = typeof EDITOR_NAMES[number];

// One line of the settings screen that can be selected and changed. `about` is the sentence under its
// name; a key and a colour need none.
export type SettingsRow = { label: string; about?: string } & (
  | { kind: 'key'; name: string; binding: string | null }
  | { kind: 'theme'; value: string }
  | { kind: 'color'; name: string; value: string }
  | { kind: 'font-name'; value: string }
  | { kind: 'font-size'; value: string }
  | { kind: 'shell'; value: string }
  | { kind: 'weather-place'; value: string }
  | { kind: 'host-port'; value: string }
  | { kind: 'host-token'; value: string }
  | { kind: 'budget-limit'; value: string }
  // The weekly cap and the daily pace: a percentage, or empty for what `empty` names.
  | { kind: 'budget-percentage'; field: 'weeklyCap' | 'dailyShare'; noun: string; empty: string; value: string }
  | { kind: 'toggle'; name: ToggleName; value: 'on' | 'off' }
  // `fixed` is why there is no other editor to pick, said on Enter in place of the list.
  | { kind: 'editor'; value: EditorName; fixed?: string }
  // workers.cap or workers.totalCap: a whole number, or empty for no cap.
  | { kind: 'worker-cap'; field: WorkerCapField; value: string }
  // One of the job queue's gate figures (job-settings.ts).
  | { kind: 'job-setting'; field: JobSettingField; value: string }
  // One of an agent's scope caps (agent-caps.ts), Linux only.
  | { kind: 'agent-cap'; field: AgentCapField; value: string }
  | { kind: 'exchange-limit'; value: string }
  // Opens the base parts' demo.
  | { kind: 'base-parts' }
  // The agent and the model of a new chat: a profile in settings.json, which this screen's settings do not hold.
  | { kind: 'new-chat'; value: string }
  // Closes the settings and opens the welcome screen.
  | { kind: 'welcome' }
  | { kind: 'reset-section'; section: SectionTitle }
  | { kind: 'reset-all' }
);

// The line of settings.json a row writes, as the docs spell it; null for a row that only does something.
export function settingKey(row: SettingsRow): string | null {
  switch (row.kind) {
    case 'key': return `keys.${row.name}`;
    case 'theme': return 'theme';
    case 'color': return `theme.${row.name}`;
    case 'font-name': return 'font.name';
    case 'font-size': return 'font.size';
    case 'shell': return 'shellCommand';
    case 'weather-place': return 'weatherPlace';
    case 'host-port': return 'host.port';
    case 'host-token': return 'host.token';
    case 'budget-limit': return 'budget.limit';
    case 'budget-percentage': return `budget.${row.field}`;
    case 'toggle': return TOGGLES[row.name].join('.');
    case 'editor': return TOGGLES.filesInCode.join('.');
    case 'worker-cap': return `workers.${row.field}`;
    case 'job-setting': return `jobs.${row.field}`;
    case 'agent-cap': return `agents.${row.field}`;
    case 'exchange-limit': return 'messages.exchangeLimit';
    case 'base-parts':
    case 'new-chat':
    case 'welcome':
    case 'reset-section':
    case 'reset-all': return null;
  }
}

// What a row says it is set to, an empty value in words.
export function shownValue(row: SettingsRow): string {
  if (row.kind === 'key') return row.binding ?? 'unbound';
  if (!('value' in row)) return 'Enter';
  if (row.value !== '') return row.value;
  switch (row.kind) {
    case 'host-port': return 'not listening';
    case 'budget-percentage': return row.empty;
    case 'worker-cap': return 'no cap';
    case 'new-chat': return 'the first one that is ready';
    default: return 'from the environment';
  }
}

export function controlOf(row: SettingsRow): RowControl {
  switch (row.kind) {
    case 'toggle': return 'switch';
    case 'theme':
    case 'font-name':
    case 'budget-limit':
    case 'editor':
    case 'new-chat': return 'list';
    case 'key': return 'key';
    case 'color':
    case 'font-size':
    case 'shell':
    case 'weather-place':
    case 'host-port':
    case 'budget-percentage':
    case 'worker-cap':
    case 'job-setting':
    case 'agent-cap':
    case 'exchange-limit': return 'value';
    case 'host-token': return 'copy';
    case 'base-parts':
    case 'welcome': return 'open';
    case 'reset-section':
    case 'reset-all': return 'reset';
  }
}

export function drawingOf(row: SettingsRow): RowDrawing {
  return {
    label: row.label,
    about: row.about,
    control: controlOf(row),
    text: shownValue(row),
    isUnset: 'value' in row && row.value === '',
    ...(row.kind === 'toggle' && { isOn: row.value === 'on' }),
    ...(row.kind === 'key' && { binding: row.binding }),
    ...(row.kind === 'color' && { swatch: row.value }),
  };
}

// Whether a row has a shipped value to go back to. The host token has none: it is made once and pairs
// this app with another, as resetAll's keeping it says. A built-in theme's colours are the theme's, so a
// colour has one only once the theme is edited: startingColours'.
export function canReset(settings: Settings, row: SettingsRow): boolean {
  if (row.kind === 'color') return builtInThemeOf(settings.theme) === undefined;
  return settingKey(row) !== null && row.kind !== 'host-token';
}

// The settings with one row back at what this build ships.
export function resetRow(settings: Settings, row: SettingsRow, isMac: boolean): Settings {
  const shipped = defaultSettings(isMac);
  if (!canReset(settings, row)) return settings;
  if (row.kind === 'key') return bindKey(settings, row.name, shipped.keys[row.name]);
  if (row.kind === 'toggle') return isOn(settings, row.name) === isOn(shipped, row.name) ? settings : toggled(settings, row.name);
  if (row.kind === 'color') return { ...settings, theme: { ...settings.theme, [row.name]: startingColours(settings.theme)[row.name] } };
  const [section, field] = settingKey(row)!.split('.') as [keyof Settings, string?];
  if (field === undefined) return { ...settings, [section]: shipped[section] };
  const group = (from: Settings) => from[section] as Record<string, unknown>;
  return { ...settings, [section]: { ...group(settings), [field]: group(shipped)[field] } };
}
