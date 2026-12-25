import type { Refused } from '../../../shared/app/bridge';
import type { AgentRecipe } from '../recipes/recipe';
import type { AgentOffer } from './agent-offer';
import { EVERY_PURPOSE, FIRST_LEVEL, type Profile, type ProfileChoices } from './profile';

// Which profile a start uses, and why. Asked before a start only: a conversation that runs keeps the
// agent it has, whatever the rules say since.

// `main`, `manager`, `worker`, or any name of the person's own. The rest is what is nearer to the start
// than a rule, each a profile's name.
export type Asked = { purpose: string; dispatch?: string; card?: string; step?: string };

// `project` is null outside one.
export type Choices = { project: ProfileChoices | null; person: ProfileChoices };

export type StartPorts = {
  // In the order they are tried when no rule names a profile.
  agents: readonly (Pick<AgentRecipe, 'id' | 'name' | 'asks'> & {
    // What it says it has, its efforts for this model; refused when it is not there or not signed in.
    offer(model: string | null): Promise<AgentOffer | Refused>;
  })[];
  // Why this machine holds nothing back, or null when it has a sandbox.
  noSandbox: string | null;
};

// `why` has a line for each step to the profile: a file or a rule passed over, the rule used, a second choice.
export type StartChoice = { profile: Profile; why: string[] };

// The places profiles and rules are written in, nearest first.
export const placesOf = ({ project, person }: Choices): ProfileChoices[] => (project === null ? [person] : [project, person]);

const noProfile = (name: string): string => `there is no profile ${name}`;

// A project's profile stands in for the person's of the same name, a broken one too.
function profileNamed(name: string, places: ProfileChoices[]): Profile | string {
  for (const { from, profiles, broken } of places) {
    const profile = profiles.get(name);
    if (profile !== undefined) return profile;
    const mistakes = broken.get(name);
    if (mistakes !== undefined) return `the profile ${name} in ${from} has a mistake: ${mistakes.join('; ')}`;
  }
  return noProfile(name);
}

function noAgent(wanted: string, agents: readonly { id: string }[]): string | null {
  return agents.some(({ id }) => id === wanted) ? null : `there is no agent ${wanted} (known: ${agents.map(({ id }) => id).join(', ')})`;
}

// What is wrong between the profiles and rules, each of them well written by itself: a name that leads
// nowhere shows otherwise only at the start that needs it.
export function nameMistakes(choices: Choices, agents: readonly { id: string }[]): string[] {
  const places = placesOf(choices);
  // A broken profile is there, and its own mistake is told already.
  const missing = (name: string | null): string | null =>
    (name === null || places.some(({ profiles, broken }) => profiles.has(name) || broken.has(name)) ? null : noProfile(name));
  return places.flatMap((place) => {
    const told: [string, string | null][] = [
      ...[...place.profiles.values()].flatMap(({ name, agent, second }): [string, string | null][] =>
        [[`profile ${name}`, noAgent(agent, agents)], [`profile ${name}: second choice`, missing(second)]]),
      ...[...place.rules].map(([purpose, name]): [string, string | null] => [`the rule for ${purpose}`,
        purpose === 'manager' && place === choices.project ? 'it never counts here, as the manager works in no project' : missing(name)]),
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

const whyUnprotected = ({ sandbox }: Profile, { noSandbox }: StartPorts): string | null =>
  (sandbox.sandbox === false ? 'its sandbox is switched off' : noSandbox);

// Why the profile starts nothing now, or null when it does.
async function whyNot(profile: Profile, ports: StartPorts): Promise<string | null> {
  const agent = ports.agents.find(({ id }) => id === profile.agent);
  if (agent === undefined) return noAgent(profile.agent, ports.agents);
  const unprotected = whyUnprotected(profile, ports);
  if (profile.level === 'read-only' && unprotected !== null) return `only the sandbox can hold it to read-only: ${unprotected}`;
  if (!agent.asks && profile.level === 'ask') return `${agent.name} asks nobody before it acts, so it cannot be held to ask`;
  if (!agent.asks && unprotected !== null) return `${agent.name} asks nobody before it acts, and nothing else would hold it: ${unprotected}`;
  // Only its efforts depend on the model, and each model asked about can be another start of the agent.
  const offer = await agent.offer(profile.effort === null ? null : profile.model);
  if ('refused' in offer) return offer.refused;
  return lacks(agent.name, 'model', profile.model, offer.models) ?? lacks(agent.name, 'effort', profile.effort, offer.efforts)
    ?? (offer.usedUp === null ? null : `its account is at its limit: ${offer.usedUp}`);
}

function chosen(profile: Profile, why: string[], ports: StartPorts): StartChoice {
  const unprotected = whyUnprotected(profile, ports);
  const asks = profile.level === 'go-ahead' && unprotected !== null;
  return { profile, why: asks ? [...why, `it asks before it acts, as with the level ask: ${unprotected}`] : why };
}

// With no rule to go by: the first agent that can start, on its own model and effort. Never written down,
// so it follows the person's sign-ins.
async function madeChoice(why: string[], ports: StartPorts): Promise<StartChoice | Refused> {
  const reasons: string[] = [];
  for (const { id, name } of ports.agents) {
    const profile: Profile = { name: id, agent: id, model: null, effort: null, level: FIRST_LEVEL, sandbox: {}, second: null };
    const reason = await whyNot(profile, ports);
    if (reason === null) return chosen(profile, [...why, `no rule names a profile that can be used, and ${name} is the first agent that is ready`], ports);
    reasons.push(reason);
  }
  return { refused: [...why, 'no rule names a profile that can be used, and no agent is ready', ...reasons].join('\n') };
}

async function withSecond(profile: Profile, why: string[], places: ProfileChoices[], ports: StartPorts): Promise<StartChoice | Refused> {
  const reason = await whyNot(profile, ports);
  if (reason === null) return chosen(profile, why, ports);
  const soFar = [...why, `${profile.name} cannot start: ${reason}`];
  if (profile.second === null) return { refused: [...soFar, 'it has no second choice'].join('\n') };
  const second = profileNamed(profile.second, places);
  const secondReason = typeof second === 'string' ? second : await whyNot(second, ports);
  if (typeof second === 'string' || secondReason !== null) return { refused: [...soFar, `its second choice ${profile.second} cannot start: ${secondReason}`].join('\n') };
  return chosen(second, [...soFar, `${second.name} is its second choice`], ports);
}

export async function startChoice(asked: Asked, given: Choices, ports: StartPorts): Promise<StartChoice | Refused> {
  // The manager works in no project.
  const places = placesOf(asked.purpose === 'manager' ? { ...given, project: null } : given);
  const why = places.flatMap(({ unread }) => unread.map((line) => `passed over, as it does not read: ${line}`));
  if (asked.dispatch !== undefined) {
    const profile = profileNamed(asked.dispatch, places);
    // Whoever named it is there to read this. A rule nobody is looking at falls to the next one.
    return typeof profile === 'string' ? { refused: [...why, profile].join('\n') } : withSecond(profile, [...why, 'this start names it'], places, ports);
  }
  for (const { name, by } of namesFor(asked, places)) {
    const profile = name === null ? 'it names nothing' : profileNamed(name, places);
    if (typeof profile !== 'string') return withSecond(profile, [...why, `${by} names it`], places, ports);
    why.push(`${by} is passed over: ${profile}`);
  }
  return madeChoice(why, ports);
}
