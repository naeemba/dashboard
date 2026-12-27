import type { Refused } from '../../../shared/app/bridge';
import { isRecord } from '../../../shared/app/is-record';
import { failureText } from '../../../shared/errors/failure';
import { wholePath } from '../../app/whole-path';
import { readFlagMap } from '../../command/flags';
import { listedFolder, projectsListed } from '../../projects/projects-file';
import { listedAgent, listedAgents, type ListedAgent } from '../recipes/recipe';
import { RECIPES } from '../recipes/recipes';
import { jsonMistake } from '../../settings/json-mistake';
import { switchText } from '../../../shared/agents/switch-text';
import { EVERY_PURPOSE, PERMISSION_LEVELS, readChoices, unreadChoices, type Profile, type ProfileChoices } from './profile';
import { looserMistakes, nameMistakes, placesOf, type Asked, type Choices, type StartChoice } from './start-choice';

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

A profile needs only its agent: ${listedAgents(RECIPES)}.
level is ${PERMISSION_LEVELS.join(', ')}; second is the profile used when this one cannot start or its
account is at its limit. A profile in projects.yaml only makes a start stricter than
settings.json does: a looser level or sandbox switch is a mistake, and yours stays. To loosen one
project, write it in settings.json:

  "projects": { "~/crm": { "profiles": { "quick": { ... } }, "rules": { "worker": "quick" } } }

The rule "${EVERY_PURPOSE}" is for every purpose with none of its own.
With no rule at all, a start uses the first agent that is installed, signed in and tried. Each agent asked about
is started for a moment, with no message, by the app and in its sandbox: with the app closed only the
profiles and their mistakes are told. Nothing on the app's screens uses a profile yet: what its workers
run on is \`dashboard workers\`.`;

// What projects.yaml says for the project in this folder, null when it has no entry.
export function projectChoices({ text, filePath }: { text: string | null; filePath: string }, folder: string, home: string, realPath: (folder: string) => string): ProfileChoices | null {
  if (text === null) return null;
  const listed = projectsListed(text, filePath);
  // Not one profile of the file can be read, and the person's own in settings.json still can.
  if (!listed.ok) return unreadChoices(filePath, listed.message.split('\n'));
  const entry = listedFolder(listed.projects, folder, home, realPath);
  return entry === undefined ? null : readChoices(`projects.yaml, ${entry.name}`, entry);
}

// What settings.json says, for every project and for the one in this folder. Not the app's readSettings,
// which takes a damaged file for an empty one.
export function personChoices({ text, filePath }: { text: string | null; filePath: string }, folder: string | null, home: string, realPath: (folder: string) => string): Pick<Choices, 'personHere' | 'person'> {
  const unread = (reason: string): Pick<Choices, 'personHere' | 'person'> => ({ personHere: null, person: unreadChoices(filePath, [`${filePath}: ${reason}`]) });
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? '{}');
  } catch (error: unknown) {
    return unread(jsonMistake(text ?? '') ?? failureText(error));
  }
  if (!isRecord(stored)) return unread('it does not hold an object');
  const person = readChoices('settings.json', { profiles: stored.profiles, rules: stored.rules });
  const projects = stored.projects ?? {};
  if (!isRecord(projects)) {
    const mistake = 'settings.json: projects must be a set of folders';
    person.mistakes.push(mistake);
    person.unread.push(mistake);
    return { personHere: null, person };
  }
  // By folder and never by name: an agent may write projects.yaml, and give another project this name.
  const entries = Object.entries(projects).map(([path, entry]) => ({ path, entry }));
  for (const { path } of entries) if (wholePath(path, home) === undefined) person.mistakes.push(`settings.json: projects "${path}" must be a whole path, or start with ~/`);
  const here = folder === null ? undefined : listedFolder(entries, folder, home, realPath);
  return { personHere: here === undefined ? null : projectEntry(`settings.json, projects "${here.path}"`, here.entry), person };
}

export const ENTRY_FIELDS = ['profiles', 'rules'];

function projectEntry(from: string, entry: unknown): ProfileChoices {
  if (!isRecord(entry)) return unreadChoices(from, [`${from}: it must hold profiles and rules`]);
  const choices = readChoices(from, { profiles: entry.profiles, rules: entry.rules });
  for (const field of Object.keys(entry)) if (!ENTRY_FIELDS.includes(field)) choices.mistakes.push(`${from}: there is no field "${field}" (it takes ${ENTRY_FIELDS.join(', ')})`);
  return choices;
}

// The project of the pane the command runs in, else of the folder: a worktree is its checkout's.
export function projectHere(paneProject: string | undefined, folder: string, rootOf: (folder: string) => string | null, checkoutOf: (folder: string) => string | undefined): string | null {
  const root = paneProject || rootOf(folder);
  return root === null ? null : checkoutOf(root) ?? root;
}

// Asks each question once: every purpose asks again, and each question is a start of the agent.
export function askedOnce<Question extends unknown[], Offer>(ask: (...question: Question) => Promise<Offer>): (...question: Question) => Promise<Offer> {
  const offers = new Map<string, Promise<Offer>>();
  return (...question) => {
    const key = JSON.stringify(question);
    const offer = offers.get(key) ?? ask(...question);
    offers.set(key, offer);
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

function profileLine({ name, agent, model, effort, level, sandbox, second }: Profile, agents: readonly ListedAgent[]): string {
  return [
    `${name}: ${listedAgent(agents.find(({ id }) => id === agent) ?? { id: agent })}`, model === null ? 'its own model' : `model ${model}`, effort === null ? 'its own effort' : `effort ${effort}`, level,
    ...Object.entries(sandbox).map(([name, value]) => `sandbox ${name} ${switchText(value)}`),
    ...(second === null ? [] : [`second choice ${second}`]),
  ].join(', ');
}

// A name in projects.yaml could hold a terminal's codes, and hide the line that tells its mistake.
export const printable = (text: string): string => text.replace(/[^\P{Cc}\n]/gu, '?');

const indented = (text: string): string => text.split('\n').map((line) => `  ${line}`).join('\n');

export const choiceLines = (choice: StartChoice | Refused, agents: readonly ListedAgent[]): string =>
  ('refused' in choice ? `nothing can start\n${indented(choice.refused)}` : `${profileLine(choice.profile, agents)}\n${indented(choice.why.join('\n'))}`);

// What `which` answers, and its exit code.
export const whichAnswer = (choice: StartChoice | Refused, agents: readonly ListedAgent[]): { text: string; code: number } =>
  ({ text: choiceLines(choice, agents), code: 'refused' in choice ? 1 : 0 });

export function purposesOf(choices: Choices): string[] {
  const ruled = placesOf(choices).flatMap(({ rules }) => [...rules.keys()]);
  return [...new Set([...KNOWN_PURPOSES, ...ruled])].filter((purpose) => purpose !== EVERY_PURPOSE);
}

export function listLines(choices: Choices, starts: readonly { purpose: string; choice: StartChoice | Refused }[], agents: readonly ListedAgent[]): string {
  const places = placesOf(choices);
  const profiles = places.flatMap(({ from, profiles }) => [...profiles.values()].map((profile) => `${profileLine(profile, agents)} (${from})`));
  const mistakes = [...places.flatMap((place) => place.mistakes), ...nameMistakes(choices, agents), ...looserMistakes(choices, purposesOf(choices))];
  return [
    'Profiles', indented(profiles.length === 0 ? 'none' : profiles.join('\n')),
    ...(mistakes.length === 0 ? [] : ['Mistakes', indented(mistakes.join('\n'))]),
    'What a start would use', ...starts.map(({ purpose, choice }) => indented(`${purpose} → ${choiceLines(choice, agents)}`)),
  ].join('\n');
}
