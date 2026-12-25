import { SHOWN_SWITCHES, type Permissions, type SwitchName } from '../../shared/welcome/welcome';

// What the step "How much freedom agents get" shows for the permissions in the profile, and what each
// choice writes there.

export type Freedom = 'protected' | 'ask' | 'none' | 'own';
export type Switches = Record<SwitchName, boolean>;

const SWITCH_NAMES = Object.keys(SHOWN_SWITCHES) as SwitchName[];

// `isProtected`: the sandbox works on this machine. Without it there are two choices, and what the sandbox
// would do is not asked.
export function freedomOf(permissions: Permissions | null, isProtected: boolean): Freedom {
  if (permissions === null) return isProtected ? 'protected' : 'ask';
  const { level, sandbox } = permissions;
  if (!isProtected) return level === 'go-ahead' ? 'none' : 'ask';
  const turned = Object.keys(sandbox);
  if (turned.length === 0 && level !== 'read-only') return level === 'ask' ? 'ask' : 'protected';
  return level === 'go-ahead' && turned.length === 1 && sandbox.sandbox === false ? 'none' : 'own';
}

export const switchesOf = (permissions: Permissions | null): Switches =>
  Object.fromEntries(SWITCH_NAMES.map((name) => [name, permissions?.sandbox[name] ?? SHOWN_SWITCHES[name]])) as Switches;

// `before` is what the profile has now. A person's own choice keeps what this screen has no row for: a list of
// sites, or the level they wrote.
export function permissionsFor(freedom: Freedom, switches: Switches, before: Permissions | null, isProtected: boolean): Permissions {
  if (freedom === 'ask') return { level: 'ask', sandbox: {} };
  // With no sandbox to switch off, none is: once the machine has one, it holds.
  if (freedom === 'none') return { level: 'go-ahead', sandbox: isProtected ? { sandbox: false } : {} };
  if (freedom === 'protected') return { level: 'go-ahead', sandbox: {} };
  const own = before !== null && freedomOf(before, isProtected) === 'own' ? before : { level: 'go-ahead' as const, sandbox: {} };
  const kept = Object.entries(own.sandbox).filter(([name]) => !Object.hasOwn(SHOWN_SWITCHES, name));
  const turned = SWITCH_NAMES.filter((name) => switches[name] !== SHOWN_SWITCHES[name]).map((name) => [name, switches[name]]);
  return { level: own.level, sandbox: Object.fromEntries([...kept, ...turned]) as Record<string, unknown> };
}
