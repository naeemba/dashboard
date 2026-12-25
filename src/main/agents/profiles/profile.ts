import { isRecord } from '../../../shared/app/is-record';
import { trimmedTextOrNull } from '../../actions/input';
import { FIRST_SWITCHES, isSite, type SandboxSwitches } from '../../sandbox/sandbox-request';

// Which agent does what, as the person writes it: `profiles`, each under its name, and `rules`, a
// profile's name for each purpose. The same two are in settings.json and in a project's entry of
// projects.yaml (docs/agents/README.md#profiles-and-rules).

export const PERMISSION_LEVELS = ['ask', 'go-ahead', 'read-only'] as const;
export type PermissionLevel = (typeof PERMISSION_LEVELS)[number];

// Not `ask`: a worker would wait all night for its first answer. Without a sandbox it asks all the same.
export const FIRST_LEVEL: PermissionLevel = 'go-ahead';

// The rule for every purpose that has none of its own in the same place.
export const EVERY_PURPOSE = 'default';

export type Profile = {
  name: string;
  // A recipe's id.
  agent: string;
  // In the agent's own words. Null is the agent's own choice.
  model: string | null;
  effort: string | null;
  level: PermissionLevel;
  // No level is written: the one above is the first one, or the person's.
  levelLeftOut?: true;
  // Only the switches that differ from FIRST_SWITCHES.
  sandbox: Partial<SandboxSwitches>;
  // The profile used when this one cannot start or its account is at its limit.
  second: string | null;
};

export type ProfileChoices = {
  // The place they were read from, for the person.
  from: string;
  profiles: Map<string, Profile>;
  // The mistakes of each profile that has any. No start uses one.
  broken: Map<string, string[]>;
  // Null for a rule that is written and names nothing.
  rules: Map<string, string | null>;
  // Everything wrong in this place, a line each.
  mistakes: string[];
  // Those of `mistakes` that cost the whole place, or all its profiles or rules: any start may miss them.
  unread: string[];
};

// A place whose file does not read.
export const unreadChoices = (from: string, unread: string[]): ProfileChoices =>
  ({ from, profiles: new Map(), broken: new Map(), rules: new Map(), mistakes: unread, unread });

// The profile a start gets when nothing names one.
export const plainProfile = (agent: string): Profile =>
  ({ name: agent, agent, model: null, effort: null, level: FIRST_LEVEL, sandbox: {}, second: null });

export function switchText(value: boolean | 'open' | string[]): string {
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  return value === 'open' ? value : value.join(' ') || 'no site';
}

const FIELDS = ['agent', 'model', 'effort', 'level', 'sandbox', 'second'];
const listed = (names: readonly string[]): string => names.join(', ');

function readSwitches(stored: unknown, mistake: (text: string) => void): Partial<SandboxSwitches> {
  if (!isRecord(stored)) {
    mistake('sandbox must be a set of switches');
    return {};
  }
  const switches = { ...stored };
  for (const [name, value] of Object.entries(stored)) {
    if (!Object.hasOwn(FIRST_SWITCHES, name)) mistake(`sandbox has no switch "${name}" (it has ${listed(Object.keys(FIRST_SWITCHES))})`);
    else if (name === 'internet') {
      if (value === 'open') continue;
      const sites = Array.isArray(value) ? value.map(trimmedTextOrNull) : [null];
      if (sites.includes(null)) mistake('sandbox internet must be "open" or a list of sites');
      for (const site of sites) if (site !== null && !isSite(site)) mistake(`sandbox internet takes no site "${site}" (one is example.com, *.example.com or example.com:443)`);
      switches.internet = sites;
    } else if (typeof value !== 'boolean') mistake(`sandbox ${name} must be true or false`);
  }
  return switches;
}

// The profile, or its mistakes.
function readProfile(name: string, stored: unknown): Profile | string[] {
  if (!isRecord(stored)) return ['it must be a set of fields'];
  const mistakes: string[] = [];
  const mistake = (text: string): void => { mistakes.push(text); };
  for (const field of Object.keys(stored)) if (!FIELDS.includes(field)) mistake(`there is no field "${field}" (it takes ${listed(FIELDS)})`);
  const text = (field: string): string | null => {
    const value = stored[field] ?? null;
    const read = trimmedTextOrNull(value);
    if (value !== null && read === null) mistake(`${field} must be a name`);
    return read;
  };
  const [agent, model, effort, second] = ['agent', 'model', 'effort', 'second'].map(text);
  if (stored.agent == null) mistake('it names no agent');
  const level = PERMISSION_LEVELS.find((each) => each === (stored.level ?? FIRST_LEVEL));
  if (level === undefined) mistake(`level must be one of ${listed(PERMISSION_LEVELS)}`);
  if (second === name) mistake('its second choice is itself');
  const sandbox = stored.sandbox == null ? {} : readSwitches(stored.sandbox, mistake);
  if (agent === null || level === undefined || mistakes.length > 0) return mistakes;
  return { name, agent, model, effort, level, ...(stored.level == null ? { levelLeftOut: true } : {}), sandbox, second };
}

export function readChoices(from: string, stored: { profiles: unknown; rules: unknown }): ProfileChoices {
  const choices: ProfileChoices = { ...unreadChoices(from, []), mistakes: [] };
  const mistake = (text: string): void => { choices.mistakes.push(`${from}: ${text}`); };
  const entries = (field: 'profiles' | 'rules'): [string, unknown][] => {
    const value = stored[field] ?? {};
    if (isRecord(value)) return Object.entries(value);
    mistake(`${field} must be a set of names`);
    choices.unread.push(...choices.mistakes.slice(-1));
    return [];
  };
  for (const [name, value] of entries('profiles')) {
    const read = readProfile(name, value);
    if (!Array.isArray(read)) {
      choices.profiles.set(name, read);
      continue;
    }
    choices.broken.set(name, read);
    for (const each of read) mistake(`profile ${name}: ${each}`);
  }
  for (const [purpose, value] of entries('rules')) {
    const name = trimmedTextOrNull(value);
    if (name === null) mistake(`the rule for ${purpose} must be a profile's name`);
    choices.rules.set(purpose, name);
  }
  return choices;
}
