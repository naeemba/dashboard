import type { ActionGroup } from '../keys/actions';
import { MANAGER_MODES, type Mode } from '../keys/modes';
import type { Settings } from '../settings/settings';

// The app's features, one entry each, and what each owns. Every door reads it through the functions
// of features.ts: the views, the keys, the help, the settings rows, the `dashboard` command, the MCP tools, the
// text given to agents and the timers. An entry points at rows kept in their own lists (PROJECT_MODES,
// ACTIONS, NOUNS, DASHBOARD_TOOLS) and copies none; features.test.ts and feature-commands.test.ts fail
// on a row no entry owns, or two do.
export type FeatureName =
  | 'projects' | 'agents' | 'terminals' | 'settings' | 'keys' | 'errors'
  | 'board' | 'workers' | 'browser' | 'files' | 'notes' | 'editor' | 'manager' | 'jobs' | 'usage' | 'remote-host' | 'markets';

// Whether a person may turn it off; the rest are what the app is. One that may is a row under Features on
// the settings screen, `about` saying what goes and what stays with it off.
export type Feature = ({ optional: false } | { optional: true; label: string; about: string }) & {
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
  terminals: { optional: false, views: ['terminals'], groups: ['terminals'], actions: ['mode-other-side', 'mode-collapse-main'], settings: ['shellCommand', 'font'] },
  // The app itself is here too: its version, updates and window.
  settings: {
    optional: false, groups: ['app'], commands: ['app', '--version'],
    settings: ['theme', 'appearance', 'opacity', 'zoom', 'updates', 'features', 'editor'],
  },
  keys: { optional: false, actions: ['help'], settings: ['keys'] },
  errors: { optional: false, commands: ['feedback'], settings: ['errors'] },

  board: {
    optional: true, label: 'Board',
    about: 'Each project\'s kanban board and its command. Off, no card follows its pull request; the cards stay on disk.',
    views: ['board'], groups: ['board'], commands: ['board'],
    guides: ['board-command', 'create-task'], timers: ['pull-requests'],
  },
  workers: {
    optional: true, label: 'Workers',
    about: 'The agents main and the board start. Off, no worker or review starts, a queued one waits, and a finished card\'s worktree stays; the panes open now go on.',
    actions: ['claude-workers', 'claude-workers-withdraw', 'worktrees'], commands: ['pane', 'workers'],
    settings: ['workers', 'review'], guides: ['dispatching'], timers: ['worktrees-and-reviews', 'stalls', 'worker-queue', 'leftover-worktrees'],
  },
  browser: {
    optional: true, label: 'Browser',
    about: 'Each project\'s own web browser, for you and its agents. Off, its pages close; your tabs and sign-ins stay.',
    views: ['browser'], groups: ['browser'], commands: ['browser'], settings: ['browser'],
    guides: ['web-pages', 'dashboard-browser'], timers: ['idle-tabs'],
  },
  files: {
    optional: true, label: 'Files',
    about: 'The files view, quick open, Explorer and the changes beside a worker. Off, a file link opens over the page, or in VS Code when Settings says so.',
    views: ['files'], groups: ['files', 'diff'], settings: ['explorer'],
    actions: ['quick-open', 'project-drawer-explorer', 'explorer-show-ignored', 'explorer-show-hidden',
      'explorer-place', 'explorer-changed-only', 'explorer-send-comments', 'explorer-open-code'],
  },
  notes: {
    optional: true, label: 'Notes',
    about: 'Each project\'s notes, typed and handwritten. Off, they stay on disk.',
    views: ['notes'], groups: ['notes'],
  },
  editor: {
    optional: true, label: 'nvim',
    about: 'The nvim view, and a scrollback or a prompt opened in it. Off, a path opens in VS Code, or in Files without it, and an nvim running goes on unseen.',
    views: ['nvim'], actions: ['claude-editor', 'terminal-scrollback'],
  },
  manager: {
    optional: true, label: 'Manager',
    about: 'The manager\'s overview, pages, log, queues and feedback. Off, its tab keeps its terminal and its browser.',
    views: MANAGER_MODES, groups: ['manager', 'sections', 'pages', 'more', 'log', 'queues', 'feedback'],
    commands: ['page'], guides: ['dashboard-pages'], timers: ['queue-clocks'],
  },
  jobs: {
    optional: true, label: 'Jobs',
    about: 'The queue agents\' whole test runs and builds take turns in. Off, each runs at once in its own pane, and a job still queued may wait.',
    commands: ['job'], settings: ['jobs'], guides: ['heavy-runs'], timers: ['job-queue'],
  },
  usage: {
    optional: true, label: 'Usage',
    about: 'The token counts, the usage popup and the budget. Off, no budget holds a worker back.',
    actions: ['claude-usage'], commands: ['budget'], settings: ['budget'], guides: ['budget'], timers: ['token-counts'],
  },
  'remote-host': {
    optional: true, label: 'Remote host',
    about: 'The port another Dashboard joins this one on. Off, it closes, and one that has joined is dropped.',
    settings: ['host', 'remote'], timers: ['screen-heartbeat'],
  },
  // Drawn along the foot of the manager's page.
  markets: {
    optional: true, label: 'Markets and weather',
    about: 'The date, weather, prices and build version along the manager\'s foot.',
    needs: ['manager'], actions: ['section-refresh-markets', 'section-expand-markets'],
    settings: ['weatherPlace'], timers: ['market-prices'],
  },
} as const satisfies Record<FeatureName, Feature>;
