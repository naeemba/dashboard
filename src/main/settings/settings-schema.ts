import { THEME } from '../../shared/app/theme';
import { THEMES } from '../../shared/app/themes';
import { ZOOM_STEPS } from '../../shared/app/zoom';
import { SWITCHED_FEATURES } from '../../shared/features/feature-switches';
import { ACTIONS } from '../../shared/keys/actions';
import { MODIFIERS, NAMED_KEYS } from '../../shared/keys/binding';
import { RETIRED_AGENT_CAP_FIELD } from '../../shared/settings/agent-caps';
import { LONGEST_CEILING_MINUTES } from '../../shared/settings/job-settings';
import { BUDGET_LIMITS, HEX_COLOR, LEAST_OPACITY, RENAMED_ACTIONS, type Settings } from '../../shared/settings/settings';
import { EFFORTS } from '../../shared/workers/worker-choice';
import { EVERY_PURPOSE, PERMISSION_LEVELS } from '../agents/profiles/profile';
import { RECIPES } from '../agents/recipes/recipes';
import type { SandboxSwitches } from '../sandbox/sandbox-request';

// The JSON schema of settings.json, which the launch puts beside it (settings-decision-6): an editor marks
// a mistake as it is typed, and another program can be told what the file takes. The app never reads it:
// parseSettings and readChoices decide, and the test asks both about every setting. A field the app would
// pass over in silence is marked here, so a misspelt name shows.

export const SETTINGS_SCHEMA_FILE = 'settings.schema.json';

type Schema = Readonly<Record<string, unknown>>;

const group = (description: string, properties: Record<string, Schema>): Schema => ({ description, type: 'object', additionalProperties: false, properties });
const named = (names: readonly string[], schema: Schema): Record<string, Schema> => Object.fromEntries(names.map((name) => [name, schema]));
const yesOrNo = (description: string): Schema => ({ description, type: 'boolean' });
const text = (description: string): Schema => ({ description, type: 'string' });
// Not blank: a blank one reads as none given.
const name = (description: string): Schema => ({ description, type: 'string', pattern: '\\S' });
const nameOrNone = (description: string): Schema => ({ ...name(description), type: ['string', 'null'] });
const above = (least: number, description: string): Schema => ({ description, type: 'number', exclusiveMinimum: least });
const whole = (description: string, most?: number): Schema => ({ description, type: 'integer', minimum: 1, ...(most !== undefined && { maximum: most }) });
const oneOf = (values: readonly unknown[], description: string): Schema => ({ description, enum: values });

const cap = (description: string): Schema => ({ description, anyOf: [{ type: 'integer', minimum: 1 }, { enum: ['none', null] }] });
const percentage = (description: string): Schema => ({ description, type: ['number', 'null'], exclusiveMinimum: 0, maximum: 100 });

// A pattern has no flag to pass over case with, and parseBinding does.
const anyCase = (word: string): string => word.replace(/[a-z]/gi, (letter) => `[${letter.toUpperCase()}${letter.toLowerCase()}]`);
const oneWordOf = (words: readonly string[]): string => `(${words.map((word) => anyCase(word.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'))).join('|')})`;
const KEY = `^ *(${oneWordOf(MODIFIERS)} *\\+ *)*([A-Za-z0-9]|[Ff]([1-9]|1[0-2])|${oneWordOf(Object.keys(NAMED_KEYS))}) *$`;

// What isSite takes, in a pattern other languages read too: theirs have no JavaScript group names.
const SITE = `^(${anyCase('localhost')}|(\\*\\.)?[^\\s/:*.\\[\\]]+(\\.[^\\s/:*.\\[\\]]+)+|\\[[0-9A-Fa-f:.]+\\])(:[1-9][0-9]{0,4})?$`;

const switches: Record<keyof SandboxSwitches, Schema> = {
  sandbox: yesOrNo('The whole sandbox. Off, the agent runs with all your rights.'),
  localServers: yesOrNo('Servers on this machine, both ways.'),
  sharedTemporaryFolder: yesOrNo('Your own /tmp and /var/tmp, in place of empty ones.'),
  submoduleCommits: yesOrNo('Commits in a submodule.'),
  pushing: yesOrNo('Pushing its branch.'),
  workerMerging: yesOrNo('A worker merges the pull request of its own branch.'),
  internet: { description: '"open" for every site, or a list of the only ones: example.com, *.example.com, example.com:443.', anyOf: [{ const: 'open' }, { type: 'array', items: { type: 'string', pattern: SITE } }] },
  agentSettings: yesOrNo('Writing the settings of agents, which can run a command at your next start of one.'),
  gitSettings: yesOrNo('Writing git\'s hooks and settings, which run with your rights at your next commit.'),
  hookNotice: yesOrNo('You are told when a hook of the project changed.'),
  docker: yesOrNo('Docker, which leads out of the sandbox.'),
  readableKeys: yesOrNo('Reading your keys and sign-ins.'),
};

const profiles: Schema = {
  description: 'Which agent does what: each profile under a name of your own.',
  type: 'object',
  additionalProperties: {
    ...group('A profile. It needs only its agent.', {
      agent: oneOf(RECIPES.map(({ id }) => id), 'The agent.'),
      model: nameOrNone('A model, in the agent\'s own words. Left out, the agent\'s own choice.'),
      effort: nameOrNone('An effort, in the agent\'s own words. Left out, the agent\'s own choice.'),
      level: oneOf([...PERMISSION_LEVELS, null], 'What it may do unasked.'),
      sandbox: { ...group('The switches of its sandbox that differ from the first ones.', switches), type: ['object', 'null'] },
      second: nameOrNone('The profile used when this one cannot start or its account is at its limit.'),
    }),
    required: ['agent'],
  },
};

const rules: Schema = {
  description: `A profile's name for each purpose: main, manager, worker or one of your own. "${EVERY_PURPOSE}" is for every purpose with none of its own.`,
  type: 'object',
  additionalProperties: name('A profile\'s name.'),
};

const settings: Record<keyof Settings | 'review' | 'appearance', Schema> = {
  shellCommand: text('The shell of every pane. Empty, SHELL or the platform\'s own.'),
  font: group('The font of the terminals.', {
    name: name('Its name.'),
    size: { description: 'Its size, 6 to 72.', type: 'number', minimum: 6, maximum: 72 },
  }),
  theme: {
    description: 'A built-in theme by its name, or colours laid over the Default theme.',
    anyOf: [
      { enum: THEMES.map(({ id }) => id) },
      { type: 'object', additionalProperties: false, properties: named(Object.keys(THEME), { type: 'string', pattern: HEX_COLOR.source }) },
    ],
  },
  opacity: { description: 'How much of the background is painted over the desktop. Read at launch.', type: 'number', minimum: LEAST_OPACITY, maximum: 1 },
  zoom: { description: 'The whole window\'s zoom, 1 for 100%.', type: 'number', minimum: ZOOM_STEPS[0], maximum: ZOOM_STEPS.at(-1) },
  keys: {
    ...group('The key of each action, as Ctrl+Shift+K. null is no key.', Object.fromEntries([
      ...ACTIONS.map(({ name: action, description }) => [action, { description }]),
      ...Object.entries(RENAMED_ACTIONS).map(([now, before]) => [before, { description: `The old name of ${now}.` }]),
    ])),
    // Said once for all of them, as beside each it would double the file.
    allOf: [{ type: 'object', additionalProperties: { type: ['string', 'null'], pattern: KEY } }],
  },
  weatherPlace: name('The place the manager\'s weather is for.'),
  host: group('A second Dashboard joining this one.', {
    port: { description: 'The port it listens on, null for none. Read at launch.', type: ['integer', 'null'], minimum: 1, maximum: 65_535 },
    token: text('What the other one must show. The app makes it.'),
    bind: name('The address the port opens on, 127.0.0.1 as shipped.'),
  }),
  remote: group('The Dashboard this one last joined. The app writes it.', { address: text('Its address and port.'), token: text('Its token.') }),
  review: { description: 'No longer used.' },
  appearance: { description: 'No longer used.' },
  updates: group('Updates of the app.', { check: yesOrNo('Look for one at launch and every six hours.'), preReleases: yesOrNo('Offer alphas and betas too.') }),
  errors: group('Errors on the status bar.', { notify: yesOrNo('A desktop notification while the window is not in front.') }),
  notices: group('A pane, a worker or main that needs you.', { sound: yesOrNo('A short sound.') }),
  explorer: group('The drawer\'s Explorer.', { showIgnored: yesOrNo('List what git ignores.'), showHidden: yesOrNo('List dot files.') }),
  editor: group('What files open in.', { code: yesOrNo('VS Code, not nvim and the Files view.') }),
  budget: group('What `dashboard budget` holds the 7-day usage to.', {
    limit: oneOf(BUDGET_LIMITS, 'The weekly cap, the daily pace or no limit.'),
    weeklyCap: percentage('The cap, in percent of the week.'),
    dailyShare: percentage('The pace, in percent of the week for each day. Left out, a seventh.'),
  }),
  browser: group('The project\'s browser.', {
    idleMinutes: { ...above(0, 'How long an agent\'s tab goes unused before it is asked to close it. null never asks.'), type: ['number', 'null'] },
    proxy: {
      ...group('The hosts sent through a proxy, everything else direct.', {
        server: { description: 'Such as socks5://127.0.0.1:1080.', type: 'string', pattern: `^\\s*(${anyCase('socks')}[45]|${anyCase('http')}[Ss]?)://[^\\s/]` },
        hosts: { description: 'Such as *.example.com.', type: 'array', contains: { type: 'string', pattern: '\\S' }, items: { type: 'string' } },
      }),
      type: ['object', 'null'],
      required: ['server', 'hosts'],
    },
  }),
  workers: group('The workers a main starts.', {
    cap: cap('How many run at once in one project, "none" for no cap.'),
    totalCap: cap('How many run at once in all, "none" for no cap.'),
    stallMinutes: above(0, 'How long one goes with no sign of life before main is told.'),
    languageServers: yesOrNo('Start Claude Code\'s language servers in them.'),
    extras: yesOrNo('Start the claude.ai connectors, synced skills and unused plugins in them.'),
    model: nameOrNone('The model of a start that names none. "none" is Claude Code\'s own.'),
    effort: oneOf([...EFFORTS, 'none', null], 'The effort of a start that names none.'),
    everyModel: nameOrNone('The model of every session a main starts, over any it names.'),
  }),
  messages: group('What sessions write to each other.', { exchangeLimit: { description: 'How many messages two sessions send each other before the next is refused, 0 for no limit.', type: 'integer', minimum: 0 } }),
  main: group('A project\'s main.', { idleCompactionTokens: { description: 'The context over which an idle one is compacted, 0 for never.', type: 'number', minimum: 0 } }),
  features: group('Features, on or off in every project.', named(SWITCHED_FEATURES, { type: 'boolean' })),
  jobs: group('The queue of heavy runs.', {
    slots: whole('How many run at once on the machine.'),
    loadPerCore: above(0, 'A further one waits for a load under this per core.'),
    memoryGigabytes: above(0, 'A further one waits for this much free memory.'),
    ceilingMinutes: whole('One still running after this long is stopped.', LONGEST_CEILING_MINUTES),
  }),
  agents: group('What one agent may take of the machine, on Linux.', {
    memoryMaxGigabytes: above(0, 'Its memory.'),
    tasksMax: whole('Its processes and threads.'),
    [RETIRED_AGENT_CAP_FIELD]: { description: 'No longer used.' },
  }),
  profiles,
  rules,
  projects: {
    description: 'Profiles and rules of one project, under its folder: a whole path, or one from ~/.',
    type: 'object',
    propertyNames: { pattern: '^(~$|~/|/|[A-Za-z]:[\\\\/]|\\\\\\\\)' },
    additionalProperties: group('One project.', { profiles, rules }),
  },
};

export const SETTINGS_SCHEMA: Schema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Dashboard settings',
  ...group('Every line is optional: one left out follows what the app ships with.', { $schema: text('Where an editor finds this schema.'), ...settings }),
};
