import type { ActionEntry, ActionGroup } from '../keys/actions';
import { MANAGER_MODES, type Mode } from '../keys/modes';
import { baseName } from '../app/base-name';
import { MANAGER_BROWSER_PATH, MANAGER_PROJECT } from '../manager/manager';
import type { Settings } from '../settings/settings';
import { isFeatureOn } from './is-feature-on';

// The app's features, one entry each, and what each owns. Every door reads it through the functions
// below: the views, the keys, the help, the settings rows, the `dashboard` command, the MCP tools, the
// text given to agents and the timers. An entry points at rows kept in their own lists (PROJECT_MODES,
// ACTIONS, NOUNS, DASHBOARD_TOOLS) and copies none; features.test.ts and feature-commands.test.ts fail
// on a row no entry owns, or two do.
export type FeatureName =
  | 'projects' | 'agents' | 'terminals' | 'settings' | 'keys' | 'errors'
  | 'board' | 'workers' | 'browser' | 'files' | 'notes' | 'editor' | 'manager' | 'jobs' | 'usage' | 'remote-host' | 'markets';

export type Feature = {
  // Whether a person may turn it off. The rest are what the app is.
  optional: boolean;
  // The optional features it does nothing without.
  needs?: readonly FeatureName[];
  views?: readonly Mode[];
  // The action groups whose rows are its own, but for a row another feature names in `actions`. A key
  // that opens a view goes with the view, whatever its group.
  groups?: readonly ActionGroup[];
  actions?: readonly string[];
  // The first word after `dashboard`, which the noun's MCP tools share.
  commands?: readonly string[];
  // The top-level keys of the settings file.
  settings?: readonly (keyof Settings)[];
  // The parts of what agents are told that are about it: a part of the prompts, or a skill's name.
  guides?: readonly string[];
  // What an optional feature runs on a clock. A core feature's timers always run, so none is listed.
  timers?: readonly string[];
};

export const FEATURES = {
  projects: { optional: false, groups: ['projects'], commands: ['project', 'pr', 'docs'], guides: ['adopt-docs'] },
  agents: {
    optional: false, groups: ['claude'], actions: ['needs-you-next'], commands: ['mcp', 'message', 'profile', 'agent', 'guide'],
    settings: ['main', 'agents', 'notices', 'profiles', 'rules', 'projects'], guides: ['start-task'],
  },
  terminals: { optional: false, views: ['terminals'], groups: ['terminals'], settings: ['shellCommand', 'font'] },
  // The app itself is here too: its version, updates and window.
  settings: {
    optional: false, groups: ['app'], commands: ['app', '--version'],
    settings: ['theme', 'appearance', 'opacity', 'zoom', 'updates', 'features'],
  },
  keys: { optional: false, actions: ['help'], settings: ['keys'] },
  errors: { optional: false, commands: ['feedback'], settings: ['errors'] },

  board: {
    optional: true, views: ['board'], groups: ['board'], commands: ['board'],
    guides: ['board-command', 'create-task'], timers: ['pull-requests'],
  },
  workers: {
    optional: true, actions: ['claude-workers', 'claude-workers-withdraw', 'worktrees'], commands: ['pane', 'workers'],
    settings: ['workers', 'review'], guides: ['dispatching'], timers: ['worktrees-and-reviews', 'stalls', 'worker-queue', 'leftover-worktrees'],
  },
  browser: {
    optional: true, views: ['browser'], groups: ['browser'], commands: ['browser'], settings: ['browser'],
    guides: ['web-pages', 'dashboard-browser'], timers: ['idle-tabs'],
  },
  files: {
    optional: true, views: ['files'], groups: ['files', 'diff'], settings: ['explorer'],
    actions: ['quick-open', 'project-drawer-explorer', 'explorer-show-ignored', 'explorer-show-hidden',
      'explorer-place', 'explorer-changed-only', 'explorer-send-comments', 'explorer-open-code'],
  },
  notes: { optional: true, views: ['notes'], groups: ['notes'] },
  editor: { optional: true, views: ['nvim'], actions: ['claude-editor', 'terminal-scrollback'] },
  manager: {
    optional: true, views: MANAGER_MODES, groups: ['manager', 'sections', 'pages', 'more', 'log', 'queues', 'feedback'],
    commands: ['page'], guides: ['dashboard-pages'], timers: ['queue-clocks'],
  },
  jobs: { optional: true, commands: ['job'], settings: ['jobs'], guides: ['heavy-runs'], timers: ['job-queue'] },
  usage: {
    optional: true, actions: ['claude-usage'], commands: ['budget'], settings: ['budget'], guides: ['budget'], timers: ['token-counts'],
  },
  'remote-host': { optional: true, settings: ['host', 'remote'], timers: ['screen-heartbeat'] },
  // Drawn along the foot of the manager's page.
  markets: {
    optional: true, needs: ['manager'], actions: ['section-refresh-markets', 'section-expand-markets'],
    settings: ['weatherPlace'], timers: ['market-prices'],
  },
} as const satisfies Record<FeatureName, Feature>;

type Named<Field extends 'guides' | 'timers'> = {
  [Name in FeatureName]: typeof FEATURES[Name] extends Record<Field, readonly (infer Value)[]> ? Value : never
}[FeatureName];
// Spelled from the list, so a door cannot name one the list has not.
export type GuideName = Named<'guides'>;
export type TimerName = Named<'timers'>;

const ENTRIES = Object.entries(FEATURES) as [FeatureName, Feature][];

// Who owns a row, which is one feature each: the tests hold that, and a door asks the first.
type Owned = 'views' | 'groups' | 'actions' | 'commands' | 'settings' | 'guides' | 'timers';
export const ownersOf = <Field extends Owned>(field: Field, value: NonNullable<Feature[Field]>[number]): FeatureName[] =>
  ENTRIES.filter(([, feature]) => (feature[field] as readonly unknown[] | undefined)?.includes(value)).map(([name]) => name);

export function actionOwners(entry: Pick<ActionEntry, 'name' | 'group' | 'action'>): FeatureName[] {
  const named = ownersOf('actions', entry.name);
  if (named.length > 0) return named;
  if (entry.action.kind === 'mode-set') return ownersOf('views', entry.action.mode);
  return ownersOf('groups', entry.group);
}

// The manager goes by three names: its page's empty path, what its browser is filed under, and the
// folder its sessions run in, ~/.dashboard, known here by its last part since the renderer cannot ask
// for the home folder. A project is never itself a .dashboard folder. All three get one answer.
export function askedProject(project: string | null): string | null {
  if (project === null) return null;
  return project === MANAGER_BROWSER_PATH || baseName(project) === '.dashboard' ? MANAGER_PROJECT.path : project;
}

// A row nobody owns is on: a gap in the list fails a test, and never takes a key away.
const isOwnerOn = (owner: FeatureName | undefined, project: string | null): boolean =>
  owner === undefined || isFeatureOn(owner, askedProject(project));

// Kept by row: a key press asks about every key its screen hears.
const actionOwner = new WeakMap<ActionEntry, { owner: FeatureName | undefined }>();
export function isActionOn(entry: ActionEntry, project: string | null): boolean {
  let known = actionOwner.get(entry);
  if (known === undefined) actionOwner.set(entry, known = { owner: actionOwners(entry)[0] });
  return isOwnerOn(known.owner, project);
}

export const isViewOn = (mode: Mode, project: string | null): boolean => isOwnerOn(ownersOf('views', mode)[0], project);
export const isCommandOn = (word: string, project: string | null): boolean => isOwnerOn(ownersOf('commands', word)[0], project);
export const isSettingOn = (key: keyof Settings, project: string | null): boolean => isOwnerOn(ownersOf('settings', key)[0], project);
export const isGuideOn = (guide: GuideName, project: string | null): boolean => isOwnerOn(ownersOf('guides', guide)[0], project);
export const isTimerOn = (timer: TimerName, project: string | null): boolean => isOwnerOn(ownersOf('timers', timer)[0], project);

// The view a page shows when asked for this one: the terminals, which are always there, for one off.
export const shownView = (mode: Mode, project: string): Mode => (isViewOn(mode, project) ? mode : 'terminals');

// The lines of a text for agents that are about one feature, none while it is off.
export const guideLines = (guide: GuideName, project: string | null, ...lines: string[]): string[] => (isGuideOn(guide, project) ? lines : []);

// Why the command answers nothing under this word, or null when it does.
export function commandRefusal(word: string, project: string | null): string | null {
  if (isCommandOn(word, project)) return null;
  const owner = ownersOf('commands', word)[0];
  return `the ${owner} ${owner.endsWith('s') ? 'are' : 'is'} turned off${project === null ? '' : ' for this project'}`;
}

// What a clock calls, run only while the feature owning the timer is on for any project, asked at each
// tick. One that walks the projects asks isTimerOn about each.
export function whileOn(timer: TimerName, run: () => void): () => void {
  return () => { if (isTimerOn(timer, null)) run(); };
}
