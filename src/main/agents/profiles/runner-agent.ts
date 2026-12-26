import type { AgentPick } from '../../../shared/agents/agent-pick';
import { MANAGER_SLOT } from '../../../shared/manager/manager';
import type { AgentRecipe } from '../recipes/recipe';
import { ruledPick, type Choices } from './start-choice';

// What the main of the page in the slot is started for.
export const mainPurpose = (slot: number): 'main' | 'manager' => (slot === MANAGER_SLOT ? 'manager' : 'main');

// The agent, and its model, the runner starts for the purpose in place of the app's own screen, null where that screen stays:
// the rules name the agent it is for, or no agent the app knows, or the runner does not run here
// (agents-decision-18).
export function runnerAgent(purpose: string, choices: Choices, recipes: readonly Pick<AgentRecipe, 'id' | 'hasOwnScreen'>[], platform: NodeJS.Platform): AgentPick | null {
  const ruled = ruledPick(purpose, choices);
  const recipe = recipes.find(({ id }) => id === ruled.agent);
  return platform === 'win32' || recipe === undefined || recipe.hasOwnScreen === true ? null : ruled;
}
