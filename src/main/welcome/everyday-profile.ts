import type { ProfileChange, WelcomeProfile } from '../../shared/welcome/welcome';
import { isRecord } from '../../shared/app/is-record';
import type { Refused } from '../../shared/app/bridge';
import { trimmedTextOrNull } from '../actions/input';
import { uniqueName } from '../projects/projects-first';
import { EVERY_PURPOSE, FIRST_LEVEL, readChoices } from '../agents/profiles/profile';

// The one profile the welcome screen reads and writes, in the text of settings.json: the one the person's
// rule for every purpose names, or a first one under this name.
const FIRST_NAME = 'everyday';

type Stored = Record<string, unknown>;

// What the file says now, for the screen to open on.
export function everydayProfile(stored: Stored): { profile: WelcomeProfile | null; ruled: string[] } {
  const { profiles, rules } = readChoices('settings.json', { profiles: stored.profiles, rules: stored.rules });
  const found = profiles.get(rules.get(EVERY_PURPOSE) ?? '');
  const leftOut = found?.levelLeftOut === true ? { isLevelLeftOut: true as const } : {};
  return {
    profile: found === undefined ? null : { agent: found.agent, model: found.model, level: found.level, sandbox: found.sandbox, ...leftOut },
    ruled: [...rules.keys()].filter((purpose) => purpose !== EVERY_PURPOSE),
  };
}

// The file's `profiles` and `rules` with the change in them; every other profile, rule and field is as it was.
// Null when there is nothing to write.
export function withEverydayProfile(stored: Stored, change: ProfileChange, firstAgent: string): { profiles: Stored; rules: Stored } | Refused | null {
  const { profiles = {}, rules = {} } = stored;
  if (!isRecord(profiles) || !isRecord(rules)) return { refused: 'The profiles or the rules in settings.json are not a set of names. Correct them there, then choose again.' };
  const name = trimmedTextOrNull(rules[EVERY_PURPOSE]) ?? uniqueName(FIRST_NAME, new Set(Object.keys(profiles).map((each) => each.toLowerCase())));
  const before = Object.hasOwn(profiles, name) ? profiles[name] : {};
  // A start uses no profile with a mistake in it, and the screen does not show what it says. Written over, one
  // meant as read-only would be a loose one the day its mistake is corrected.
  const mistakes = readChoices('settings.json', { profiles, rules }).broken.get(name) ?? [];
  if (!isRecord(before) || mistakes.length > 0) return { refused: `The profile ${name} in settings.json has a mistake: ${mistakes.join('; ')}. Correct it there, then choose again.` };
  // What a start with no rule has already, on whichever agent is ready then. A rule would name one that may
  // never be installed.
  if (change.agent === undefined && before.agent === undefined && isFirst(change.permissions)) return null;
  const after: Stored = { ...before, agent: change.agent ?? before.agent ?? firstAgent };
  // Both are in the words of the agent they were chosen for.
  if (after.agent !== before.agent) {
    delete after.model;
    delete after.effort;
  }
  if (change.model !== undefined) {
    // An effort belongs to its model.
    if (change.model !== before.model) delete after.effort;
    after.model = change.model;
  }
  if (change.permissions !== undefined) {
    after.level = change.permissions.level;
    after.sandbox = change.permissions.sandbox;
    if (Object.keys(change.permissions.sandbox).length === 0) delete after.sandbox;
  }
  if (rules[EVERY_PURPOSE] === name && JSON.stringify(after) === JSON.stringify(before)) return null;
  return { profiles: { ...profiles, [name]: after }, rules: { ...rules, [EVERY_PURPOSE]: name } };
}

const isFirst = (permissions: ProfileChange['permissions']): boolean =>
  permissions === undefined || (permissions.level === FIRST_LEVEL && Object.keys(permissions.sandbox).length === 0);
