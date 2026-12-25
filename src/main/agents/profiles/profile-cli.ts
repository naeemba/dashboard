import type { Refused } from '../../../shared/app/bridge';
import { isRecord } from '../../../shared/app/is-record';
import { failureText } from '../../../shared/errors/failure';
import { readFlagMap } from '../../command/flags';
import { listedFolder, projectsListed } from '../../projects/projects-file';
import { RECIPES } from '../recipes/recipes';
import { EVERY_PURPOSE, PERMISSION_LEVELS, readChoices, unreadChoices, type Profile, type ProfileChoices } from './profile';
import { nameMistakes, placesOf, type Asked, type Choices, type StartChoice } from './start-choice';

export const PROFILE_USAGE = `profile — which agent does what: your profiles, the rules that use them, and what a start would use

  profile list [--project <name|aka>]
                        every profile, every mistake in one, and what a start for each purpose would use
  profile which <purpose> [--project <name|aka>] [--profile <name>]
                        what one start would use, and why; --profile is a profile named for that start.
                        Exits 1 when nothing can start

A purpose is main, manager, worker or any name of your own. Profiles and rules are written by hand, in
settings.json and in a project's entry of ~/.dashboard/projects.yaml, where the project's wins:

  "profiles": { "quick": { "agent": "${RECIPES[0].id}", "effort": "low", "level": "go-ahead",
                           "sandbox": { "docker": true }, "second": "careful" } },
  "rules": { "worker": "quick", "${EVERY_PURPOSE}": "careful" }

A profile needs only its agent. level is ${PERMISSION_LEVELS.join(', ')}; second is the profile used when this one
cannot start or its account is at its limit. The rule "${EVERY_PURPOSE}" is for every purpose with none of its own.
With no rule at all, a start uses the first agent that is installed and signed in. Each agent asked about
is started for a moment, with no message. Nothing the app starts today uses a profile yet: what its
workers run on is \`dashboard workers\`. Needs no app.`;

// What projects.yaml says for the project in this folder, null when it has no entry.
export function projectChoices({ text, filePath }: { text: string | null; filePath: string }, folder: string, home: string, realPath: (folder: string) => string): ProfileChoices | null {
  if (text === null) return null;
  const listed = projectsListed(text, filePath);
  // Not one profile of the file can be read, and the person's own in settings.json still can.
  if (!listed.ok) return unreadChoices(filePath, listed.message.split('\n'));
  const entry = listedFolder(listed.projects, folder, home, realPath);
  return entry === undefined ? null : readChoices(`projects.yaml, ${entry.name}`, entry);
}

// What settings.json says. Not the app's readSettings, which takes a damaged file for an empty one.
export function personChoices({ text, filePath }: { text: string | null; filePath: string }): ProfileChoices {
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? '{}');
  } catch (error: unknown) {
    return unreadChoices(filePath, [`${filePath}: ${failureText(error)}`]);
  }
  if (!isRecord(stored)) return unreadChoices(filePath, [`${filePath}: it does not hold an object`]);
  return readChoices('settings.json', { profiles: stored.profiles, rules: stored.rules });
}

// The project of the pane the command runs in, else of the folder: a worktree is its checkout's.
export function projectHere(paneProject: string | undefined, folder: string, rootOf: (folder: string) => string | null, checkoutOf: (folder: string) => string | undefined): string | null {
  const root = paneProject || rootOf(folder);
  return root === null ? null : checkoutOf(root) ?? root;
}

// Asks about each model once: every purpose asks again, and each question is a start of the agent.
export function askedOnce<Offer>(ask: (model: string | null) => Promise<Offer>): (model: string | null) => Promise<Offer> {
  const offers = new Map<string | null, Promise<Offer>>();
  return (model) => {
    const offer = offers.get(model) ?? ask(model);
    offers.set(model, offer);
    return offer;
  };
}

const KNOWN_PURPOSES = ['main', 'manager', 'worker'];

type ProfileCommand = { project?: string } & ({ verb: 'list' } | { verb: 'which'; asked: Asked });

export function parseProfileCommand([verb, ...words]: readonly string[]): ProfileCommand | { message: string } {
  if (verb !== 'list' && verb !== 'which') return { message: verb === undefined ? PROFILE_USAGE : `no such command: ${verb}\n\n${PROFILE_USAGE}` };
  const read = readFlagMap(words, verb === 'which' ? ['project', 'profile'] : ['project']);
  if ('message' in read) return { message: `${read.message}\n\n${PROFILE_USAGE}` };
  const { flags, positional } = read;
  if (positional.length !== (verb === 'which' ? 1 : 0)) return { message: PROFILE_USAGE };
  const project = flags.get('project');
  return verb === 'list' ? { verb, project } : { verb, project, asked: { purpose: positional[0], dispatch: flags.get('profile') } };
}

function profileLine({ name, agent, model, effort, level, sandbox, second }: Profile): string {
  return [
    `${name}: ${agent}`, model === null ? 'its own model' : `model ${model}`, effort === null ? 'its own effort' : `effort ${effort}`, level,
    ...Object.entries(sandbox).map(([name, value]) => `sandbox ${name} ${typeof value === 'boolean' ? (value ? 'on' : 'off') : [value].flat().join(' ')}`),
    ...(second === null ? [] : [`second choice ${second}`]),
  ].join(', ');
}

const indented = (text: string): string => text.split('\n').map((line) => `  ${line}`).join('\n');

export const choiceLines = (choice: StartChoice | Refused): string =>
  ('refused' in choice ? `nothing can start\n${indented(choice.refused)}` : `${profileLine(choice.profile)}\n${indented(choice.why.join('\n'))}`);

// What `which` answers, and its exit code.
export const whichAnswer = (choice: StartChoice | Refused): { text: string; code: number } =>
  ({ text: choiceLines(choice), code: 'refused' in choice ? 1 : 0 });

export function purposesOf(choices: Choices): string[] {
  const ruled = placesOf(choices).flatMap(({ rules }) => [...rules.keys()]);
  return [...new Set([...KNOWN_PURPOSES, ...ruled])].filter((purpose) => purpose !== EVERY_PURPOSE);
}

export function listLines(choices: Choices, starts: readonly { purpose: string; choice: StartChoice | Refused }[], agents: readonly { id: string }[]): string {
  const places = placesOf(choices);
  const profiles = places.flatMap(({ from, profiles }) => [...profiles.values()].map((profile) => `${profileLine(profile)} (${from})`));
  const mistakes = [...places.flatMap((place) => place.mistakes), ...nameMistakes(choices, agents)];
  return [
    'Profiles', indented(profiles.length === 0 ? 'none' : profiles.join('\n')),
    ...(mistakes.length === 0 ? [] : ['Mistakes', indented(mistakes.join('\n'))]),
    'What a start would use', ...starts.map(({ purpose, choice }) => indented(`${purpose} → ${choiceLines(choice)}`)),
  ].join('\n');
}
