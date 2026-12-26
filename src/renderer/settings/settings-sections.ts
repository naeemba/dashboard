import { ACTIONS, actionByName, type ActionGroup } from '../../shared/keys/actions';
import { FEATURES, type Feature } from '../../shared/features/feature-list';
import { SWITCHED_FEATURES, type SwitchedFeature } from '../../shared/features/feature-switches';
import { isActionOn, isSettingOn, isViewOn } from '../../shared/features/features';
import { defaultSettings, isOn, type BudgetLimit, type Settings, type ToggleName } from '../../shared/settings/settings';
import { shippedTheme, themeLabel } from '../../shared/settings/theme-choice';
import { canReset, resetRow, settingKey, shownValue, type SettingsRow } from './settings-rows';

// What the settings screen lists and where: sections, the side list's entries, each of groups with a
// divider between them. A new setting is a row in one of these.
export const SECTION_TITLES = [
  'Appearance', 'Features', 'Keys', 'Terminals and shell', 'Workers and jobs', 'Review', 'Explorer', 'Budget', 'Updates', 'Advanced',
] as const;
export type SectionTitle = typeof SECTION_TITLES[number];

// `note` is a line in place of rows a group cannot have here, or beside the ones it has.
export type SettingsGroup = { title: string; note?: string; rows: SettingsRow[] };
export type SettingsSection = { title: SectionTitle; groups: SettingsGroup[] };

export const LIMIT_NAMES: Record<BudgetLimit, string> = { cap: 'the weekly cap', pace: 'the daily pace', none: 'no limit' };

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
  diff: 'Changes',
};

const GROUP_ORDER: ActionGroup[] = [
  'app', 'modes', 'projects', 'pages', 'manager', 'sections', 'more', 'log', 'queues', 'feedback', 'terminals', 'board', 'notes', 'browser', 'files', 'diff', 'claude',
];

// Every action, bound or not. The help dialog leaves out the unbound ones because you cannot press
// them; this is the screen where you give one a key, so it has to show them.
function keyGroups(settings: Settings): SettingsGroup[] {
  return GROUP_ORDER.map((group) => ({
    title: GROUP_TITLES[group],
    rows: ACTIONS.filter((entry) => entry.group === group)
      .map((entry) => ({ kind: 'key', name: entry.name, label: entry.description, binding: settings.keys[entry.name] })),
  }));
}

// What a feature's row adds to its sentence: the features that go off with it, or the one it is off with.
function needsNote({ features }: Settings, name: SwitchedFeature): string {
  const needsOf = (each: SwitchedFeature) => (FEATURES[each] as Feature).needs ?? [];
  const labels = (names: readonly SwitchedFeature[]) => names.map((each) => FEATURES[each].label).join(', ');
  const lacks = SWITCHED_FEATURES.filter((each) => needsOf(name).includes(each) && !features[each]);
  const takes = SWITCHED_FEATURES.filter((each) => needsOf(each).includes(name));
  return `${lacks.length > 0 ? ` Off while ${labels(lacks)} is.` : ''}${takes.length > 0 ? ` ${labels(takes)} goes with it.` : ''}`;
}

// The editor files open in. With nvim off in every project VS Code is the only one.
function editorRow(settings: Settings): SettingsRow {
  const hasNvim = isViewOn('nvim', null);
  return {
    kind: 'toggle', name: 'filesInCode', label: 'Open files in', value: hasNvim && !isOn(settings, 'filesInCode') ? 'nvim' : 'VS Code',
    about: 'nvim, with Files to read one, or VS Code for both: from Explorer, quick open, an Edit row or a path in a pane.',
    ...(!hasNvim && { fixed: 'nvim is turned off under Features, so VS Code is the only editor.' }),
  };
}

// `platform` is the app's: an agent's caps are a systemd scope's, so off Linux the Agents group says
// there are none and the job queue is the only limit (processes-decision-9).
function groupsOf(settings: Settings, platform: string, newChat: string): Record<SectionTitle, SettingsGroup[]> {
  const toggle = (name: ToggleName, label: string, about: string): SettingsRow => (
    { kind: 'toggle', name, label, about, value: isOn(settings, name) ? 'on' : 'off' });
  const { budget, workers, jobs, agents, host, font } = settings;
  return {
    Appearance: [
      {
        title: 'Look',
        rows: [
          { kind: 'theme', label: 'Theme', about: 'The colours of the whole app. Enter lists the built-in themes.', value: themeLabel(settings.theme) },
          toggle('v3', 'New look', 'Draw the app in the new v3 look, not finished yet.'),
          ...(settings.appearance.v3 ? [{ kind: 'base-parts', label: 'Base parts', about: 'See the parts the new look is built from.' } as const] : []),
          { kind: 'welcome', label: 'First steps', about: 'Walk through them again: your agent, a project, freedom, workers and the look.' },
        ],
      },
      { title: 'Colours', rows: Object.entries(settings.theme).map(([name, value]) => ({ kind: 'color', name, label: name, value })) },
    ],
    Features: [{
      title: 'Features',
      note: 'A project\'s features entry in projects.yaml wins, but Remote host, Markets and weather, the Manager\'s screens and Usage\'s counts and budget are the whole app\'s. An agent running now keeps its tools and instructions until its next session.',
      rows: SWITCHED_FEATURES.map((name) => toggle(name, FEATURES[name].label, `${FEATURES[name].about}${needsNote(settings, name)}`)),
    }],
    Keys: keyGroups(settings),
    'Terminals and shell': [
      {
        title: 'Font',
        rows: [
          { kind: 'font-name', label: 'Font', about: 'What every terminal is drawn in. Enter lists the monospace fonts on this machine.', value: font.name },
          { kind: 'font-size', label: 'Size', about: 'From 6 to 72.', value: String(font.size) },
        ],
      },
      { title: 'Shell', rows: [{ kind: 'shell', label: 'Shell command', about: 'What a new terminal runs. Empty takes it from the environment.', value: settings.shellCommand }] },
    ],
    'Workers and jobs': [
      {
        title: 'New chats',
        rows: [{ kind: 'new-chat', label: 'Agent', about: 'What main screens, their workers, the manager and New Agent run on, and its model. A main screen already in use changes when its project opens next. Enter lists the agents on this machine.', value: newChat }],
      },
      {
        title: 'Workers',
        rows: [
          { kind: 'worker-cap', field: 'cap', label: 'Workers in one project', about: 'How many of main\'s workers run at once in a project. Empty for no cap.', value: String(workers.cap ?? '') },
          { kind: 'worker-cap', field: 'totalCap', label: 'Workers across the app', about: 'How many of them run at once in every project together. Empty for no cap.', value: String(workers.totalCap ?? '') },
          toggle('languageServers', 'Language servers', 'Start Claude Code\'s language servers in workers. Main always does.'),
          toggle('extras', 'Connectors and extras', 'Start claude.ai connectors, synced skills, Playwright and product-tracking in workers. Main always does.'),
        ],
      },
      {
        title: 'Jobs',
        rows: [
          { kind: 'job-setting', field: 'slots', label: 'Jobs at once', about: 'Heavy runs at once on the machine.', value: String(jobs.slots) },
          { kind: 'job-setting', field: 'loadPerCore', label: 'Load per core', about: 'Start another job only under this load.', value: String(jobs.loadPerCore) },
          { kind: 'job-setting', field: 'memoryGigabytes', label: 'Free memory, in gigabytes', about: 'Start another job only with this much available.', value: String(jobs.memoryGigabytes) },
          { kind: 'job-setting', field: 'ceilingMinutes', label: 'Longest job, in minutes', about: 'Stop a job still running after this long.', value: String(jobs.ceilingMinutes) },
        ],
      },
      platform === 'linux' ? {
        title: 'Agents',
        note: 'A project\'s agents entry in projects.yaml wins.',
        rows: [
          { kind: 'agent-cap', field: 'memoryMaxGigabytes', label: 'Memory of an agent, in gigabytes', about: 'Past this its largest process is killed.', value: String(agents.memoryMaxGigabytes) },
          { kind: 'agent-cap', field: 'tasksMax', label: 'Processes of an agent', about: 'How many processes and threads it may run.', value: String(agents.tasksMax) },
        ],
      } : { title: 'Agents', note: 'No memory cap on this system. The job queue is the only limit.', rows: [] },
    ],
    Review: [{
      title: 'Review',
      rows: [
        toggle('autoLoop', 'Review loop', 'Start the review loop when a pull request opens. What an agent in the sandbox worked on waits for you.'),
        toggle('autoMerge', 'Merge', 'Merge the pull request once the loop and CI are green.'),
      ],
    }],
    Explorer: [{
      title: 'Explorer',
      rows: [
        toggle('showIgnored', 'Ignored files', 'List the files git ignores, dimmed.'),
        toggle('showHidden', 'Dot files', 'List files whose name starts with a dot, slanted.'),
      ],
    }, { title: 'Opening files', rows: [editorRow(settings)] }],
    Budget: [{
      title: 'Budget',
      rows: [
        { kind: 'budget-limit', label: 'Limit', about: 'What to hold the 7-day usage to. Enter lists the choices.', value: LIMIT_NAMES[budget.limit] },
        { kind: 'budget-percentage', field: 'weeklyCap', noun: 'cap', empty: 'not set', label: 'Weekly cap', about: 'A percentage of the 7-day usage.', value: String(budget.weeklyCap ?? '') },
        { kind: 'budget-percentage', field: 'dailyShare', noun: 'daily share', empty: 'a seventh of the week', label: 'Daily pace', about: 'A percentage for each day since the weekly reset.', value: String(budget.dailyShare ?? '') },
      ],
    }],
    Updates: [{
      title: 'Updates',
      rows: [
        toggle('updates', 'Check for updates', 'Look for a newer release on launch and every six hours.'),
        toggle('preReleases', 'Update channel', 'Offer pre-releases (alphas and betas) as well as stable releases.'),
      ],
    }],
    Advanced: [
      {
        title: 'Notices',
        rows: [
          toggle('sound', 'Sound', 'Play a sound when a pane, a worker or main newly needs you.'),
          toggle('errors', 'Errors', 'Raise a desktop notification for an error while the window is away.'),
        ],
      },
      { title: 'Weather', rows: [{ kind: 'weather-place', label: 'Place', about: 'Where the manager\'s weather is for.', value: settings.weatherPlace }] },
      {
        title: 'Host',
        rows: [
          // Read once at launch, so a change here waits for the next one.
          { kind: 'host-port', label: 'Port', about: 'Where another Dashboard joins this one, from the next launch. Empty to not listen.', value: host.port === null ? '' : String(host.port) },
          { kind: 'host-token', label: 'Token', about: 'What the other Dashboard pastes once. Enter copies it.', value: host.token },
        ],
      },
    ],
  };
}

// Whether the feature a row sets is on for any project. The file keeps what a hidden row says.
function isRowOn(row: SettingsRow): boolean {
  const action = row.kind === 'key' ? actionByName(row.name) : undefined;
  if (action !== undefined) return isActionOn(action, null);
  const key = settingKey(row)?.split('.')[0];
  return key === undefined || isSettingOn(key as keyof Settings, null);
}

// A group that never had a row stays, for its note.
function groupsOn(groups: SettingsGroup[]): SettingsGroup[] {
  return groups.filter(({ rows }) => rows.length === 0 || rows.some(isRowOn))
    .map((group) => ({ ...group, rows: group.rows.filter(isRowOn) }));
}

// Each section ends with its own reset, a row the arrows reach like any other; Advanced also has the one
// for everything.
// `newChat` is what the row for a new chat's agent says it is on, once it is read.
export function settingsSections(settings: Settings, platform: string, newChat = ''): SettingsSection[] {
  const groups = groupsOf(settings, platform, newChat);
  return SECTION_TITLES.map((title) => {
    const advanced = title === 'Advanced';
    const about = `Put every row in this section back to its default.${advanced ? ' The host token stays.' : title === 'Workers and jobs' ? ' The agent of new chats stays.' : ''}`;
    const rows: SettingsRow[] = [{ kind: 'reset-section', section: title, label: `Reset ${title}`, about }];
    if (advanced) rows.push({ kind: 'reset-all', label: 'Reset everything', about: 'Put every setting and key back to its default. The host token and the agent of new chats stay.' });
    return { title, groups: [...groupsOn(groups[title]), { title: 'Reset', rows }] };
  });
}

export const rowsOf = (sections: SettingsSection[]): SettingsRow[] => sections.flatMap(({ groups }) => groups.flatMap(({ rows }) => rows));

export function resetSection(settings: Settings, title: SectionTitle, platform: string): Settings {
  const section = settingsSections(settings, platform).filter((each) => each.title === title);
  return rowsOf(section).reduce((next, row) => resetRow(next, row, platform === 'darwin'), settings);
}

// What each setting reads as shipped, by its key, drawn by the same rows so the two are worded alike.
// Only the rows that can go back to one (canReset).
export function shippedValues(settings: Settings, platform: string): Map<string, string> {
  const shipped = defaultSettings(platform === 'darwin');
  const look = { ...shipped, theme: shippedTheme(settings.appearance.v3).colours };
  return new Map(rowsOf(settingsSections(look, platform)).flatMap((row) => {
    const key = settingKey(row);
    if (key === null || !canReset(settings, row)) return [];
    return [[key, row.kind === 'color' ? shipped.theme[row.name] : shownValue(row)]];
  }));
}

// The default of a row that is not as shipped, null for one that is or that has none.
export function changedFrom(row: SettingsRow, shipped: ReadonlyMap<string, string>): string | null {
  const usual = shipped.get(settingKey(row) ?? '');
  return usual === undefined || usual === shownValue(row) ? null : usual;
}
