import { looserSwitches } from '../../sandbox/looser-switches';
import { FIRST_SWITCHES, type SandboxSwitches } from '../../sandbox/sandbox-request';
import { switchText, type PermissionLevel, type Profile } from './profile';

// A project's profile held to what the person's settings.json gives. An agent may write projects.yaml,
// so what is written there makes a start stricter and never looser (agents-decision-9).

const switchesOf = ({ sandbox }: Profile): SandboxSwitches => ({ ...FIRST_SWITCHES, ...sandbox });

// Going ahead without a sandbox asks all the same, so putting one round it would end the asking.
const levelInEffect = (level: PermissionLevel, { sandbox }: SandboxSwitches): PermissionLevel =>
  (level === 'go-ahead' && !sandbox ? 'ask' : level);

// The profile with the person's value wherever its own is looser, and a mistake for each of those it
// wrote. What it leaves out is no mistake: it follows the person's when that is stricter.
export function heldProfile(profile: Profile, person: Profile): { profile: Profile; mistakes: string[] } {
  const [wanted, given] = [switchesOf(profile), switchesOf(person)];
  const mistakes: string[] = [];
  const mistake = (what: string, value: string, kept: string): void => {
    mistakes.push(`${what} ${value} is looser than settings.json allows, so it stays ${kept}; to loosen this project, set it in settings.json under "projects"`);
  };
  const looser = looserSwitches(wanted, given);
  for (const name of looser) if (Object.hasOwn(profile.sandbox, name)) mistake(`sandbox ${name}`, switchText(wanted[name]), switchText(given[name]));
  const kept = Object.fromEntries(looser.map((name) => [name, given[name]]));
  const level = levelInEffect(person.level, given);
  // `ask` and `read-only` each hold what the other lets go: read-only asks nobody.
  const isLooserLevel = level !== 'go-ahead' && levelInEffect(profile.level, { ...wanted, ...kept }) !== level;
  if (isLooserLevel && profile.levelLeftOut !== true) mistake('level', profile.level, level);
  return { profile: { ...profile, level: isLooserLevel ? level : profile.level, sandbox: { ...profile.sandbox, ...kept } }, mistakes };
}
