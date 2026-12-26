import type { WelcomeAgent, WelcomeModel } from '../../shared/welcome/welcome';
import type { OfferAnswer } from '../agents/profiles/agent-offer';
import { installCommand, type AgentRecipe } from '../agents/recipes/recipe';

// Which agents are on this machine and what each has, kept up to date while the welcome screen or a menu of
// agents looks. A read waits for the look at which are installed, and never for an agent's answer, and none is
// asked with nobody looking.

// One that did not say the person is signed in is asked again this long after its last answer: they may be
// signing in now. One that works may still get a provider whose models it then has, but each question starts it.
const ASK_AGAIN_MS = 5000;
const ASK_READY_AGAIN_MS = 30_000;

type AgentWatchPorts = {
  recipes: readonly AgentRecipe[];
  // Whether its program is on the login shell's PATH now.
  isInstalled(recipe: AgentRecipe): Promise<boolean>;
  ask(recipe: AgentRecipe): Promise<OfferAnswer>;
  now(): number;
};

type Known = { installed?: boolean; answer?: OfferAnswer; answeredAt: number; asking: boolean };

export function agentWatch({ recipes, isInstalled, ask, now }: AgentWatchPorts) {
  const known = new Map<string, Known>(recipes.map(({ id }) => [id, { answeredAt: -Infinity, asking: false }]));
  let looking: Promise<void> | null = null;

  async function askOne(recipe: AgentRecipe, held: Known): Promise<void> {
    held.asking = true;
    try {
      held.answer = await ask(recipe);
    } finally {
      held.answeredAt = now();
      held.asking = false;
    }
  }

  async function look(): Promise<void> {
    for (const recipe of recipes) {
      const held = known.get(recipe.id) as Known;
      held.installed = await isInstalled(recipe);
      if (!held.installed) {
        held.answer = undefined;
        held.answeredAt = -Infinity;
        continue;
      }
      const isSignedIn = held.answer !== undefined && 'signedIn' in held.answer;
      const isReady = held.answer !== undefined && !('refused' in held.answer);
      if (!held.asking && !isSignedIn && now() - held.answeredAt >= (isReady ? ASK_READY_AGAIN_MS : ASK_AGAIN_MS)) void askOne(recipe, held).catch(() => undefined);
    }
  }

  return {
    async read(): Promise<WelcomeAgent[]> {
      looking ??= look().catch(() => undefined).finally(() => { looking = null; });
      await looking;
      return recipes.map((recipe) => shown(recipe, known.get(recipe.id) as Known));
    },
  };
}

function shown(recipe: AgentRecipe, { installed, answer }: Known): WelcomeAgent {
  const refusal = answer !== undefined && 'refused' in answer ? answer : null;
  const offer = answer !== undefined && !('refused' in answer) ? answer : null;
  return {
    id: recipe.id, name: recipe.name,
    state: installed === false ? 'missing' : offer !== null ? 'ready' : refusal === null ? 'looking' : refusal.signedOut === true ? 'signed-out' : 'cannot-start',
    isSignedIn: offer?.signedIn === true,
    reason: refusal?.refused ?? null,
    // No recipe says either yet. The list words both, and never chooses an untried agent itself.
    isUntried: false, signInNote: null,
    signIn: [recipe.program, ...recipe.signIn.arguments].join(' '),
    install: installCommand(recipe), installNote: recipe.installNote ?? null,
    needsModel: recipe.needsModel,
    models: (offer?.models ?? []).map((id): WelcomeModel => ({ id, goesTo: goesTo(id, recipe) })),
  };
}

// A provider nobody listed may be one of the person's own, on this machine even: so its name, and no claim. A model
// named with none, as Claude's are, says nothing of it.
function goesTo(model: string, { modelHosts = {} }: AgentRecipe): string {
  const [provider, name] = model.split('/');
  if (name === undefined) return '';
  return Object.hasOwn(modelHosts, provider) ? `Sent to ${modelHosts[provider]}` : `Through ${provider}`;
}
