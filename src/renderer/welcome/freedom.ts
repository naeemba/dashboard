import { switchText } from '../../shared/agents/switch-text';
import { LOOSER_SWITCHES, SHOWN_SWITCHES, type Permissions, type SwitchName, type WelcomeProfile } from '../../shared/welcome/welcome';

// What the step "How much freedom agents get" shows for the permissions in the profile, and what each
// choice writes there.

// `written`: what settings.json has and no other choice describes, such as read-only, or a sandbox that lets an
// agent read the keys. It is shown as it is and kept, and is a choice only while the file says it.
export type Freedom = 'protected' | 'ask' | 'none' | 'own' | 'written';
export type Switches = Record<SwitchName, boolean>;

const SWITCH_NAMES = Object.keys(SHOWN_SWITCHES) as SwitchName[];

// What the person has chosen, null where that is nothing yet: a profile that has only its agent so far, as after
// the agent's own step, is not a choice of the level it falls back to.
export const permissionsIn = (profile: WelcomeProfile | null): Permissions | null =>
  (profile === null || (profile.isLevelLeftOut === true && Object.keys(profile.sandbox).length === 0) ? null : { level: profile.level, sandbox: profile.sandbox });

// `isProtected`: the sandbox works on this machine. Without it there are two choices, and what the sandbox
// would do is not asked.
export function freedomOf(permissions: Permissions | null, isProtected: boolean): Freedom {
  if (permissions === null) return isProtected ? 'protected' : 'ask';
  const { level, sandbox } = permissions;
  const turned = Object.keys(sandbox);
  if (level === 'read-only') return 'written';
  if (level === 'go-ahead' && turned.length === 1 && sandbox.sandbox === false) return 'none';
  if (turned.length === 0) return level === 'ask' ? 'ask' : isProtected ? 'protected' : 'none';
  return !isProtected || sandbox.sandbox === false || LOOSER_SWITCHES.some((name) => sandbox[name] === true) ? 'written' : 'own';
}

export const switchesOf = (permissions: Permissions | null): Switches =>
  Object.fromEntries(SWITCH_NAMES.map((name) => [name, permissions?.sandbox[name] ?? SHOWN_SWITCHES[name]])) as Switches;

// `before` is what the profile has now: the choice it already is changes nothing in it. A person's own choice
// keeps what this screen has no row for, a list of sites or that it asks, but not what lets an agent out.
export function permissionsFor(freedom: Freedom, switches: Switches, before: Permissions | null, isProtected: boolean): Permissions {
  const was = before === null ? null : freedomOf(before, isProtected);
  if (before !== null && freedom === was && freedom !== 'own') return before;
  if (freedom === 'ask') return { level: 'ask', sandbox: {} };
  // With no sandbox to switch off, none is: once the machine has one, it holds.
  if (freedom === 'none') return { level: 'go-ahead', sandbox: isProtected ? { sandbox: false } : {} };
  if (freedom === 'protected') return { level: 'go-ahead', sandbox: {} };
  const own = before !== null && (was === 'own' || was === 'written') ? before : { level: 'go-ahead' as const, sandbox: {} };
  const kept = Object.entries(own.sandbox).filter(([name]) => !Object.hasOwn(SHOWN_SWITCHES, name) && name !== 'sandbox' && !LOOSER_SWITCHES.includes(name));
  const turned = SWITCH_NAMES.filter((name) => switches[name] !== SHOWN_SWITCHES[name]).map((name) => [name, switches[name]]);
  return { level: own.level === 'go-ahead' ? 'go-ahead' : 'ask', sandbox: Object.fromEntries([...kept, ...turned]) as Record<string, unknown> };
}

// The suggestion with nothing pressed but Enter. Nothing is written for it: an agent asks at every level where
// there is no sandbox, and a rule would name an agent the person did not choose (welcome-decision-4). With a
// profile it is written: left out, its level is go-ahead, whatever the step showed.
export const isLeftAlone = (picked: Freedom | null, profile: WelcomeProfile | null): boolean => picked === null && profile === null;

// In the file's own names, since the person wrote them there.
export const writtenText = ({ level, sandbox }: Permissions): string => [
  `level ${level}`,
  ...Object.entries(sandbox).map(([name, value]) => `${name} ${switchText(value as boolean | 'open' | string[])}`),
].join(', ');
