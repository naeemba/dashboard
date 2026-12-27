import { ACTIONS, actionByName, defaultBinding, heardTogether, type ActionEntry } from '../keys/actions';
import { formatBinding, parseBinding } from '../keys/binding';
import { isRecord, stringOrEmpty } from '../app/is-record';
import { THEME } from '../app/theme';
import { parseProxy, type BrowserProxy } from '../browser/proxy';
import { DEFAULT_JOB_SETTINGS, parseJobSettings, type JobSettings } from './job-settings';
import { DEFAULT_AGENT_CAPS, parseAgentCaps, type AgentCaps } from './agent-caps';
import { isEffort, storedModelOf, type WorkerChoice } from '../workers/worker-choice';
import { ALL_ON, perSwitch, type FeatureChoices, type SwitchedFeature } from '../features/feature-switches';
import { isZoomFactor } from '../app/zoom';
import { namedThemeColours, shippedTheme } from './theme-choice';

// Everything the settings file holds. `keys` always has an entry for every action after parsing, so
// nothing downstream has to tell "unbound" apart from "not written down yet" — null is the first,
// and the second cannot happen.
export type Settings = {
  // Empty means "work it out": SHELL_COMMAND, then SHELL, then the platform default. A non-empty
  // value wins over both environment variables.
  shellCommand: string;
  font: { name: string; size: number };
  theme: Record<string, string>;
  // v3: whether the app is drawn in the new look, built a screen at a time (docs/conventions).
  appearance: { v3: boolean };
  // How much of the theme's background the window paints over the desktop: 1 paints all of it, 0.7
  // lets the desktop show through behind the text. Written in the file by hand only (docs/settings).
  opacity: number;
  // The whole window's zoom factor, 1 for 100%: what the zoom keys step and the next launch opens at
  // (keys-decision-5). Between ZOOM_STEPS' two ends (zoom.ts).
  zoom: number;
  keys: Record<string, string | null>;
  // Where the manager's date card reads today's weather for. A name, looked up by Open-Meteo's
  // geocoder whenever it changes, so it is never blank.
  weatherPlace: string;
  // The port a second Dashboard joins this one on (null: do not listen), the token it must show, and the
  // interface the port opens on, written in the file by hand only (remote-host-decision-3).
  host: { port: number | null; token: string; bind: string };
  // The host this Dashboard last joined, remembered by the connect dialog. Not a settings screen row.
  remote: { address: string; token: string };
  // autoLoop: whether a shipped card that reaches Review on its own starts its review loop. Off, it
  // waits there until moved into Review by hand or `dashboard board review <id>` (column-entry.ts).
  // autoMerge: whether the review loop lands its pull request once CI is green. Off, the default, it
  // stops at a report to the project's main; a project's `autoMerge` in projects.yaml wins over it
  // (landsPullRequest in projects-file.ts).
  review: { autoLoop: boolean; autoMerge: boolean };
  // check: whether the app reads GitHub's newest release on launch and every six hours (docs/updates).
  // Off, the update key still checks when pressed. preReleases: the update channel, off for stable:
  // whether a check offers alphas and betas too.
  updates: { check: boolean; preReleases: boolean };
  // notify: whether an error on the status bar raises a desktop notification while the window is not
  // in front (docs/errors).
  errors: { notify: boolean };
  // sound: whether a pane, a worker or main newly needing you plays a short sound with the notice at
  // the top right of the title row (docs/panes).
  notices: { sound: boolean };
  // Whether the drawer's Explorer lists what git ignores and dot files (a name starting with `.`),
  // both on as shipped so nothing goes missing unasked (drawer-decision-11). Off, the tree and its
  // filter leave them out.
  explorer: { showIgnored: boolean; showHidden: boolean };
  // code: whether files open in VS Code rather than in nvim and the Files view (nvim-decision-3).
  editor: { code: boolean };
  // limit: what `dashboard budget` holds the 7-day usage to (docs/command). 'cap' is weeklyCap, the
  // share in percent, null until one is set; 'pace' is dailyShare for each day begun since the weekly
  // reset, a seventh of the week when null; 'none' is no limit, and budget answers under. Set on the
  // settings screen or with `budget --cap` and `budget --pace`.
  budget: { limit: BudgetLimit; weeklyCap: number | null; dailyShare: number | null };
  // idleMinutes: how long an agent's browser tab goes unused before its agent is asked whether it may
  // close it (docs/browser), null never asking. proxy: the hosts the project browser sends through a
  // proxy, everything else direct (proxy.ts), null for none. Neither is on the settings screen:
  // idleMinutes is written by hand, proxy by hand or with `browser proxy set` and `clear`.
  browser: { idleMinutes: number | null; proxy: BrowserProxy | null };
  // cap: how many of main's workers run at once in one project, totalCap across every project, each
  // null for no cap ("none" in the file). A start past either waits in the pane pool's queue
  // (docs/workers). stallMinutes: how long one at work goes with no sign of life before it is shown
  // stalled and main is told (stall.ts), by hand only. languageServers: whether a worker starts
  // Claude Code's language-server plugins, off as shipped (workers/language-servers.ts). extras:
  // whether it starts the claude.ai connectors, synced skills and the plugins no worker used, off as
  // shipped (workers/worker-off.ts). model and effort: what a worker main starts runs on when its
  // start names none, null for Claude Code's own, set by `dashboard workers --model` and `--effort` or
  // by hand (worker-choice.ts). everyModel: the model every session a main starts and each of its
  // subagents runs on, past any it chose, null for each stage's own (withEveryModel); set by
  // `dashboard workers --every-model` or by hand.
  workers: {
    cap: number | null; totalCap: number | null; stallMinutes: number; languageServers: boolean; extras: boolean;
    model: WorkerChoice['model']; effort: WorkerChoice['effort']; everyModel: WorkerChoice['model'];
  };
  // idleCompactionTokens: the context over which a page's main idle 50 minutes, or cold before a
  // notice, is compacted (chat-decision-18), 0 never, by hand only.
  main: { idleCompactionTokens: number };
  // Which features are on, a project's entry in projects.yaml over it (feature-switches.ts).
  features: FeatureChoices;
  // The job queue's slots and the machine a further job waits for (job-settings.ts).
  jobs: JobSettings;
  // What one agent's scope may hold on Linux, a project's entry in projects.yaml over it (agent-caps.ts).
  agents: AgentCaps;
  // Which agent does what: a profile's fields under its name, and a profile's name for each purpose, a
  // project's entry in projects.yaml nearer. Held as the file has them, mistakes too, and read by
  // agents/profiles/profile.ts at each use: a save from the screen would drop a profile with a typo in it.
  profiles: unknown;
  rules: unknown;
  // The same two for one project, under its folder. Only here may a project be loosened (agents-decision-9).
  projects: unknown;
};

// The on/off settings: each a boolean in a section of the file, named as [section, field], read by
// parseSettings and turned over by the settings screen's Enter.
export const TOGGLES = {
  v3: ['appearance', 'v3'],
  ...perSwitch((name): readonly ['features', SwitchedFeature] => ['features', name]),
  autoLoop: ['review', 'autoLoop'],
  autoMerge: ['review', 'autoMerge'],
  updates: ['updates', 'check'],
  preReleases: ['updates', 'preReleases'],
  errors: ['errors', 'notify'],
  sound: ['notices', 'sound'],
  languageServers: ['workers', 'languageServers'],
  extras: ['workers', 'extras'],
  showIgnored: ['explorer', 'showIgnored'],
  showHidden: ['explorer', 'showHidden'],
  filesInCode: ['editor', 'code'],
} as const;
export type ToggleName = keyof typeof TOGGLES;

export function isOn(settings: Settings, name: ToggleName): boolean {
  const [section, field] = TOGGLES[name];
  const stored: Record<string, unknown> = settings[section];
  return stored[field] === true;
}

// One line of the file's `keys`, read. `written` travels with the binding because the two answers come
// from the same look at the stored value; see toBinding.
type Binding = { binding: string | null; written: boolean };

export const DEFAULT_FONT = { name: 'JetBrains Mono', size: 13 };

export const DEFAULT_WEATHER_PLACE = 'Tehran';

const DEFAULT_HOST_BIND = '127.0.0.1';

// The colours the theme has. A file naming one that is not here is ignored rather than added: xterm
// would not read it, and a settings screen row for it would edit nothing.
const THEME_COLORS = Object.keys(THEME);

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

// The same range parseSettings holds a stored size to. Exported because the settings screen prints the
// message: one place decides the refusal and another shows it, so they must not each hold their own idea
// of what is allowed.
export function isFontSize(value: string): boolean {
  const size = Number(value);
  return value.trim() !== '' && Number.isFinite(size) && size >= 6 && size <= 72;
}

export const DEFAULT_WORKER_CAP = 4;
export const DEFAULT_TOTAL_WORKER_CAP = 8;
export const DEFAULT_STALL_MINUTES = 20;
export const DEFAULT_IDLE_COMPACTION_TOKENS = 150_000;

// A whole number of workers, at least 1, or null for "none": no cap. Null reads as none too, since that
// is how a save from the screen writes it back. Undefined for anything else, which reads as the default.
export function workerCap(stored: unknown): number | null | undefined {
  if (stored === 'none' || stored === null) return null;
  return typeof stored === 'number' && Number.isInteger(stored) && stored >= 1 ? stored : undefined;
}

// The worker caps the pane pool holds starts to: workers.cap for each project, workers.totalCap
// across them, null for none. Every field of `workers` is a cap but the ones settings.test.ts
// names as none; it fails on a new field this skips.
export type WorkerCaps = { project: number | null; total: number | null };
export function workerCaps(settings: Settings): WorkerCaps {
  return { project: settings.workers.cap, total: settings.workers.totalCap };
}

// Whether a save moved a worker cap, so the pane pool drains what waits under the new one at once.
export function capMoved(previous: Settings, next: Settings): boolean {
  const before = workerCaps(previous);
  const after = workerCaps(next);
  return before.project !== after.project || before.total !== after.total;
}

export const BUDGET_LIMITS = ['cap', 'pace', 'none'] as const;
export type BudgetLimit = typeof BUDGET_LIMITS[number];

// The same range parseSettings holds a stored cap and daily share to, exported for the settings
// screen's and the budget command's messages: above 0, at most 100.
export const BUDGET_PERCENTAGE_RANGE = 'a percentage above 0 and at most 100';

// The refusal of a figure out of that range, from either door: the screen's row and `budget --cap`
// and `--pace`. Each names its own way out, the empty row or the command's word.
export function budgetPercentageRefusal(value: unknown, noun: string, wayOut: string): string {
  return `"${String(value)}" is not a ${noun}: ${BUDGET_PERCENTAGE_RANGE}, or ${wayOut}`;
}

// The percentage a typed word or a stored number names, or null when it is out of that range.
export function budgetPercentage(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const percentage = Number(value);
  return String(value).trim() !== '' && Number.isFinite(percentage) && percentage > 0 && percentage <= 100 ? percentage : null;
}

// Below this a window is too faint to find the text in, and nothing on screen would turn it back.
export const LEAST_OPACITY = 0.2;

function isWindowOpacity(value: unknown): value is number {
  return typeof value === 'number' && value >= LEAST_OPACITY && value <= 1;
}

// Whether the window is made transparent (app-window.ts) and its layers painted see-through
// (app/appearance.ts).
export function isSeeThrough(settings: Settings): boolean {
  return settings.opacity < 1;
}

// The colour the window's first frame paints, before the renderer has run a line. See-through, it is
// the theme's background at the opacity the root will paint it (index.css), in the #AARRGGBB form
// Electron reads for a transparent window, so the window does not open as an empty hole.
export function windowBackground(settings: Settings): string {
  const { background } = settings.theme;
  if (!isSeeThrough(settings)) return background;
  const alpha = Math.round(settings.opacity * 255).toString(16).padStart(2, '0');
  return `#${alpha}${background.slice(1)}`;
}

// The colour an open window takes when the settings change. Whether it can show the desktop was settled
// when it was made, whatever the opacity says now: one made see-through needs its see-through colour
// back when the opacity returns below 1, and one made opaque cannot show it before a relaunch.
export function openWindowBackground(settings: Settings, madeSeeThrough: boolean): string {
  return madeSeeThrough ? windowBackground(settings) : settings.theme.background;
}

// See-through, xterm's background is cleared so the pane's, see-through with the rest of the window,
// is the one a terminal shows. Opaque, it is left alone: a clear layer costs a blend on every repaint.
// xterm still draws reverse video in the opaque colour, so a status line stays readable.
export function terminalTheme(settings: Settings): Record<string, string> {
  if (!isSeeThrough(settings)) return settings.theme;
  return { ...settings.theme, background: `${settings.theme.background}00` };
}

// The same range parseSettings holds a stored port to. Exported for the settings screen's message.
export function isPort(value: string | number): boolean {
  const port = Number(value);
  return /^\d+$/.test(String(value).trim()) && port >= 1 && port <= 65535;
}

export function defaultSettings(isMac: boolean): Settings {
  return {
    shellCommand: '',
    font: { ...DEFAULT_FONT },
    theme: Object.fromEntries(THEME_COLORS.map((name) => [name, String(THEME[name as keyof typeof THEME])])),
    appearance: { v3: false },
    opacity: 1,
    zoom: 1,
    keys: Object.fromEntries(ACTIONS.map((entry) => [entry.name, defaultBinding(entry, isMac)])),
    weatherPlace: DEFAULT_WEATHER_PLACE,
    host: { port: null, token: '', bind: DEFAULT_HOST_BIND },
    remote: { address: '', token: '' },
    review: { autoLoop: true, autoMerge: false },
    updates: { check: true, preReleases: false },
    errors: { notify: true },
    notices: { sound: true },
    explorer: { showIgnored: true, showHidden: true },
    editor: { code: false },
    budget: { limit: 'cap', weeklyCap: null, dailyShare: null },
    browser: { idleMinutes: 30, proxy: null },
    workers: { cap: DEFAULT_WORKER_CAP, totalCap: DEFAULT_TOTAL_WORKER_CAP, stallMinutes: DEFAULT_STALL_MINUTES, languageServers: false, extras: false, model: null, effort: null, everyModel: null },
    main: { idleCompactionTokens: DEFAULT_IDLE_COMPACTION_TOKENS },
    features: { ...ALL_ON.person },
    jobs: { ...DEFAULT_JOB_SETTINGS },
    agents: { ...DEFAULT_AGENT_CAPS },
    profiles: {},
    rules: {},
    projects: {},
  };
}

// A binding written by hand is tidied on the way in, so `shift+ctrl+j` is stored and shown as
// `Ctrl+Shift+J` and the file, the screen and the help dialog all spell it the same way. A string that
// cannot be read is a typo: it costs that one shortcut, which goes back to its default.
// `written` says the file named a key here and named it readably — the only lines that outrank a default
// when two want the same key. It comes back from here rather than being worked out a second time
// elsewhere, because the second copy would be the same condition spelled again.
function toBinding(stored: unknown, entry: ActionEntry, isMac: boolean): Binding {
  // Explicit null is the user saying "no key at all". Missing is the user saying nothing. Neither names a
  // key, so neither can take one off anybody and the ordering never sees them.
  if (stored === null) return { binding: null, written: false };
  const parsed = typeof stored === 'string' ? parseBinding(stored) : null;
  if (parsed === null) return { binding: defaultBinding(entry, isMac), written: false };
  return { binding: formatBinding(parsed), written: true };
}

// Anything that is not a plain object reads as one with nothing in it. Every check that follows a call
// to this already rejects undefined, so a file holding a number, a list or null where an object belongs
// falls through to the defaults instead of throwing.
function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

// What an action used to be called in settings.json, for the actions that have been renamed. `name` is
// the key the file is written under, so a rename that does not read the old spelling loses whatever the
// user had bound — their key stops working, the shipped default takes over, and nothing on screen says
// the binding moved. The old line is read only where the new one is absent, so a file holding both is
// the new one's to answer.
// Add a row here in the same change that renames an action, or the rename is a silent unbinding.
export const RENAMED_ACTIONS: Record<string, string> = { 'project-close': 'manager-close' };

// What the file has to say about an action: its own line, or the line it was written under before it
// was renamed. Asked with `in` rather than `??`, because an explicit null is the user saying "no key at
// all" and has to beat the old line — read it as absent and a file that unbound the key gets the key
// back under its old spelling.
// The old line is left in the file rather than migrated: nothing ships under it, so the launch tidy
// keeps it, and it is read only while the new line is missing. It is not inert while it is read. A key
// it names counts as `written`, so it settles ahead of a line typed later: hand-edit the file to give
// the old name and some other action the same key and the other action is the one that loses it. Put
// `"manager-close": "Cmd+Shift+K"` and `"help": "Cmd+Shift+K"` in a file and help comes back unbound,
// with the key showing against "Close this project" on the settings screen — a row you never typed.
function storedBinding(storedKeys: Record<string, unknown>, name: string): unknown {
  if (name in storedKeys) return storedKeys[name];
  const previous = RENAMED_ACTIONS[name];
  return previous === undefined ? undefined : storedKeys[previous];
}

// The colours of what the file holds under `theme` (storedTheme), on this look: a built-in's name or a
// map laid over Default, and with neither, the look's own theme.
export function themeFrom(stored: unknown, v3: boolean): Settings['theme'] {
  const chosen = asRecord(typeof stored === 'string' ? namedThemeColours(stored) : stored);
  const base: Record<string, string> = Object.keys(chosen).length === 0 ? shippedTheme(v3).colours : THEME;
  return Object.fromEntries(THEME_COLORS.map((name) => {
    const colour = chosen[name];
    return [name, isHexColor(colour) ? colour : base[name]];
  }));
}

export function parseSettings(stored: unknown, isMac: boolean): Settings {
  const defaults = defaultSettings(isMac);
  const raw = asRecord(stored);
  const storedKeys = asRecord(raw.keys);
  const storedFont = asRecord(raw.font);
  const storedHost = asRecord(raw.host);
  const storedRemote = asRecord(raw.remote);
  const storedBudget = asRecord(raw.budget);
  const { idleMinutes, proxy } = asRecord(raw.browser);
  const storedCap = workerCap(asRecord(raw.workers).cap);
  const storedTotalCap = workerCap(asRecord(raw.workers).totalCap);
  const stallMinutes = asRecord(raw.workers).stallMinutes;
  const { model: workerModel, effort: workerEffort, everyModel } = asRecord(raw.workers);
  const { idleCompactionTokens } = asRecord(raw.main);
  // A number only: the file never holds a percentage as text.
  const percentage = (stored: unknown): number | null => (typeof stored === 'number' ? budgetPercentage(stored) : null);
  // A toggle the file holds as a boolean, or the shipped one.
  const toggle = (name: ToggleName): boolean => {
    const [section, field] = TOGGLES[name];
    const stored = asRecord(raw[section])[field];
    return typeof stored === 'boolean' ? stored : isOn(defaults, name);
  };
  const v3 = toggle('v3');
  // A line the file left out reads as undefined, which toBinding already answers with the shipped default.
  // A default is never `written`, so withoutDuplicates settles the written lines first and a key nobody
  // typed cannot take one off a line someone did.
  const bindings = ACTIONS.map((entry) => ({
    entry, ...toBinding(storedBinding(storedKeys, entry.name), entry, isMac),
  }));
  return withoutDuplicates({
    shellCommand: typeof raw.shellCommand === 'string' ? raw.shellCommand : '',
    font: {
      name: typeof storedFont.name === 'string' && storedFont.name.trim() !== ''
        ? storedFont.name : defaults.font.name,
      // A size outside this range gives you a window of unreadable panes and no way to see the screen
      // that would fix it.
      size: typeof storedFont.size === 'number' && isFontSize(String(storedFont.size))
        ? storedFont.size : defaults.font.size,
    },
    theme: themeFrom(raw.theme, v3),
    appearance: { v3 },
    opacity: isWindowOpacity(raw.opacity) ? raw.opacity : defaults.opacity,
    zoom: isZoomFactor(raw.zoom) ? raw.zoom : defaults.zoom,
    keys: Object.fromEntries(bindings.map(({ entry, binding }) => [entry.name, binding])),
    weatherPlace: typeof raw.weatherPlace === 'string' && raw.weatherPlace.trim() !== ''
      ? raw.weatherPlace.trim() : defaults.weatherPlace,
    host: {
      port: typeof storedHost.port === 'number' && isPort(storedHost.port) ? storedHost.port : null,
      token: typeof storedHost.token === 'string' ? storedHost.token : '',
      bind: stringOrEmpty(storedHost.bind).trim() || defaults.host.bind,
    },
    remote: {
      address: typeof storedRemote.address === 'string' ? storedRemote.address.trim() : '',
      token: typeof storedRemote.token === 'string' ? storedRemote.token : '',
    },
    review: { autoLoop: toggle('autoLoop'), autoMerge: toggle('autoMerge') },
    updates: { check: toggle('updates'), preReleases: toggle('preReleases') },
    errors: { notify: toggle('errors') },
    notices: { sound: toggle('sound') },
    explorer: { showIgnored: toggle('showIgnored'), showHidden: toggle('showHidden') },
    editor: { code: toggle('filesInCode') },
    budget: {
      limit: BUDGET_LIMITS.find((limit) => limit === storedBudget.limit) ?? defaults.budget.limit,
      weeklyCap: percentage(storedBudget.weeklyCap),
      dailyShare: percentage(storedBudget.dailyShare),
    },
    browser: {
      idleMinutes: idleMinutes === null || (typeof idleMinutes === 'number' && idleMinutes > 0) ? idleMinutes : defaults.browser.idleMinutes,
      proxy: parseProxy(proxy),
    },
    workers: {
      cap: storedCap === undefined ? defaults.workers.cap : storedCap,
      totalCap: storedTotalCap === undefined ? defaults.workers.totalCap : storedTotalCap,
      stallMinutes: typeof stallMinutes === 'number' && stallMinutes > 0 ? stallMinutes : defaults.workers.stallMinutes,
      languageServers: toggle('languageServers'),
      extras: toggle('extras'),
      model: storedModelOf(workerModel),
      effort: isEffort(workerEffort) ? workerEffort : null,
      everyModel: storedModelOf(everyModel),
    },
    main: {
      idleCompactionTokens: typeof idleCompactionTokens === 'number' && idleCompactionTokens >= 0 ? idleCompactionTokens : defaults.main.idleCompactionTokens,
    },
    features: perSwitch(toggle),
    jobs: parseJobSettings(asRecord(raw.jobs)),
    agents: parseAgentCaps(asRecord(raw.agents)),
    profiles: raw.profiles ?? {},
    rules: raw.rules ?? {},
    projects: raw.projects ?? {},
  }, new Set(bindings.filter(({ written }) => written).map(({ entry }) => entry.name)));
}

// A hand-edited file can give two clashing actions the same key; the settings screen never can, because
// bindKey displaces whoever held it. mapShortcut answers with the first match, so the later action would
// silently never fire while the screen and the help dialog both printed its key. It loses the key here
// instead and shows as unbound — a state the screen could have produced itself.
// A binding the file names beats one it does not. Every action holds a binding by now — the file's where a
// line was written, the shipped default everywhere else — so settling them in table order would let a
// default nobody typed take the key off a line someone did, with the row order in ACTIONS deciding it.
// `written` names the lines the file spelled out. They are settled first, so a default can only lose.
function withoutDuplicates(settings: Settings, written: Set<string>): Settings {
  // Seeded in table order so the file this is written back to keeps its rows where a hand-editor left
  // them, whatever order the loop settles them in. An unsettled row reads as unbound, which is what makes
  // the predicate below answer "who already holds this key" rather than "who else has it".
  const keys: Settings['keys'] = Object.fromEntries(ACTIONS.map((entry) => [entry.name, null]));
  // The same predicate the screen refuses with, asked against the rows decided so far.
  const soFar: Settings = { ...settings, keys };
  const order = [...ACTIONS].sort(
    (one, other) => Number(written.has(other.name)) - Number(written.has(one.name)),
  );
  for (const entry of order) {
    const binding = settings.keys[entry.name];
    keys[entry.name] = binding !== null && holderOfBinding(soFar, entry.name, binding) !== null
      ? null : binding;
  }
  return soFar;
}

// Exported because the settings screen prints the message and this decides the refusal. Keeping the two
// apart is how you end up with a dialog naming an action that is not the one in the way. More than one
// where the holders never meet each other but both meet the one asking: Alt+= is a pane's grow key and
// the terminal panel's, and the copy key is heard beside either.
export function holdersOfBinding(settings: Settings, name: string, binding: string): string[] {
  const asking = actionByName(name);
  if (asking === undefined) return [];
  return ACTIONS
    .filter((entry) => entry.name !== name && settings.keys[entry.name] === binding && heardTogether(asking, entry))
    .map((entry) => entry.name);
}

export function holderOfBinding(settings: Settings, name: string, binding: string): string | null {
  return holdersOfBinding(settings, name, binding)[0] ?? null;
}

// The key moves. Whoever held it is left unbound rather than sharing it — two actions on one key means
// one of them silently never fires, and there would be no message saying which.
export function bindKey(settings: Settings, name: string, binding: string | null): Settings {
  const keys = { ...settings.keys, [name]: binding };
  if (binding !== null) for (const displaced of holdersOfBinding(settings, name, binding)) keys[displaced] = null;
  return { ...settings, keys };
}

// What a line of help text calls the key an action is on. One spelling for an unbound one, so the
// hints on the manager page and on a project page never name it two ways.
export function bindingName(settings: Settings, name: string): string {
  return settings.keys[name] ?? 'Nothing';
}

// Every preference back to what this build ships. The host token and the remembered host stay: they are
// pairings with another machine, not preferences, and wiping the token would lock out the screen that
// holds the old one with no explanation. browser.proxy stays too: the app never writes it and a save
// puts the file's block back, so resetting it here would turn the proxy off until the watch read it back.
// Profiles and rules stay as well: no row shows them, so nobody asked about them.
export function resetAll(settings: Settings, isMac: boolean): Settings {
  const defaults = defaultSettings(isMac);
  return {
    ...defaults,
    host: { ...defaults.host, token: settings.host.token },
    remote: settings.remote,
    browser: { ...defaults.browser, proxy: settings.browser.proxy },
    profiles: settings.profiles,
    rules: settings.rules,
    projects: settings.projects,
  };
}

// The chosen lines of one object: what is left of it once every entry equal to what this build ships is
// taken out.
// Every line it holds, whatever it is called. Naming the settings here instead would mean the next one
// added is copied in above and never compared, so this build's default for it is written into the file
// and frozen — the failure this whole function exists to stop, with every test green.
// A line is walked as a group only where the file itself holds an object there; anything else is a
// value, kept unless it matches the default. `"theme": "catppuccin-mocha"` is a built-in theme's name,
// and `"theme": "dark"` somebody reaching for one there is not — either is left as a value to be read,
// not replaced by an empty object. A group the file
// never named is not added either, or every launch dirties a settings.json kept in a dotfiles repo.
// Walking down is the same rule again rather than a second one, so a group that later grows a group of
// its own is thinned by the rule that already exists instead of falling through it.
function chosenFrom(
  mine: Record<string, unknown>, shipped: Record<string, unknown>,
): Record<string, unknown> {
  const chosen = { ...mine };
  for (const [name, value] of Object.entries(chosen)) {
    const theirs = shipped[name];
    if (isRecord(value) && isRecord(theirs)) chosen[name] = chosenFrom(value, theirs);
    else if (value === theirs) delete chosen[name];
  }
  return chosen;
}

// What belongs in the file: the lines somebody chose. Anything equal to what this build ships is left
// out, so the next build's default is read rather than this one's being frozen in.
// Without it, saving one font size writes every action's key and every theme colour as if you had
// picked them. A default we later have to move — the manager board's project keys went from Ctrl+Up to
// Cmd+Up because macOS takes Ctrl with an arrow for Mission Control — then never reaches anyone who has
// ever opened the settings screen, and their only way out is deleting the file, which takes their font
// and their colours with it.
// It is also what makes `written` mean anything: a file that named every action made every line written,
// so the written-first sort in withoutDuplicates settled nothing and ACTIONS row order quietly decided
// who lost a clashing key.
// An explicit null key stays. It says "no key at all", which is not what the default says, and
// parseSettings reads a missing line as the default rather than as unbound.
//
// Both writers come through here — the save, handed the settings it is storing, and the launch tidy,
// handed the file's own JSON — so the rule is written once. The tidy is why this takes lines out of
// what it was given rather than building a fresh object from what it recognises: parseSettings repairs
// what it cannot accept, and writing those repairs back deletes what you typed. You write "size": 130
// meaning 13.0, launch to find the panes unchanged, open the file to look for the typo, and the line
// is gone. Comparing the raw value instead, 130 is not 13, so it stays where you put it.
// Everything the file holds that this build has no opinion on is handed back untouched, a field it has
// never heard of included — on the launch tidy, which is the only path that ever sees one. A save
// writes what parseSettings read, and that never held the field.
export function withoutShipped(stored: unknown, isMac: boolean): unknown {
  // A file holding a list, a string or null parses fine and is none of our business. Rebuilding it as
  // an object would be the whole file thrown away for a mistake we could have let them read instead.
  if (!isRecord(stored)) return stored;
  const shipped: Record<string, unknown> = defaultSettings(isMac);
  return chosenFrom(stored, shipped);
}
