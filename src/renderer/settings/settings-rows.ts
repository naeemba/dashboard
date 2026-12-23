import { ACTIONS, type ActionGroup } from '../../shared/keys/actions';
import {
  BUDGET_LIMITS, budgetPercentage, budgetPercentageRefusal, DEFAULT_FONT, DEFAULT_WEATHER_PLACE, isFontSize, isHexColor, isOn, isPort,
  themeFrom, TOGGLES, workerCap, type BudgetLimit, type Settings, type ToggleName,
} from '../../shared/settings/settings';
import { DEFAULT_JOB_SETTINGS, JOB_SETTING_TAKES, jobSetting, type JobSettingField } from '../../shared/settings/job-settings';
import { heldIndex } from '../../shared/app/clamp-index';
import { storedTheme, themeLabel } from '../../shared/settings/theme-choice';
import { AGENT_CAP_TAKES, agentCap, DEFAULT_AGENT_CAPS, type AgentCapField } from '../../shared/settings/agent-caps';

// The settings with one toggle turned over. The section is spread so a field beside the toggle survives.
export function toggled(settings: Settings, name: ToggleName): Settings {
  const [section, field] = TOGGLES[name];
  const next = { ...settings, [section]: { ...settings[section], [field]: !isOn(settings, name) } };
  // The v3 toggle brings its look's own theme, as the same change made in the file would.
  return { ...next, theme: themeFrom(storedTheme(settings.theme, settings.appearance.v3), next.appearance.v3) };
}

// The budget limit after this one, so Enter on its row walks the cap, the pace and none in turn.
export function nextBudgetLimit(settings: Settings): Settings {
  const limit = BUDGET_LIMITS[(BUDGET_LIMITS.indexOf(settings.budget.limit) + 1) % BUDGET_LIMITS.length];
  return { ...settings, budget: { ...settings.budget, limit } };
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
type EditableKind = 'color' | 'font-name' | 'font-size' | 'shell' | 'weather-place' | 'host-port' | 'budget-percentage' | 'worker-cap' | 'job-setting' | 'agent-cap';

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
    case 'font-name':
      // A font the machine does not have is not something this can check: the browser reports no
      // error and xterm falls back to Menlo. An empty name means the one it shipped with.
      return { settings: { ...settings, font: { ...settings.font, name: text === '' ? DEFAULT_FONT.name : text } } };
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
    case 'shell':
      // Empty is the file saying "work it out from the environment", which is a real answer rather
      // than a blank, so there is nothing to refuse.
      return { settings: { ...settings, shellCommand: text } };
  }
}

const LIMIT_NAMES: Record<BudgetLimit, string> = { cap: 'the weekly cap', pace: 'the daily pace', none: 'no limit' };

function toggleRow(settings: Settings, name: ToggleName, label: string): SettingsRow {
  return { kind: 'toggle', name, label, value: isOn(settings, name) ? 'on' : 'off' };
}

// One line of the settings screen. Headings are printed and walked past; everything else can be
// selected and changed. Kept apart from the view so the walking is testable without a browser.
export type SettingsRow =
  | { kind: 'heading'; label: string }
  | { kind: 'key'; name: string; label: string; binding: string | null }
  | { kind: 'theme'; label: string; value: string }
  | { kind: 'color'; name: string; label: string; value: string }
  | { kind: 'font-name'; label: string; value: string }
  | { kind: 'font-size'; label: string; value: string }
  | { kind: 'shell'; label: string; value: string }
  | { kind: 'weather-place'; label: string; value: string }
  | { kind: 'host-port'; label: string; value: string }
  | { kind: 'host-token'; label: string; value: string }
  | { kind: 'budget-limit'; label: string; value: string }
  // The weekly cap and the daily pace: a percentage, or empty for what `empty` names.
  | { kind: 'budget-percentage'; field: 'weeklyCap' | 'dailyShare'; noun: string; empty: string; label: string; value: string }
  | { kind: 'toggle'; name: ToggleName; label: string; value: string }
  // workers.cap or workers.totalCap: a whole number, or empty for no cap.
  | { kind: 'worker-cap'; field: WorkerCapField; label: string; value: string }
  // One of the job queue's gate figures (job-settings.ts).
  | { kind: 'job-setting'; field: JobSettingField; label: string; value: string }
  // One of an agent's scope caps (agent-caps.ts), Linux only.
  | { kind: 'agent-cap'; field: AgentCapField; label: string; value: string }
  // Opens the base parts' demo.
  | { kind: 'base-parts'; label: string }
  | { kind: 'reset-keys'; label: string }
  | { kind: 'reset-all'; label: string };

const GROUP_TITLES: Record<ActionGroup, string> = {
  app: 'Dashboard',
  modes: 'Modes',
  projects: 'Projects',
  terminals: 'Terminals',
  board: 'Board',
  notes: 'Notes',
  manager: 'Manager',
  sections: 'Sections',
  log: 'Log',
  queues: 'Queues',
  feedback: 'Feedback',
  pages: 'Pages',
  more: 'More',
  claude: 'Claude',
  browser: 'Browser',
  files: 'Files',
};

const GROUP_ORDER: ActionGroup[] = [
  'app', 'modes', 'projects', 'pages', 'manager', 'sections', 'more', 'log', 'queues', 'feedback', 'terminals', 'board', 'notes', 'browser', 'files', 'claude',
];

// `platform` is the app's: an agent's caps are a systemd scope's, so off Linux the Agents heading says
// there are none and the job queue is the only limit (processes-decision-9).
export function settingsRows(settings: Settings, platform: string): SettingsRow[] {
  const rows: SettingsRow[] = [];
  for (const group of GROUP_ORDER) {
    rows.push({ kind: 'heading', label: GROUP_TITLES[group] });
    // Every action, bound or not. The help dialog leaves out the unbound ones because you cannot press
    // them; this is the screen where you give one a key, so it has to show them.
    for (const entry of ACTIONS) {
      if (entry.group !== group) continue;
      rows.push({
        kind: 'key', name: entry.name, label: entry.description, binding: settings.keys[entry.name],
      });
    }
  }
  rows.push({ kind: 'heading', label: 'Appearance' });
  rows.push(toggleRow(settings, 'v3', 'Draw the app in the new v3 look, not finished yet'));
  if (settings.appearance.v3) rows.push({ kind: 'base-parts', label: 'See the parts the new look is built from' });
  rows.push({ kind: 'heading', label: 'Colours' });
  rows.push({ kind: 'theme', label: 'Theme', value: themeLabel(settings.theme) });
  for (const [name, value] of Object.entries(settings.theme)) {
    rows.push({ kind: 'color', name, label: name, value });
  }
  rows.push({ kind: 'heading', label: 'Font' });
  rows.push({ kind: 'font-name', label: 'Font', value: settings.font.name });
  rows.push({ kind: 'font-size', label: 'Size', value: String(settings.font.size) });
  rows.push({ kind: 'heading', label: 'Shell' });
  rows.push({
    kind: 'shell', label: 'Shell command', value: settings.shellCommand,
  });
  rows.push({ kind: 'heading', label: 'Weather' });
  rows.push({ kind: 'weather-place', label: 'Place', value: settings.weatherPlace });
  rows.push({ kind: 'heading', label: 'Host' });
  // Read once at launch, so a change here waits for the next one.
  rows.push({
    kind: 'host-port', label: 'Port (next launch)', value: settings.host.port === null ? '' : String(settings.host.port),
  });
  rows.push({ kind: 'host-token', label: 'Token', value: settings.host.token });
  rows.push({ kind: 'heading', label: 'Review' });
  rows.push(toggleRow(settings, 'autoLoop', 'Start the review loop when a pull request opens'));
  rows.push(toggleRow(settings, 'autoMerge', 'Merge the pull request once the loop and CI are green'));
  rows.push({ kind: 'heading', label: 'Budget' });
  const { limit, weeklyCap, dailyShare } = settings.budget;
  rows.push({ kind: 'budget-limit', label: 'Hold the 7-day usage to', value: LIMIT_NAMES[limit] });
  rows.push({
    kind: 'budget-percentage', field: 'weeklyCap', noun: 'cap', empty: 'not set',
    label: 'Weekly cap, % of the 7-day usage', value: String(weeklyCap ?? ''),
  });
  rows.push({
    kind: 'budget-percentage', field: 'dailyShare', noun: 'daily share', empty: 'a seventh of the week',
    label: 'Daily pace, % a day since the weekly reset', value: String(dailyShare ?? ''),
  });
  rows.push({ kind: 'heading', label: 'Workers' });
  rows.push({ kind: 'worker-cap', field: 'cap', label: 'Main\'s workers running at once, in one project', value: String(settings.workers.cap ?? '') });
  rows.push({ kind: 'worker-cap', field: 'totalCap', label: 'Main\'s workers running at once, across the app', value: String(settings.workers.totalCap ?? '') });
  rows.push(toggleRow(settings, 'languageServers', 'Start Claude Code\'s language servers in workers (main always does)'));
  rows.push(toggleRow(settings, 'extras', 'Start claude.ai connectors, synced skills, Playwright and product-tracking in workers (main always does)'));
  rows.push({ kind: 'heading', label: 'Jobs' });
  rows.push({ kind: 'job-setting', field: 'slots', label: 'Heavy runs at once on the machine', value: String(settings.jobs.slots) });
  rows.push({ kind: 'job-setting', field: 'loadPerCore', label: 'Start another only under this load per core', value: String(settings.jobs.loadPerCore) });
  rows.push({ kind: 'job-setting', field: 'memoryGigabytes', label: 'And with this many gigabytes of memory available', value: String(settings.jobs.memoryGigabytes) });
  rows.push({ kind: 'job-setting', field: 'ceilingMinutes', label: 'Stop a job still running after this many minutes', value: String(settings.jobs.ceilingMinutes) });
  if (platform === 'linux') {
    rows.push({ kind: 'heading', label: 'Agents (a project\'s agents entry in projects.yaml wins)' });
    rows.push({ kind: 'agent-cap', field: 'memoryMaxGigabytes', label: 'Gigabytes at which its largest process is killed', value: String(settings.agents.memoryMaxGigabytes) });
    rows.push({ kind: 'agent-cap', field: 'tasksMax', label: 'Processes and threads it may run', value: String(settings.agents.tasksMax) });
  } else {
    rows.push({ kind: 'heading', label: 'Agents: no memory cap on this system; the job queue is the only limit' });
  }
  rows.push({ kind: 'heading', label: 'Explorer' });
  rows.push(toggleRow(settings, 'showIgnored', 'List the files git ignores, dimmed'));
  rows.push(toggleRow(settings, 'showHidden', 'List dot files, slanted'));
  rows.push({ kind: 'heading', label: 'Updates' });
  rows.push(toggleRow(settings, 'updates', 'Check for a newer release on launch and every six hours'));
  rows.push(toggleRow(settings, 'preReleases', 'Update channel: offer pre-releases (alphas and betas) as well as stable releases'));
  rows.push({ kind: 'heading', label: 'Errors' });
  rows.push(toggleRow(settings, 'errors', 'Raise a desktop notification for an error while the window is away'));
  rows.push({ kind: 'heading', label: 'Notices' });
  rows.push(toggleRow(settings, 'sound', 'Play a sound when a pane, a worker or main newly needs you'));
  rows.push({ kind: 'heading', label: 'Reset' });
  rows.push({ kind: 'reset-keys', label: 'Reset every key to its default' });
  rows.push({ kind: 'reset-all', label: 'Reset everything to defaults' });
  return rows;
}

const rowKey = (row: SettingsRow): string => `${row.kind} ${'name' in row ? row.name : row.label}`;

// Where the selection lands once the rows are rebuilt: on the row it was on, which moves when the v3 row
// above it brings or takes one, else on the nearest that can be selected.
export function heldSelection(before: SettingsRow[], selected: number, after: SettingsRow[]): number {
  return stepSelection(after, heldIndex(after.map(rowKey), rowKey(before[selected]), selected), 0);
}

// Headings are walked past, not landed on. A step of 0 finds the nearest selectable row at or after
// the index, which is how the screen opens on the first real row rather than on a heading.
export function stepSelection(rows: SettingsRow[], index: number, step: number): number {
  const forward = step >= 0;
  for (let at = index + step; at >= 0 && at < rows.length; at += forward ? 1 : -1) {
    if (rows[at].kind !== 'heading') return at;
  }
  // Nothing further that way: stay put. A list this long is easier to keep your place in when the top
  // and the bottom are ends rather than a loop back round.
  return index;
}
