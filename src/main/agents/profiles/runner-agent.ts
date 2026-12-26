import type { AgentPick } from '../../../shared/agents/agent-pick';
import type { Refused } from '../../../shared/app/bridge';
import { MANAGER_SLOT } from '../../../shared/manager/manager';
import type { AgentRecipe } from '../recipes/recipe';
import { noAgent, ruledFor, type Choices } from './start-choice';

// What the main of the page in the slot is started for.
export const mainPurpose = (slot: number): 'main' | 'manager' => (slot === MANAGER_SLOT ? 'manager' : 'main');

// The agent, and its model, the runner starts for the purpose in place of the app's own screen. Null where that
// screen stays: the rules name the agent it is for, or nothing at all, or the runner does not run here
// (agents-decision-18). Refused where a mistake in the rules would open that screen, or start an agent without a
// sandbox, for a person who may have meant to hold it (agents-decision-19).
export function runnerAgent(purpose: string, choices: Choices, recipes: readonly Pick<AgentRecipe, 'id' | 'hasOwnScreen' | 'untried'>[], platform: NodeJS.Platform): AgentPick | Refused | null {
  if (platform === 'win32') return null;
  const { profile, passedOver } = ruledFor(purpose, choices);
  const recipe = recipes.find(({ id }) => id === profile?.agent);
  const mistakes = [...passedOver];
  let isSandboxed = recipe !== undefined && recipe.hasOwnScreen !== true && profile?.sandbox.sandbox !== false;
  if (profile !== null && recipe === undefined) {
    // The runner's start goes on to the second choice.
    if (profile.second !== null) isSandboxed = true;
    else mistakes.push(`profile ${profile.name}: ${noAgent(profile.agent, recipes)}`);
  }
  if (mistakes.length > 0 && !isSandboxed) {
    return { refused: [`Nothing is started for ${purpose}, as a mistake in its rules could leave it without the sandbox you meant for it`, ...mistakes, 'Correct it, and start a new conversation'].join('\n') };
  }
  return profile === null || recipe?.hasOwnScreen === true ? null : { agent: profile.agent, model: profile.model };
}
