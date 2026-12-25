import type { WelcomeAgent, WelcomeProfile } from '../../shared/welcome/welcome';

// What the step "Your agent" does with what main found.

export const isFound = ({ state }: WelcomeAgent): boolean => state !== 'missing';

// The one the person picked, else the one their profile names, else the first that can work now, else the
// first that is there. `agents` is in the order the app tries them itself, Claude first.
export function chosenAgent(agents: readonly WelcomeAgent[], picked: string | null, profile: WelcomeProfile | null): WelcomeAgent | null {
  const found = agents.filter(isFound);
  const named = (id: string | undefined | null): WelcomeAgent | undefined => found.find((agent) => agent.id === id);
  return named(picked) ?? named(profile?.agent) ?? found.find(({ state }) => state === 'ready') ?? found[0] ?? null;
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

// Whether the profile already says so: writing it again would take the model and effort a person gave it by hand.
export const isKept = (profile: WelcomeProfile | null, agent: string, model: string | null): boolean =>
  profile?.agent === agent && (model === null || profile.model === model);
