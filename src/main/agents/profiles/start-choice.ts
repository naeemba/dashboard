import type { AgentPick } from '../../../shared/agents/agent-pick';
import type { Refused } from '../../../shared/app/bridge';
import { listedAgents, type AgentRecipe, type ListedAgent } from '../recipes/recipe';
import type { OfferAnswer } from './agent-offer';
import { heldProfile } from './held-profile';
import { EVERY_PURPOSE, plainProfile, type Profile, type ProfileChoices } from './profile';

// Which profile a start uses, and why. Asked before a start only: a conversation that runs keeps the
// agent it has, whatever the rules say since.

// `main`, `manager`, `worker`, or any name of the person's own. The rest is what is nearer to the start
// than a rule, each a profile's name.
export type Asked = { purpose: string; dispatch?: string; card?: string; step?: string };

// `project` is what projects.yaml says for the project, and `personHere` what the person's settings.json
// says for it alone. Both null outside a project.
export type Choices = { project: ProfileChoices | null; personHere: ProfileChoices | null; person: ProfileChoices };

export type StartPorts = {
  // In the order they are tried when no rule names a profile.
  agents: readonly (Pick<AgentRecipe, 'id' | 'name' | 'asks' | 'needsModel' | 'untried'> & {
    // What it says it has, its efforts for this model; refused when it is not there or not signed in. It is asked
    // in a sandbox with these switches.
    offer(model: string | null, sandbox: Profile['sandbox']): Promise<OfferAnswer>;
  })[];
  // Why this machine holds nothing back, or null when it has a sandbox.
  noSandbox: string | null;
};

// `why` has a line for each step to the profile: a file or a rule passed over, the rule used, a second choice.
export type StartChoice = { profile: Profile; why: string[] };

// The places profiles and rules are written in, nearest first.
export const placesOf = ({ project, personHere, person }: Choices): ProfileChoices[] => [project, personHere, person].filter((place) => place !== null);

// The manager works in no project.
const choicesFor = (purpose: string, choices: Choices): Choices =>
  (purpose === 'manager' ? { project: null, personHere: null, person: choices.person } : choices);

const unreadLines = (choices: Choices): string[] =>
  placesOf(choices).flatMap(({ unread }) => unread.map((line) => `passed over, as it does not read: ${line}`));

const noProfile = (name: string): string => `there is no profile ${name}`;

// `notes` are what the answer has to tell of it, and `mistakes` those of a nearer one of its name that is broken.
type Found = { profile: Profile; notes: string[]; mistakes: string[] };

// A nearer profile stands in for a farther one of the same name. A broken one does not: written in
// projects.yaml, it would take away what the person holds a start to.
function profileNamed(name: string, purpose: string, choices: Choices): Found | string {
  const notes: string[] = [];
  for (const place of placesOf(choices)) {
    const profile = place.profiles.get(name);
    if (profile !== undefined) return place === choices.project ? heldHere(profile, place.from, purpose, choices) : { profile, notes, mistakes: notes };
    const mistakes = place.broken.get(name);
    if (mistakes !== undefined) notes.push(`the profile ${name} in ${place.from} has a mistake: ${mistakes.join('; ')}`);
  }
  return notes.length === 0 ? noProfile(name) : notes.join('\n');
}

function heldHere(profile: Profile, from: string, purpose: string, choices: Choices): Found {
  const persons = personsFor(profile.name, purpose, choices);
  const held = heldProfile(profile, persons.profile);
  return { profile: held.profile, mistakes: persons.mistakes, notes: held.mistakes.map((mistake) => `${from}: profile ${profile.name}: ${mistake}`) };
}

// What the person gives in place of a project's profile: their own of that name, else the one their
// rules name for the purpose. Without the second, a new name would be a way past the first.
// `mistakes` are what the person wrote that could have held it closer.
function personsFor(name: string, purpose: string, choices: Choices): Pick<Found, 'profile' | 'mistakes'> {
  const own = { ...choices, project: null };
  const found = profileNamed(name, purpose, own);
  if (typeof found !== 'string') return found;
  const { profile, passedOver } = ruledFor(purpose, own);
  return { profile: profile ?? plainProfile(''), mistakes: found === noProfile(name) ? passedOver : [found, ...passedOver] };
}

// The first profile that reads of those named for the start, null for none, and a line for each name before it.
function firstNamed(asked: Asked, choices: Choices): { found: Found & { by: string } | null; passedOver: string[] } {
  const passedOver: string[] = [];
  for (const { name, by } of namesFor(asked, placesOf(choices))) {
    const found = name === null ? 'it names nothing' : profileNamed(name, asked.purpose, choices);
    if (typeof found !== 'string') return { found: { ...found, by }, passedOver };
    passedOver.push(`${by} is passed over: ${found}`);
  }
  return { found: null, passedOver };
}

// Whether nothing would hold an agent on the profile. A mistake in the rules leads to none (agents-decision-19).
export const isUnheld = ({ sandbox }: Profile): boolean => sandbox.sandbox === false;
export const mistakeRefusal = (purpose: string, mistakes: readonly string[]): Refused => ({
  refused: [`Nothing is started for ${purpose}, as a mistake in its rules could leave it without the sandbox you meant for it`, ...new Set(mistakes), 'Correct it, and start again'].join('\n'),
});

// The profile the rules name for the purpose, null when they name none, and a line for each file and rule that could
// have named another and leads nowhere. Whether it can start is not asked.
export function ruledFor(purpose: string, given: Choices): { profile: Profile | null; passedOver: string[] } {
  const choices = choicesFor(purpose, given);
  const { found, passedOver } = firstNamed({ purpose }, choices);
  return { profile: found?.profile ?? null, passedOver: [...unreadLines(choices), ...passedOver, ...found?.mistakes ?? []] };
}

// What the project's profiles loosen, each with the purposes it is about: those that use the profile, or
// all of them for one that no rule uses, as a start can still name it.
export function looserMistakes(choices: Choices, purposes: readonly string[]): string[] {
  const { project } = choices;
  if (project === null) return [];
  const asked = [...purposes.filter((purpose) => choicesFor(purpose, choices).project !== null), EVERY_PURPOSE];
  const used = new Set<string>();
  const told = new Map<string, string[]>();
  const tell = (name: string, purpose: string): void => {
    const profile = project.profiles.get(name);
    if (profile === undefined) return;
    used.add(name);
    for (const note of heldHere(profile, project.from, purpose, choices).notes) {
      told.set(note, [...new Set([...told.get(note) ?? [], purpose === EVERY_PURPOSE ? 'any other purpose' : purpose])]);
    }
  };
  for (const purpose of asked) {
    for (const { name } of namesFor({ purpose }, placesOf(choices))) {
      if (name === null) continue;
      tell(name, purpose);
      const found = profileNamed(name, purpose, choices);
      if (typeof found !== 'string' && found.profile.second !== null) tell(found.profile.second, purpose);
    }
  }
  for (const name of [...project.profiles.keys()].filter((each) => !used.has(each))) for (const purpose of asked) tell(name, purpose);
  return [...told].map(([note, about]) => `${note} (for ${about.join(', ')})`);
}

export function noAgent(wanted: string, agents: readonly ListedAgent[]): string | null {
  return agents.some(({ id }) => id === wanted) ? null : `there is no agent ${wanted} (known: ${listedAgents(agents)})`;
}

// What is wrong between the profiles and rules, each of them well written by itself: a name that leads
// nowhere shows otherwise only at the start that needs it.
export function nameMistakes(choices: Choices, agents: readonly ListedAgent[]): string[] {
  const places = placesOf(choices);
  // A broken profile is there, and its own mistake is told already.
  const missing = (name: string | null): string | null =>
    (name === null || places.some(({ profiles, broken }) => profiles.has(name) || broken.has(name)) ? null : noProfile(name));
  return places.flatMap((place) => {
    const told: [string, string | null][] = [
      ...[...place.profiles.values()].flatMap(({ name, agent, second }): [string, string | null][] =>
        [[`profile ${name}`, noAgent(agent, agents)], [`profile ${name}: second choice`, missing(second)]]),
      ...[...place.rules].map(([purpose, name]): [string, string | null] => [`the rule for ${purpose}`,
        !placesOf(choicesFor(purpose, choices)).includes(place) ? 'it never counts here, as the manager works in no project' : missing(name)]),
    ];
    return told.flatMap(([what, mistake]) => (mistake === null ? [] : [`${place.from}: ${what}: ${mistake}`]));
  });
}

// The names given for this start, nearest first.
function* namesFor({ purpose, card, step }: Asked, places: ProfileChoices[]): Generator<{ name: string | null; by: string }> {
  if (card !== undefined) yield { name: card, by: 'its card' };
  if (step !== undefined) yield { name: step, by: 'its workflow step' };
  for (const { from, rules } of places) {
    for (const key of new Set([purpose, EVERY_PURPOSE])) {
      const name = rules.get(key);
      if (name !== undefined) yield { name, by: `the rule for ${key} in ${from}` };
    }
  }
}

function lacks(agent: string, what: 'model' | 'effort', wanted: string | null, offered: string[] | null): string | null {
  if (wanted === null || offered?.includes(wanted)) return null;
  return offered === null ? `${agent} lets no ${what} be chosen` : `${agent} has no ${what} ${wanted}, only ${offered.join(', ')}`;
}

const whyUnprotected = (profile: Profile, { noSandbox }: StartPorts): string | null =>
  (isUnheld(profile) ? 'its sandbox is switched off' : noSandbox);

// Why the profile starts nothing now, or null when it does.
async function whyNot(profile: Profile, ports: StartPorts): Promise<string | null> {
  const agent = ports.agents.find(({ id }) => id === profile.agent);
  if (agent === undefined) return noAgent(profile.agent, ports.agents);
  const unprotected = whyUnprotected(profile, ports);
  if (profile.level === 'read-only' && unprotected !== null) return `only the sandbox can hold it to read-only: ${unprotected}`;
  if (!agent.asks && profile.level === 'ask') return `${agent.name} asks nobody before it acts, so it cannot be held to ask`;
  if (!agent.asks && unprotected !== null) return `${agent.name} asks nobody before it acts, and nothing else would hold it: ${unprotected}`;
  // Only its efforts depend on the model, and each model asked about can be another start of the agent.
  const offer = await agent.offer(profile.effort === null ? null : profile.model, profile.sandbox);
  if ('refused' in offer) return offer.refused;
  if (agent.needsModel && profile.model === null) return `${agent.name} would choose a model by itself, and send your project's text to whoever hosts it: name one in a profile, as "model"`;
  return lacks(agent.name, 'model', profile.model, offer.models) ?? lacks(agent.name, 'effort', profile.effort, offer.efforts)
    ?? (offer.usedUp === null ? null : `its account is at its limit: ${offer.usedUp}`);
}

function chosen(profile: Profile, why: string[], ports: StartPorts): StartChoice {
  const unprotected = whyUnprotected(profile, ports);
  const agent = ports.agents.find(({ id }) => id === profile.agent);
  const told = [...why];
  if (profile.level === 'go-ahead' && unprotected !== null) told.push(`it asks before it acts, as with the level ask: ${unprotected}`);
  if (agent?.untried) told.push(`${agent.name} is not tried yet: nobody signed in has run it in this app`);
  return { profile, why: told };
}

// With no rule to go by: the first agent that can start, on its own model and effort. Never written down,
// so it follows the person's sign-ins.
async function madeChoice(why: string[], ports: StartPorts): Promise<StartChoice | Refused> {
  const reasons: string[] = [];
  for (const { id, name, untried } of ports.agents) {
    if (untried) {
      reasons.push(`${name} is not tried yet, so a start uses it only when a profile names it`);
      continue;
    }
    const profile = plainProfile(id);
    const reason = await whyNot(profile, ports);
    if (reason === null) return chosen(profile, [...why, `no rule names a profile that can be used, and ${name} is the first agent that is ready`], ports);
    reasons.push(reason);
  }
  return { refused: [...why, 'no rule names a profile that can be used, and no agent is ready', ...reasons].join('\n') };
}

// `passedOver`: the files and rules that could have named another.
async function withSecond({ profile, notes, mistakes }: Found, why: string[], asked: Asked, choices: Choices, ports: StartPorts, passedOver: readonly string[] = []): Promise<StartChoice | Refused> {
  const wrong = [...passedOver, ...mistakes];
  if (wrong.length > 0 && isUnheld(profile)) return mistakeRefusal(asked.purpose, wrong);
  const reason = await whyNot(profile, ports);
  const told = [...why, ...notes];
  if (reason === null) return chosen(profile, told, ports);
  const soFar = [...told, `${profile.name} cannot start: ${reason}`];
  if (profile.second === null) return { refused: [...soFar, 'it has no second choice'].join('\n') };
  const second = profileNamed(profile.second, asked.purpose, choices);
  const secondReason = typeof second === 'string' ? second : await whyNot(second.profile, ports);
  if (typeof second === 'string' || secondReason !== null) return { refused: [...soFar, `its second choice ${profile.second} cannot start: ${secondReason}`].join('\n') };
  const unknown = noAgent(profile.agent, ports.agents);
  const wrongBefore = [...wrong, ...(unknown === null ? [] : [`profile ${profile.name}: ${unknown}`]), ...second.mistakes];
  if (wrongBefore.length > 0 && isUnheld(second.profile)) return mistakeRefusal(asked.purpose, wrongBefore);
  return chosen(second.profile, [...soFar, `${second.profile.name} is its second choice`, ...second.notes], ports);
}

// Why what is started for the purpose now would not be held in the sandbox, or null when it would. Refused when
// nothing can start. `pick` is an agent named for the start in place of the rules' own.
export async function unheldReason(asked: Asked, given: Choices, ports: StartPorts, pick?: AgentPick): Promise<string | Refused | null> {
  if (ports.noSandbox !== null) return ports.noSandbox;
  const choice = await (pick === undefined ? startChoice(asked, given, ports) : pickedChoice(asked.purpose, pick, undefined, given, ports));
  return 'refused' in choice ? choice : whyUnprotected(choice.profile, ports);
}

// The agent and the model the person picked on the screen, or a column of the board names. How it is held is not theirs to change there: that is
// as the chat it goes on from is held (`before`), else as the rules say for the purpose.
export async function pickedChoice(purpose: string, { agent, model }: AgentPick, before: { level: Profile['level']; switches: Profile['sandbox'] } | undefined, given: Choices, ports: StartPorts): Promise<StartChoice | Refused> {
  const { profile: ruled, passedOver } = ruledFor(purpose, given);
  if (before === undefined && ruled !== null && passedOver.length > 0 && isUnheld(ruled)) return mistakeRefusal(purpose, passedOver);
  const { level, sandbox } = before === undefined ? ruled ?? plainProfile('') : { level: before.level, sandbox: before.switches };
  const profile = { ...plainProfile(agent), name: 'picked', model, level, sandbox };
  const reason = await whyNot(profile, ports);
  return reason === null ? chosen(profile, ['it was picked for this start'], ports) : { refused: reason };
}

export async function startChoice(asked: Asked, given: Choices, ports: StartPorts): Promise<StartChoice | Refused> {
  const choices = choicesFor(asked.purpose, given);
  const why = unreadLines(choices);
  if (asked.dispatch !== undefined) {
    const found = profileNamed(asked.dispatch, asked.purpose, choices);
    // Whoever named it is there to read this. A rule nobody is looking at falls to the next one.
    return typeof found === 'string' ? { refused: [...why, found].join('\n') } : withSecond(found, [...why, 'this start names it'], asked, choices, ports);
  }
  const { found, passedOver } = firstNamed(asked, choices);
  why.push(...passedOver);
  return found === null ? madeChoice(why, ports) : withSecond(found, [...why, `${found.by} names it`], asked, choices, ports, why);
}
