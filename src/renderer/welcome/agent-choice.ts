import type { WelcomeAgent, WelcomeProfile, WelcomeRead } from '../../shared/welcome/welcome';

// What the step "Your agent" does with what main found.

export const isFound = ({ state }: WelcomeAgent): boolean => state !== 'missing';

// The one the person picked, else the one their profile names, else the first that can work now, else the
// first that is there; neither of these last two is one nobody has tried. `agents` is in the order the app
// tries them itself, Claude first.
export function chosenAgent(agents: readonly WelcomeAgent[], picked: string | null, profile: WelcomeProfile | null): WelcomeAgent | null {
  const found = agents.filter(isFound);
  const named = (id: string | undefined | null): WelcomeAgent | undefined => found.find((agent) => agent.id === id);
  const tried = found.filter(({ isUntried }) => !isUntried);
  return named(picked) ?? named(profile?.agent) ?? tried.find(({ state }) => state === 'ready') ?? tried[0] ?? null;
}

// Where the main button leads: the list of its models, or the next step with the agent kept (`keep`) or not
// (`go-on`). One that needs a model is only ever kept with one, so until it has models to choose from it is not kept.
export type AgentWay = { way: 'models' | 'keep' | 'go-on'; text: string };
export function wayOn(agent: WelcomeAgent | null): AgentWay {
  if (agent === null) return { way: 'go-on', text: 'Go on without one' };
  const { state, needsModel, name } = agent;
  if (state === 'cannot-start') return { way: 'go-on', text: 'Go on without it' };
  if (state === 'signed-out') return { way: needsModel ? 'go-on' : 'keep', text: 'Sign in later' };
  return needsModel ? { way: 'models', text: 'Choose its model' } : { way: 'keep', text: `Continue with ${name}` };
}

// The row the keyboard is on: one not installed that the arrows came to, else the chosen one.
export function currentAgent({ agents, profile }: Pick<WelcomeRead, 'agents' | 'profile'>, picked: string | null, lookedAt: string | null): WelcomeAgent | null {
  const looked = agents.find((agent) => agent.id === lookedAt && !isFound(agent));
  return looked ?? chosenAgent(agents, picked, profile) ?? agents[0] ?? null;
}

// The one the person picked, else the one their profile has for this agent.
export const modelOf = (agent: WelcomeAgent, picked: string | null, profile: WelcomeProfile | null): string | null =>
  picked ?? (profile?.agent === agent.id ? profile.model : null);

const HERE = 'Found on this machine';

export function detailOf({ state, isSignedIn, needsModel, reason }: WelcomeAgent, model: string | null): string {
  if (state === 'cannot-start') return reason ?? HERE;
  if (state !== 'ready') return HERE;
  if (needsModel) return model === null ? `${HERE}. You choose its model next` : `Uses ${model}`;
  return isSignedIn ? `${HERE}, ready to work` : HERE;
}

const before = (reason: string | null): string => (reason === null ? '' : `${reason} `);
export type AgentCommand = { words: string; command: string };
// The command under the row the keyboard is on, which the person runs themselves (agents-rule-4).
export function commandOf({ state, isSignedIn, signIn, signInNote, install, installNote }: WelcomeAgent): AgentCommand | null {
  if (state === 'missing') return { words: `${before(installNote)}Install it with this, then come back.`, command: install };
  if (state === 'signed-out') return { words: `${before(signInNote)}Run this in a terminal to sign in. Then come back.`, command: signIn };
  if (state === 'ready' && !isSignedIn) return { words: `${before(signInNote)}It does not say whether you are signed in. If you are not, run this in a terminal.`, command: signIn };
  return null;
}
